/**
 * Trendyol / Hepsiburada fiyat tazeleme (Apify).
 *
 * Kategori taraması yerine yalnızca sitede başka mağazayla karşılaştırılan ürünlerin mağaza linkleri
 * Apify'a verilir; dönen fiyat, stok ve puan aynı linkteki fiyat satırına yazılır (yeni eşleştirme yok).
 * Maliyet: aylık 5 $ ücretsiz kredi. Kalan krediye sığmayan linkler o tur alınmaz (trimToBudget).
 */
const { createHmac } = require('crypto');

const MARKETPLACES = {
  2: { name: 'Trendyol', actor: 'fatihtahta~trendyol-scraper', costPerItemUsd: 0.0018 },
  3: { name: 'Hepsiburada', actor: 'fatihtahta~hepsiburada-scraper', costPerItemUsd: 0.0019 } // link başına: aktör 942 linke 1.807 sonuç döndürüp 1,79 $ yazdı (16 Aralık 2026),
};

const MAX_URLS_PER_VENDOR = 1000;
const BUDGET_SAFETY_USD = 0.25;
/** Tek mağazalı ama Google'da aranan ürünlere tur başına ayrılan pay: ayın ikinci turuna bütçe kalsın diye küçük. */
const WANTED_BUDGET_USD = 0.5;
const WANTED_STALE_DAYS = 14; // iki tur arası 15-16 gün

/** Linkin sorgusuz, sondaki / olmadan hali: Apify'ın döndürdüğü linkle bizdeki linki eşlemek için. */
function urlKey(u) {
  if (!u) return '';
  return String(u).split('#')[0].split('?')[0].replace(/\/+$/, '').toLowerCase();
}

/** Linkin sonundaki ürün kodu: Hepsiburada "-pm-HBC…"/"-p-HBCV…", Trendyol "-p-797900211". */
function productCode(u) {
  const m = urlKey(u).match(/-pm?-([a-z0-9]+)$/);
  return m ? m[1] : null;
}

/** Apify kaydı istediğimiz linkin ürünü mü: link aynı ya da (adı değişmiş linkte) ürün kodu aynı. */
function sameProduct(itemUrl, seed) {
  if (!itemUrl) return true; // eski kayıtlarda url yok: seed tek kaynak
  if (urlKey(itemUrl) === urlKey(seed)) return true;
  const a = productCode(itemUrl);
  return !!a && a === productCode(seed);
}

function num(v) {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Apify kaydını ortak biçime çevirir. Fiyat yoksa null.
 * @returns {{ key: string, price: number, originalPrice: number|null, inStock: boolean,
 *   rating: { rating: number, reviews_count: number, rating_source: string } | null } | null}
 */
function mapItem(vendorId, item) {
  const mp = MARKETPLACES[vendorId];
  if (!mp || !item) return null;
  const seed = (item.source_context && item.source_context.seed_value) || item.url;
  // Apify verdiğimiz linkten kategori/mağaza sayfalarına da geçip oradaki ürünleri aynı seed ile döndürebiliyor
  // (16 Aralık 2026: tek Hepsiburada linkine 942 başka ürün geldi). Yalnızca linkin kendi ürünü sayılır.
  if (!sameProduct(item.url, seed)) return null;
  const pricing = item.pricing || {};
  const price = num(pricing.current_price);
  if (!price || price <= 0) return null;

  let originalPrice = null;
  let rating = null;
  let reviews = null;
  if (vendorId === 2) {
    const op = num(pricing.price && pricing.price.original_price && pricing.price.original_price.value);
    if (op && op > price) originalPrice = op;
    const r = item.metrics && item.metrics.rating;
    if (r) { rating = num(r.average_rating); reviews = num(r.total_count); }
  } else {
    const r = item.reviews;
    if (r) { rating = num(r.rating); reviews = num(r.count); }
  }

  const avail = item.availability || {};
  const inStock = avail.in_stock !== false;

  let sourced = null;
  if (rating && rating > 0 && rating <= 5 && Number.isInteger(reviews) && reviews > 0) {
    sourced = { rating: Math.round(rating * 10) / 10, reviews_count: reviews, rating_source: mp.name };
  }
  return { key: urlKey(seed), price, originalPrice, inStock, rating: sourced, seller: sellerOf(vendorId, item), shipping: shippingOf(vendorId, item, price) };
}

/** Pazaryerinde ürünü satan mağaza ("Teknostore"); yoksa null. */
function sellerOf(vendorId, item) {
  const n = vendorId === 2 ? item.seller && item.seller.primary && item.seller.primary.name : item.merchant && item.merchant.name;
  const s = typeof n === 'string' ? n.trim() : '';
  return s && s.length <= 80 ? s : null;
}

/**
 * Kısa kargo bilgisi, yalnız kaynağın açıkça söylediği (16 Aralık 2026):
 * Hepsiburada satıcının kargoya verme süresi ("Aynı gün kargoda" / "2 günde kargoda"; tarih değil, satıcının süresi: tazelemeler arasında bayatlamaz). Hepsiburada kargo ücreti yazılmaz: her üründe
 * aynı 44,90 TL ve "ücretsiz kargo" hep hayır geliyor, varsayılan değer gibi. Trendyol: "350 TL ve Üzeri Kargo Bedava"
 * kampanyası var ve fiyat eşiği geçiyorsa "Ücretsiz kargo".
 */
function shippingOf(vendorId, item, price) {
  if (vendorId === 3) {
    const d = num(item.delivery && item.delivery.shipment_information && item.delivery.shipment_information.days_to_ship);
    if (d === null || d < 0 || d > 30 || !Number.isInteger(d)) return null;
    return d === 0 ? 'Aynı gün kargoda' : `${d} günde kargoda`;
  }
  for (const p of (item.promotions && item.promotions.items) || []) {
    if (p.promotion_discount_type !== 'Cargo' || typeof p.name !== 'string') continue;
    const m = p.name.match(/^([\d.]+)\s*TL ve Üzeri Kargo Bedava/i);
    if (m && price >= Number(m[1].replace(/\./g, ''))) return 'Ücretsiz kargo';
  }
  return null;
}

/** Bundan çok link sonuçsuz kaldıysa turun kendisi sorunludur: stoklara dokunulmaz. */
const MAX_MISSED_SHARE = 0.3;

/**
 * İstenip sonuç gelmeyen linkler. Hepsiburada aracı satılmayan ya da kaldırılmış ürünü "stokta yok" diye bildirmiyor,
 * sonuç listesine hiç koymuyor (22 Aralık 2026: gelmeyen 152 linkten bakılan 4'ü de satılmıyordu).
 * Pay MAX_MISSED_SHARE'i aşarsa boş döner.
 * @param {string[]} requested @param {Array<{ url?: string }>} items
 */
function missedLinks(requested, items) {
  const id = (u) => productCode(u) || urlKey(u);
  const got = new Set();
  for (const it of items) {
    if (it.url) got.add(id(it.url));
    else if (it.source_context && it.source_context.seed_value) got.add(id(it.source_context.seed_value));
  }
  const missed = requested.filter((u) => !got.has(id(u)));
  return missed.length > requested.length * MAX_MISSED_SHARE ? [] : missed;
}

/** Sonuç gelmeyince stok: ilk turda bilinmiyor (erişim hatası olabilir), üst üste ikinci turda stokta yok. */
function stockAfterMiss(inStock) {
  return inStock === true ? null : false;
}

/**
 * Tazelenecek linkler: yalnızca 2+ mağazada linkli fiyatı olan (kopya olmayan) ürünlerin
 * Trendyol/Hepsiburada linkleri, en eski güncellenen önce.
 * @param {Array<{ product_id: string, vendor_id: number, product_url: string, last_updated_at: string|null }>} rows
 */
function selectTargets(rows, maxPerVendor = MAX_URLS_PER_VENDOR) {
  const vendorsByProduct = new Map();
  for (const r of rows) {
    if (!r.product_url) continue;
    if (!vendorsByProduct.has(r.product_id)) vendorsByProduct.set(r.product_id, new Set());
    vendorsByProduct.get(r.product_id).add(r.vendor_id);
  }
  const out = {};
  for (const vid of Object.keys(MARKETPLACES).map(Number)) {
    out[vid] = rows
      .filter((r) => r.vendor_id === vid && r.product_url && vendorsByProduct.get(r.product_id).size >= 2)
      .sort((a, b) => String(a.last_updated_at || '').localeCompare(String(b.last_updated_at || '')))
      .slice(0, maxPerVendor)
      .map((r) => r.product_url);
  }
  return out;
}

/**
 * Google'da görünen (gösterimi olan) tek mağazalı ürünlerin eskimiş Trendyol/Hepsiburada linkleri: çok görünen önce,
 * bütçe payı dolana kadar. Zaten seçilmiş linkler alınmaz.
 * @param {Array<{ product_id: string, vendor_id: number, product_url: string, last_updated_at: string|null, slug?: string|null, category_id?: number|null }>} rows
 * @param {Map<string, number>} impressions ürün slug'ı → gösterim
 * @param {Set<number>} categoryIds yalnız bu kategoriler
 */
function selectWanted(rows, impressions, categoryIds, selected, { budgetUsd = WANTED_BUDGET_USD, now = Date.now() } = {}) {
  const out = Object.fromEntries(Object.keys(MARKETPLACES).map((v) => [v, []]));
  const limit = now - WANTED_STALE_DAYS * 864e5;
  const taken = new Set(Object.values(selected).flat());
  const wanted = rows
    .filter((r) => MARKETPLACES[r.vendor_id] && r.product_url && !taken.has(r.product_url)
      && categoryIds.has(r.category_id) && impressions.get(r.slug) > 0
      && !(Date.parse(r.last_updated_at || '') > limit))
    .sort((a, b) => impressions.get(b.slug) - impressions.get(a.slug));
  let usd = 0;
  for (const r of wanted) {
    const cost = MARKETPLACES[r.vendor_id].costPerItemUsd;
    if (usd + cost > budgetUsd) break;
    if (selected[r.vendor_id].length + out[r.vendor_id].length >= MAX_URLS_PER_VENDOR) continue;
    usd += cost;
    out[r.vendor_id].push(r.product_url);
  }
  return out;
}

function estimateCostUsd(targets) {
  let usd = 0;
  for (const [vid, urls] of Object.entries(targets)) usd += urls.length * MARKETPLACES[vid].costPerItemUsd;
  return Math.round(usd * 100) / 100;
}

/** Bütçe: bu ayki harcama + tahmin, aylık sınırın güvenlik payı altında mı? */
function fitsBudget(currentUsd, maxUsd, estimateUsd) {
  return currentUsd + estimateUsd <= maxUsd - BUDGET_SAFETY_USD;
}

/**
 * Kalan krediye sığacak kadar link: her mağazadan aynı oranda, listenin başındakiler kalır.
 * Eskiden sığmayan turun tamamı atlanıyordu; 30 günü dolan fiyatlar sitede güncel sayılmadığı için ürünler fiyatsız kalırdı.
 */
function trimToBudget(targets, currentUsd, maxUsd) {
  const estimate = estimateCostUsd(targets);
  if (!estimate || fitsBudget(currentUsd, maxUsd, estimate)) return targets;
  const ratio = Math.max(0, maxUsd - BUDGET_SAFETY_USD - currentUsd) / estimate;
  return Object.fromEntries(Object.entries(targets).map(([v, urls]) => [v, urls.slice(0, Math.floor(urls.length * ratio))]));
}

/** Apify webhook'unun bize gönderdiği imza (CRON_SECRET'tan türetilir; CRON_SECRET'ın kendisi Apify'a gitmez). */
function webhookSecret(cronSecret) {
  if (!cronSecret) return null;
  return createHmac('sha256', cronSecret).update('apify-webhook').digest('hex');
}

module.exports = {
  MARKETPLACES,
  MAX_URLS_PER_VENDOR,
  urlKey,
  mapItem,
  missedLinks,
  stockAfterMiss,
  selectTargets,
  selectWanted,
  estimateCostUsd,
  fitsBudget,
  trimToBudget,
  webhookSecret,
};
