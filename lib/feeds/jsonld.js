const { specsFromJsonLd } = require('../specs');

/**
 * Mağazanın arama motorları için yayınladığı açık veriden ürün okuma:
 *  - sitemap.xml → ürün sayfası linkleri
 *  - ürün sayfasındaki schema.org Product (JSON-LD) → ad, marka, barkod, fiyat, stok, görsel
 * Bot korumasını aşmaya çalışmaz: robots.txt'nin izin verdiği sayfalar, açık kimlikli (PiintiBot) ve yavaş okunur.
 */

/** Sitemap XML'indeki <loc> değerleri ve dosyanın index mi (alt sitemap listesi) olduğu. */
function parseSitemap(xml) {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);
  const locs = [];
  const re = /<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml))) locs.push(m[1].replace(/&amp;/g, '&'));
  return { isIndex, locs };
}

function decodeEntities(s) {
  return String(s)
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');
}

/** JSON-LD bloklarındaki tüm düğümler (dizi, @graph iç içe dahil). */
function jsonLdNodes(html) {
  const out = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  // Product bazen iç içe gelir (@graph, BuyAction.object, ItemPage.mainEntity…): tüm değerler gezilir.
  const walk = (n, depth = 0) => {
    if (!n || typeof n !== 'object' || depth > 6) return;
    if (Array.isArray(n)) { n.forEach((x) => walk(x, depth + 1)); return; }
    if (n['@type']) out.push(n);
    for (const v of Object.values(n)) if (v && typeof v === 'object') walk(v, depth + 1);
  };
  while ((m = re.exec(html))) {
    // Beymen açıklamaya ham satır sonu koyuyor (geçersiz JSON): kontrol karakterleri boşluğa çevrilip bir kez daha denenir
    try { walk(JSON.parse(m[1].trim())); } catch {
      try { walk(JSON.parse(m[1].replace(/[\u0000-\u001f]+/g, ' ').trim())); } catch { /* bozuk blok: atla */ }
    }
  }
  // Reebok aynı schema.org verisini etikete değil, sayfadaki koda yazıyor: ….textContent = JSON.stringify({...})
  const inline = /#productDetailSchema['"]\)\.textContent\s*=\s*JSON\.stringify\(\s*(\{[\s\S]*?\})\s*(?:,\s*null\s*,[^)]*)?\)\s*;/.exec(html);
  if (inline) { try { walk(JSON.parse(inline[1].replace(/,(\s*[}\]])/g, '$1'))); } catch { /* okunamadı: atla */ } } // sonda fazladan virgül var
  return out;
}

const isType = (n, t) => [].concat(n['@type'] || []).some((x) => String(x).toLowerCase() === t);

/** schema.org fiyatı: ondalık ayırıcı nokta ("59.00" = 59). Sayı değilse null. */
function schemaPrice(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(/\s/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function firstString(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return firstString(v[0]);
  if (typeof v === 'object') return firstString(v.url || v.contentUrl || v.name || null);
  return null;
}

/** GS1 kontrol hanesi doğru mu (EAN-8, UPC-12, EAN-13, GTIN-14). Uydurma/rastgele sayıları eler. */
function validGtin(code) {
  const s = String(code || '');
  if (!/^\d+$/.test(s) || ![8, 12, 13, 14].includes(s.length) || /^(\d)\1+$/.test(s)) return false;
  const digits = s.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  digits.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check;
}

// Sayfada barkodun yazdığı kalıplar: JSON verisi ("barkod":"…", Gratis "eanUpc" … "value":"…"),
// HTML etiketi ("Barcode: </b> 868…", "Ürün Barkodu</td><td>869…"), öznitelik (barcode="…").
const LABELED_BARCODE_RES = [
  /"(?:barkod|barcode|ean|ean13|eanupc|gtin|gtin13|gtin14|gtin12)"\s*:\s*"?(\d{8,14})"?/gi,
  /"key"\s*:\s*"(?:eanUpc|barcode|barkod|ean)"[^{}]{0,200}?"value"\s*:\s*"(\d{8,14})"/gi,
  /(?:barkod[a-zçğıöşü]*|barcode|ean(?:\s*kodu)?|gtin)\s*(?::|&nbsp;|\s|<[^>]{0,300}>)*\s*(\d{8,14})(?!\d)/gi,
  /\b(?:data-)?(?:barcode|barkod|ean|gtin)\s*=\s*["'](\d{8,14})["']/gi,
];

/**
 * Sayfa metninde etiketiyle yazılmış barkod. Yalnız tek bir geçerli barkod varsa döner:
 * birden fazla farklı barkod (beden/renk seçenekleri, benzer ürünler) belirsizdir → null.
 */
function barcodeFromHtml(html) {
  const found = new Set();
  for (const re of LABELED_BARCODE_RES) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(html))) if (validGtin(m[1])) found.add(m[1]);
  }
  return found.size === 1 ? [...found][0] : null;
}

/** Ürün linkinin sonunda yazan barkod (ör. Flormar: ".../maskara-siyah-8682536040426/"). */
function barcodeFromUrl(u) {
  const path = String(u || '').split(/[?#]/)[0];
  const m = path.match(/(?:^|[^\d])(\d{13})\/?$/);
  return m && validGtin(m[1]) ? m[1] : null;
}

/**
 * Mağazanın kendi test ürünü: başlık "test" / "Test Ürünü" / "deneme", ya da link yolu /test6, /test-1760616793409.
 * Kumtel ve Arnica'dan 1 TL ve 50.000 TL'lik test ürünleri sitede yayında kalmıştı (16 Aralık 2026).
 */
function isTestListing(title, pageUrl) {
  if (/^(test|deneme)(\s*(ürün[üu]|urun|product))?\s*\d*$/i.test(title.trim())) return true;
  let path = '';
  try { path = new URL(pageUrl).pathname; } catch { return false; }
  return /^\/(test|deneme)[-_]?\d*\/?$/i.test(path);
}

/** English Home ("totalStockAmount":853.0) ve Nike ("statusModifier":"BUYABLE_BUY") stoğu schema.org yerine sayfa verisinde yazıyor. Başka mağazada ya da bilgi yoksa null. */
function pageStock(html, pageUrl) {
  let host = '';
  try { host = new URL(pageUrl).hostname; } catch { return null; }
  if (/(^|\.)nike\.com$/i.test(host)) {
    const code = (/"offers":\{"@type":"Offer","url":"[^"]+\/([A-Z0-9]+-\d{3})"/.exec(html) || [])[1];
    const mine = [...String(html).matchAll(/"statusModifier":"([A-Z_]+)"[^{}]*?"styleColor":"([^"]+)"/g)].find((m) => m[2] === code);
    return mine ? /^BUYABLE/.test(mine[1]) : null;
  }
  if (!/(^|\.)englishhome\.com$/i.test(host)) return null;
  const found = [...new Set([...String(html).matchAll(/"totalStockAmount":\s*(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]) > 0))];
  return found.length === 1 ? found[0] : null; // benzer ürünlerinki de yazıyorsa hangisi olduğu belli değildir
}

// Kargo ücreti yalnız sayfadaki yazıyla karşılaştırılıp doğru çıkan mağazalardan okunur (22 Aralık 2026).
// Joker bilinçli olarak yok: verisi hep 0 diyor, sayfası "1500 TL üzeri ücretsiz".
const SHIPPING_HOSTS = /(^|\.)(fotocarsi\.com|turkcell\.com\.tr|casper\.com\.tr)$/i;

/** "Ücretsiz kargo" / "Kargo 200 TL"; listedeki mağaza bilgi vermiyorsa null; listede olmayan mağaza undefined (kayda dokunulmaz). */
function shippingFromOffer(offer, pageUrl) {
  let host = '';
  try { host = new URL(pageUrl).hostname; } catch { return undefined; }
  if (!SHIPPING_HOSTS.test(host)) return undefined;
  const details = [].concat((offer && offer.shippingDetails) || [])[0];
  const rate = details && [].concat(details.shippingRate || [])[0];
  if (!rate || rate.value == null || String(rate.value).trim() === '') return null;
  if (String(rate.currency || 'TRY').toUpperCase() !== 'TRY') return null;
  const n = Number(rate.value);
  if (!Number.isFinite(n) || n < 0) return null;
  return n === 0 ? 'Ücretsiz kargo' : `Kargo ${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL`;
}

/**
 * Ürün sayfası HTML'inden FeedItem. Product yoksa ya da fiyat yoksa null (kategori/kampanya sayfası vb.).
 * Fiyat TRY değilse null.
 */
function productFromHtml(html, pageUrl) {
  const products = jsonLdNodes(html).filter((n) => isType(n, 'product'));
  let product = products[0];
  // Casper: yorum blokları (itemReviewed) ürünü fiyatsız tekrarlıyor. Fiyatlı kayıt yalnız aynı ad ve sku ise alınır, benzer ürününki değil.
  if (product && !product.offers) {
    product = products.find((n) => n.offers && n.name === product.name && String(n.sku || '') === String(product.sku || '')) || product;
  }
  // Boyner: renk seçenekleri (ProductGroup.hasVariant) fiyatsız "Product" olarak önce geliyor; sayfanın kendi ürünü
  // @id'si bu sayfanın linki olan fiyatlı kayıttır.
  if (product && !product.offers) {
    const here = String(pageUrl).split(/[?#]/)[0];
    product = products.find((n) => n.offers && String(n['@id'] || '').split(/[?#]/)[0] === here) || product;
  }
  if (!product) return null;
  const offers = [].concat(product.offers || []).flatMap((o) => (o && o.offers ? [].concat(o.offers) : [o])).filter(Boolean);
  for (const o of offers) if (o.price === undefined && o.Price !== undefined) o.price = o.Price; // Skechers "Price" yazıyor
  const agg = [].concat(product.offers || []).find((o) => o && isType(o, 'aggregateoffer'));
  let offer = offers.find((o) => schemaPrice(o.price ?? (o.priceSpecification && o.priceSpecification.price)) !== null) || null;
  let price = offer ? schemaPrice(offer.price ?? (offer.priceSpecification && offer.priceSpecification.price)) : null;
  if (price === null && agg) { price = schemaPrice(agg.lowPrice); offer = agg; }
  if (price === null) return null;
  const currency = (offer && (offer.priceCurrency || (offer.priceSpecification && offer.priceSpecification.priceCurrency))) || 'TRY';
  if (String(currency).toUpperCase() !== 'TRY') return null;

  // Turkcell stok ve kargoyu tek teklifte değil AggregateOffer'da veriyor
  const availability = String((offer && offer.availability) || (agg && agg.availability) || '');
  // Stok bilgisi olmayan sayfa "stokta" sayılmaz: null
  const inStock = availability.trim() ? !/(OutOfStock|SoldOut|Discontinued)/i.test(availability) : pageStock(html, pageUrl);
  const gtin = product.gtin13 || product.gtin || product.gtin12 || product.gtin14 || product.gtin8 || null;
  const brand = typeof product.brand === 'string' ? product.brand : (product.brand && product.brand.name) || null;
  const title = product.name ? decodeEntities(String(product.name)).replace(/\s+/g, ' ').trim() : null;
  if (!title) return null;
  if (isTestListing(title, pageUrl)) return null;

  return {
    id: product.sku ? String(product.sku) : null,
    title,
    price: String(price),
    originalPrice: null,
    url: pageUrl,
    barcode: gtin ? String(gtin).trim() : (barcodeFromHtml(html) || barcodeFromUrl(pageUrl)),
    brand: brand ? decodeEntities(String(brand)).trim() : null,
    inStock,
    shipping: shippingFromOffer(offer && offer.shippingDetails ? offer : agg, pageUrl),
    image: firstString(product.image),
    specs: specsFromJsonLd(product),
  };
}

/** Ürün linkinin son parçasından okunabilir başlık (sayfayı açmadan önceliklendirmek için). */
function titleFromUrl(u) {
  let last = String(u || '').split('?')[0].split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch { /* bozuk kodlama: olduğu gibi */ }
  return last.replace(/\.html?$/i, '').replace(/^_/, '').replace(/-p-\d+$/i, '').replace(/-\d{6,}$/, '').replace(/[-_]+/g, ' ').trim();
}

module.exports = { jsonLdNodes, parseSitemap, productFromHtml, schemaPrice, titleFromUrl, validGtin, barcodeFromHtml, barcodeFromUrl };
