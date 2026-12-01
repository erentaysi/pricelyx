// Çalıştır: npm run test:feeds
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFeedXml, extractFeedItems, normalizeShopifyUrl, shopifyProductToItem } = require('./feed-formats');
const { parsePrice } = require('../matching/price-writer');

const GOOGLE = `<?xml version="1.0"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Mağaza</title>
<item><g:id>A1</g:id><g:title><![CDATA[Philips Airfryer XXL HD9650/90]]></g:title>
<g:price>1299.90 TRY</g:price><g:link>https://m.com/p/a1</g:link><g:gtin>0871010390012</g:gtin>
<g:brand>Philips</g:brand><g:availability>in stock</g:availability><g:image_link>https://m.com/a1.jpg</g:image_link></item>
<item><g:id>A2</g:id><g:title>Tefal Tava 28 cm</g:title><g:price>899,00 TRY</g:price><g:sale_price>749.90 TRY</g:sale_price>
<g:link>https://m.com/p/a2</g:link><g:availability>out_of_stock</g:availability></item>
</channel></rss>`;

test('Google Shopping RSS okunur', () => {
  const { format, items } = extractFeedItems(parseFeedXml(GOOGLE));
  assert.equal(format, 'google_shopping');
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'Philips Airfryer XXL HD9650/90');
  assert.equal(parsePrice(items[0].price), 1299.9);
  assert.equal(items[0].barcode, '0871010390012'); // baştaki sıfır korunur
  assert.equal(items[0].brand, 'Philips');
  assert.equal(items[0].inStock, true);
  assert.equal(items[0].url, 'https://m.com/p/a1');
  assert.equal(parsePrice(items[1].price), 749.9); // indirimli fiyat esas
  assert.equal(parsePrice(items[1].originalPrice), 899);
  assert.equal(items[1].inStock, false);
});

test('tek ürünlü feed dizi olarak döner', () => {
  const xml = GOOGLE.replace(/<item><g:id>A2[\s\S]*?<\/item>/, '');
  assert.equal(extractFeedItems(parseFeedXml(xml)).items.length, 1);
});

test('eski <products><product> biçimi çalışmaya devam eder', () => {
  const xml = `<products><product><title>Ürün X</title><price>1.299,90</price><url>https://m.com/x</url><in_stock>0</in_stock><barcode>8690000000001</barcode></product></products>`;
  const { format, items } = extractFeedItems(parseFeedXml(xml));
  assert.equal(format, 'piinti_legacy');
  assert.equal(parsePrice(items[0].price), 1299.9);
  assert.equal(items[0].inStock, false);
  assert.equal(items[0].barcode, '8690000000001');
});

test('tanınmayan biçim boş döner', () => {
  assert.deepEqual(extractFeedItems(parseFeedXml('<foo><bar/></foo>')), { format: null, items: [] });
});

test('Shopify adresi köke indirgenir, ürün çevrilir', () => {
  assert.equal(normalizeShopifyUrl('www.civilim.com/collections/x?y=1'), 'https://www.civilim.com');
  const it = shopifyProductToItem('https://s.com', {
    id: 5, title: 'Body', handle: 'body', vendor: 'Civil', images: [{ src: 'https://cdn/x.jpg' }],
    variants: [{ price: '199.90', compare_at_price: '249.90', available: false }, { price: '189.90', available: true, barcode: '8691234567890' }],
  });
  assert.equal(it.url, 'https://s.com/products/body');
  assert.equal(it.price, '189.90');
  assert.equal(it.barcode, '8691234567890');
  assert.equal(it.inStock, true);
});
