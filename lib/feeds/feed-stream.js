// Büyük ve yavaş Google Shopping feed'leri (affiliate ağları: ReklamAction vb.) için akış okuyucu.
// Dosyanın tamamı belleğe alınmaz: <item> blokları geldikçe tek tek çözülür, beden/renk varyantları tek ürüne indirilir.
const { parseFeedXml, extractFeedItems } = require('./feed-formats');

const MAX_PENDING_CHARS = 5 * 1024 * 1024; // tek bir <item> bu kadar uzun olamaz: bozuk dosya

/** Affiliate takip linkinden (…?url=<mağaza linki>) mağazanın temiz ürün linkini çıkarır; utm ve şablon parametreleri atılır. */
function unwrapTrackingUrl(link) {
  try {
    const outer = new URL(link);
    const inner = outer.searchParams.get('url') || outer.searchParams.get('ulp');
    if (!inner || !/^https?:\/\//i.test(inner)) return null;
    const u = new URL(inner);
    for (const [k, v] of Array.from(u.searchParams.entries())) {
      if (/^utm_/i.test(k) || /[{}]/.test(v) || k === 'transaction_id') u.searchParams.delete(k);
    }
    return u.toString();
  } catch {
    return null;
  }
}

function priceNumber(p) {
  const n = Number(String(p ?? '').replace(/[^\d.,]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : Infinity;
}

function normTitle(t) {
  return String(t || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
}

/**
 * Aynı ürünün beden satırlarını tek ürüne indirir. Kalan satır: stokta olan, sonra en ucuz olan.
 * item_group_id tek başına yetmez: Sportive ve Sporthink modelin bütün renklerini aynı grupta gönderiyor, yalnız en ucuz
 * renk kalıyordu (23 Aralık 2026: ~3.500 stoktaki ürün siteye hiç girmemişti). Renk ve stil kodu başlıkta yazar.
 * barcodes: bütün bedenlerin barkodu (her bedenin barkodu ayrıdır); başka mağaza hangi bedeni yazmış olursa olsun bulunur.
 */
function collapseVariants(items) {
  const best = new Map();
  const barcodes = new Map();
  for (const it of items) {
    const title = normTitle(it.title);
    // Barkodsuz listede (Ayakkabı Dünyası) renkler ayrılmaz: "Siyah ... CWAK601024AW" ile "Taba ... CWAK601024AW" aynı kodla
    // tek karta bağlanır, bir rengin fiyatı diğerine yazılırdı (23 Aralık 2026: 2.376 çiftin 1.618'i).
    const key = it.groupId ? (it.barcode ? `${it.groupId}|${title}` : it.groupId) : title;
    if (!key) continue;
    if (it.barcode) {
      if (!barcodes.has(key)) barcodes.set(key, new Set());
      barcodes.get(key).add(it.barcode);
    }
    const cur = best.get(key);
    if (!cur) { best.set(key, it); continue; }
    if (it.inStock && !cur.inStock) { best.set(key, it); continue; }
    if (it.inStock === cur.inStock && priceNumber(it.price) < priceNumber(cur.price)) best.set(key, it);
  }
  return Array.from(best, ([key, it]) => (barcodes.get(key)?.size > 1 ? { ...it, barcodes: Array.from(barcodes.get(key)) } : it));
}

/**
 * Bazı mağazalar (Puma) başlığa ürün kodu yazmıyor ("PUMA Caracal Ayakkabı"), kod yalnızca item_group_id'de
 * (369863_03 = model + renk). Başlıkta 5+ haneli sayı yoksa bu kod başlığa eklenir: diğer mağazalar aynı ürünü
 * "… 36986303" diye yazdığı için eşleştirme bu kodla yapılabilir.
 */
function withStyleCode(title, groupId) {
  if (!title || !groupId || /\d{5}/.test(title)) return title; // başlıkta zaten kod var ("4Keeps" gibi seri adları sayılmaz)
  const code = groupId.replace(/[-_\s]/g, '');
  if (title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(code.toLowerCase())) return title; // kod başlıkta başka yazımla var
  return /^[a-z0-9]*\d{5}[a-z0-9]*$/i.test(code) && code.length <= 14 ? `${title} ${code}` : title;
}

/** Tek bir <item>…</item> bloğunu ortak ürün biçimine çevirir. */
function parseItemBlock(block) {
  const { items } = extractFeedItems(parseFeedXml(`<rss><channel>${block}</channel></rss>`));
  const it = items[0];
  if (!it) return null;
  const group = block.match(/<g:item_group_id>\s*([^<]*?)\s*<\/g:item_group_id>/);
  const clean = it.url ? unwrapTrackingUrl(it.url) : null;
  const groupId = group && group[1] ? group[1] : null;
  return {
    ...it,
    title: withStyleCode(it.title, groupId),
    url: clean || it.url,
    affiliateUrl: clean ? it.url : null,
    groupId,
  };
}

/**
 * Yanıt gövdesini akış hâlinde okur, ürünleri döndürür (varyantlar indirgenmiş).
 * @param {ReadableStream<Uint8Array>} body
 * @param {{ deadline: number }} opts  deadline: bu zamana kadar bitmezse hata
 */
async function readGoogleFeedStream(body, { deadline }) {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buf = '';
  const items = [];
  let blocks = 0;
  const drain = () => {
    for (;;) {
      const end = buf.indexOf('</item>');
      if (end === -1) break;
      const start = buf.lastIndexOf('<item>', end) >= 0 ? buf.lastIndexOf('<item>', end) : buf.lastIndexOf('<item ', end);
      const block = start >= 0 ? buf.slice(start, end + 7) : '';
      buf = buf.slice(end + 7);
      if (!block) continue;
      blocks++;
      try {
        const it = parseItemBlock(block);
        if (it) items.push(it);
      } catch {
        // bozuk tek ürün atlanır
      }
    }
  };
  for (;;) {
    if (Date.now() > deadline) {
      await reader.cancel().catch(() => {});
      throw new Error(`Süre doldu: feed indirilemedi (${blocks} ürün okunmuştu).`);
    }
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    drain();
    if (buf.length > MAX_PENDING_CHARS) throw new Error('Feed biçimi tanınmadı (<item> bulunamadı).');
  }
  buf += decoder.decode();
  drain();
  return { rows: blocks, items: collapseVariants(items) };
}

module.exports = { withStyleCode, unwrapTrackingUrl, collapseVariants, parseItemBlock, readGoogleFeedStream };
