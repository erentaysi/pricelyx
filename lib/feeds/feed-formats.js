// Mağaza feed'lerini tek bir ürün biçimine çevirir: XML (alan eşleme tablosu ile) ve Shopify /products.json.
// Çalıştır: npm run test:feeds
const { XMLParser } = require('fast-xml-parser');
const { specsFromFeed } = require('../specs');

// ── Alan eşleme tablosu ─────────────────────────────────────────────────────────────────────────────
// Yeni bir XML biçimi = bu diziye bir satır. `items`: ürün listesinin yolları (ilk dolu olan kullanılır).
// Her alan için aday etiketler sırayla denenir; ilk dolu değer alınır.
// `availability` değeri "in stock"/"out of stock"/"true"/"0" vb. olabilir; parseInStock çözer.
const FEED_FORMATS = [
  {
    name: 'google_shopping',
    items: ['rss.channel.item', 'feed.entry'],
    fields: {
      id: ['g:id', 'id'],
      title: ['g:title', 'title'],
      price: ['g:sale_price', 'g:price', 'price'],
      originalPrice: ['g:price'],
      url: ['g:link', 'link'],
      barcode: ['g:gtin', 'gtin', 'g:ean'],
      brand: ['g:brand', 'brand'],
      availability: ['g:availability', 'availability'],
      image: ['g:image_link', 'image_link'],
    },
  },
  {
    name: 'piinti_legacy',
    items: ['products.product'],
    fields: {
      id: ['id', 'sku'],
      title: ['title'],
      price: ['price'],
      originalPrice: ['original_price', 'list_price'],
      url: ['url'],
      barcode: ['barcode', 'ean', 'gtin'],
      brand: ['brand'],
      availability: ['in_stock'],
      image: ['image'],
    },
  },
  // Örnek: { name: 'cimri', items: ['Products.Product'], fields: { title: ['Name'], price: ['Price'], url: ['Url'], ... } },
];

// Barkodun baştaki sıfırı kaybolmasın diye etiket değerleri sayıya çevrilmez.
const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

function parseFeedXml(xml) {
  try {
    return parser.parse(xml);
  } catch {
    throw new Error('Geçersiz XML formatı');
  }
}

function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

// Etiket değeri düz metin, {#text} nesnesi (öznitelikli etiket) ya da dizi olabilir.
function text(v) {
  if (v == null) return null;
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') {
    if ('#text' in v) return text(v['#text']);
    if ('@_href' in v) return text(v['@_href']); // Atom <link href="..."/>
    return null;
  }
  const s = String(v).trim();
  return s === '' ? null : s;
}

function pick(item, keys) {
  for (const k of keys) {
    const v = text(item[k]);
    if (v != null) return v;
  }
  return null;
}

function parseInStock(raw) {
  if (raw == null) return true;
  const s = String(raw).toLowerCase().replace(/[\s_-]+/g, ' ').trim();
  return !['false', '0', 'no', 'out of stock', 'outofstock', 'sold out', 'discontinued', 'yok', 'stokta yok'].includes(s);
}

// Ayrıştırılmış XML'den biçimi bulur ve ürünleri ortak biçime çevirir.
function extractFeedItems(doc) {
  for (const fmt of FEED_FORMATS) {
    for (const path of fmt.items) {
      const raw = getPath(doc, path);
      if (raw == null) continue;
      const list = Array.isArray(raw) ? raw : [raw];
      const f = fmt.fields;
      const items = list.map((it) => {
        const price = pick(it, f.price);
        const original = f.originalPrice ? pick(it, f.originalPrice) : null;
        return {
          id: f.id ? pick(it, f.id) : null,
          title: pick(it, f.title),
          price,
          originalPrice: original && original !== price ? original : null,
          url: pick(it, f.url),
          barcode: f.barcode ? pick(it, f.barcode) : null,
          brand: f.brand ? pick(it, f.brand) : null,
          inStock: parseInStock(f.availability ? pick(it, f.availability) : null),
          image: f.image ? pick(it, f.image) : null,
          specs: specsFromFeed(it),
        };
      });
      return { format: fmt.name, items };
    }
  }
  return { format: null, items: [] };
}

// ── Shopify ─────────────────────────────────────────────────────────────────────────────────────────
// Mağaza adresini kök adrese indirger: "civilim.com/collections/x" → "https://civilim.com"
function normalizeShopifyUrl(input) {
  const s = String(input || '').trim();
  const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Geçersiz adres');
  return `${u.protocol}//${u.host}`;
}

// /products.json içindeki bir ürün → ortak biçim. Satıştaki ilk varyant baz alınır.
function shopifyProductToItem(storeUrl, p) {
  const variants = Array.isArray(p.variants) ? p.variants : [];
  const v = variants.find((x) => x.available) || variants[0] || null;
  const barcodeVariant = variants.find((x) => x.barcode && String(x.barcode).trim());
  const compare = v && v.compare_at_price && Number(v.compare_at_price) > Number(v.price) ? v.compare_at_price : null;
  return {
    id: String(p.id),
    title: p.title || null,
    price: v ? v.price : null,
    originalPrice: compare,
    url: `${storeUrl}/products/${p.handle}`,
    barcode: barcodeVariant ? String(barcodeVariant.barcode).trim() : null,
    brand: p.vendor || null,
    inStock: variants.some((x) => x.available),
    image: (p.images && p.images[0] && p.images[0].src) || null,
    handle: p.handle,
  };
}

module.exports = {
  FEED_FORMATS,
  parseFeedXml,
  extractFeedItems,
  parseInStock,
  normalizeShopifyUrl,
  shopifyProductToItem,
};
