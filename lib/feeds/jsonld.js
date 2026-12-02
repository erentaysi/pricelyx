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
    try { walk(JSON.parse(m[1].trim())); } catch { /* bozuk blok: atla */ }
  }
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

/**
 * Ürün sayfası HTML'inden FeedItem. Product yoksa ya da fiyat yoksa null (kategori/kampanya sayfası vb.).
 * Fiyat TRY değilse null.
 */
function productFromHtml(html, pageUrl) {
  const product = jsonLdNodes(html).find((n) => isType(n, 'product'));
  if (!product) return null;
  const offers = [].concat(product.offers || []).flatMap((o) => (o && o.offers ? [].concat(o.offers) : [o])).filter(Boolean);
  const agg = [].concat(product.offers || []).find((o) => o && isType(o, 'aggregateoffer'));
  let offer = offers.find((o) => schemaPrice(o.price ?? (o.priceSpecification && o.priceSpecification.price)) !== null) || null;
  let price = offer ? schemaPrice(offer.price ?? (offer.priceSpecification && offer.priceSpecification.price)) : null;
  if (price === null && agg) { price = schemaPrice(agg.lowPrice); offer = agg; }
  if (price === null) return null;
  const currency = (offer && (offer.priceCurrency || (offer.priceSpecification && offer.priceSpecification.priceCurrency))) || 'TRY';
  if (String(currency).toUpperCase() !== 'TRY') return null;

  const availability = String((offer && offer.availability) || '');
  const inStock = !/(OutOfStock|SoldOut|Discontinued)/i.test(availability);
  const gtin = product.gtin13 || product.gtin || product.gtin12 || product.gtin14 || product.gtin8 || null;
  const brand = typeof product.brand === 'string' ? product.brand : (product.brand && product.brand.name) || null;
  const title = product.name ? decodeEntities(String(product.name)).replace(/\s+/g, ' ').trim() : null;
  if (!title) return null;

  return {
    id: product.sku ? String(product.sku) : null,
    title,
    price: String(price),
    originalPrice: null,
    url: pageUrl,
    barcode: gtin ? String(gtin).trim() : null,
    brand: brand ? decodeEntities(String(brand)).trim() : null,
    inStock,
    image: firstString(product.image),
  };
}

/** Ürün linkinin son parçasından okunabilir başlık (sayfayı açmadan önceliklendirmek için). */
function titleFromUrl(u) {
  let last = String(u || '').split('?')[0].split('/').filter(Boolean).pop() || '';
  try { last = decodeURIComponent(last); } catch { /* bozuk kodlama: olduğu gibi */ }
  return last.replace(/\.html?$/i, '').replace(/^_/, '').replace(/-p-\d+$/i, '').replace(/-\d{6,}$/, '').replace(/[-_]+/g, ' ').trim();
}

module.exports = { parseSitemap, productFromHtml, schemaPrice, titleFromUrl };
