const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSitemap, productFromHtml, schemaPrice, titleFromUrl } = require('./jsonld');

const ld = (obj) => `<html><script type="application/ld+json">${JSON.stringify(obj)}</script></html>`;

test('sitemap: index ve url listesi', () => {
  const idx = parseSitemap('<sitemapindex><sitemap><loc>https://a.com/p-1.xml</loc></sitemap><sitemap><loc><![CDATA[https://a.com/c.xml]]></loc></sitemap></sitemapindex>');
  assert.equal(idx.isIndex, true);
  assert.deepEqual(idx.locs, ['https://a.com/p-1.xml', 'https://a.com/c.xml']);
  const set = parseSitemap('<urlset><url><loc>https://a.com/x?a=1&amp;b=2</loc></url></urlset>');
  assert.equal(set.isIndex, false);
  assert.deepEqual(set.locs, ['https://a.com/x?a=1&b=2']);
});

test('fiyat: schema.org ondalığı nokta', () => {
  assert.equal(schemaPrice('59.00'), 59);
  assert.equal(schemaPrice(82699), 82699);
  assert.equal(schemaPrice('0'), null);
  assert.equal(schemaPrice('abc'), null);
});

test('iç içe Product (BuyAction.object), barkod ve stok', () => {
  const p = productFromHtml(ld({ '@type': 'BuyAction', object: {
    '@type': 'Product', name: 'ASUS Laptop', brand: { '@type': 'Brand', name: 'ASUS' }, gtin13: '8684016018789', sku: '1',
    image: ['https://img/1.png'],
    offers: [{ '@type': 'Offer', price: 82699, priceCurrency: 'TRY', availability: 'https://schema.org/OutOfStock' }],
  } }), 'https://m.com/p');
  assert.equal(p.title, 'ASUS Laptop');
  assert.equal(p.price, '82699');
  assert.equal(p.barcode, '8684016018789');
  assert.equal(p.brand, 'ASUS');
  assert.equal(p.inStock, false);
  assert.equal(p.image, 'https://img/1.png');
});

test('HTML karakterleri çözülür, AggregateOffer lowPrice', () => {
  const p = productFromHtml(ld({ '@type': 'Product', name: 'HOPARL&#xD6;R &amp; KABLO', offers: { '@type': 'AggregateOffer', lowPrice: '1249.90', priceCurrency: 'TRY' } }), 'u');
  assert.equal(p.title, 'HOPARLÖR & KABLO');
  assert.equal(p.price, '1249.9');
});

test('ürün değilse, fiyatsızsa ya da TL değilse null', () => {
  assert.equal(productFromHtml(ld({ '@type': 'BreadcrumbList' }), 'u'), null);
  assert.equal(productFromHtml(ld({ '@type': 'Product', name: 'X' }), 'u'), null);
  assert.equal(productFromHtml(ld({ '@type': 'Product', name: 'X', offers: { price: 10, priceCurrency: 'EUR' } }), 'u'), null);
  assert.equal(productFromHtml('<script type="application/ld+json">{bozuk</script>', 'u'), null);
});

test('linkten başlık', () => {
  assert.equal(titleFromUrl('https://www.mediamarkt.com.tr/tr/product/_asus-tuf-a16-fa608pp-rtx5070-189022510.html'), 'asus tuf a16 fa608pp rtx5070');
  assert.equal(titleFromUrl('https://www.gratis.com/toka-tac/eklips-buyuk-havlu-toka-p-10133767'), 'eklips buyuk havlu toka');
  assert.equal(titleFromUrl('https://www.vatanbilgisayar.com/logitech-s150-speaker.html'), 'logitech s150 speaker');
});
