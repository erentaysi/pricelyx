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

test('barkod: kontrol hanesi, sayfa etiketleri, link sonu', () => {
  const { validGtin, barcodeFromHtml, barcodeFromUrl } = require('./jsonld');
  assert.equal(validGtin('8690604310715'), true);
  assert.equal(validGtin('8690604310716'), false);
  assert.equal(validGtin('1111111111111'), false);
  // Gratis: öznitelik listesi
  assert.equal(barcodeFromHtml('"attributes":[{"visibility":true,"key":"eanUpc","translation":"Ürün Barkodu","value":"8690604310715"}]'), '8690604310715');
  // Gratis: tablo hücresi (class içinde rakamlar var)
  assert.equal(barcodeFromHtml('<td class="w-[159px]">Ürün Barkodu</td><td class="p-2 w-[238px] h-[68px]">8690604310715</td>'), '8690604310715');
  // Rossmann
  assert.equal(barcodeFromHtml('<span class="mnm-barcode"><b>Barcode: </b> 8682536118965</span>'), '8682536118965');
  // English Home: sayfa verisi
  assert.equal(barcodeFromHtml('{"stokKodu":"000000010029429001","barkod":"8680887121658"}'), '8680887121658');
  // birden fazla farklı barkod (beden seçenekleri) → belirsiz
  assert.equal(barcodeFromHtml('<option barcode="8683214238814">S</option><option barcode="8690604310715">M</option>'), null);
  // etiketsiz sayı ya da hatalı kontrol hanesi alınmaz
  assert.equal(barcodeFromHtml('<div>Sipariş no 8690604310715</div>'), null);
  assert.equal(barcodeFromHtml('"barkod":"8690604310716"'), null);
  // JSON-LD'de gtin yoksa sayfa etiketinden
  const p = productFromHtml(`${ld({ '@type': 'Product', name: 'Rimel', offers: { price: '99.90', priceCurrency: 'TRY' } })}<b>Barcode: </b>8682536118965`, 'https://a.com/rimel');
  assert.equal(p.barcode, '8682536118965');
  assert.equal(barcodeFromUrl('https://www.flormar.com.tr/big-n-bold-siyah-maskara-siyah-8682536040426/'), '8682536040426');
  assert.equal(barcodeFromUrl('https://www.gratis.com/oje/flormar-oje-p-10035979'), null);
});

test('English Home stoğu sayfa verisinden okunur, başka mağazada okunmaz', () => {
  const page = (...n) => `<script type="application/ld+json">{"@type":"Product","name":"Kirlent","offers":{"@type":"Offer","price":"369.99","priceCurrency":"TRY"}}</script>${n.map((x) => `{"totalStockAmount":${x}}`).join('')}`;
  const stock = (html, host = 'www.englishhome.com') => productFromHtml(html, `https://${host}/kirlent-25507`).inStock;
  assert.equal(stock(page('853.0')), true);
  assert.equal(stock(page('0.0', '0.0')), false);
  assert.equal(stock(page()), null);
  assert.equal(stock(page('0.0', '12.0')), null); // hangisi bu ürün belli değil
  assert.equal(stock(page('0.0'), 'www.baska.com'), null);
});

test('productFromHtml mağazanın test ürünlerini almaz', () => {
  const page = (name) => `<script type="application/ld+json">{"@type":"Product","name":"${name}","offers":{"@type":"Offer","price":"1","priceCurrency":"TRY"}}</script>`;
  assert.equal(productFromHtml(page('test'), 'https://www.kumtel.com/test1'), null);
  assert.equal(productFromHtml(page('Test Ürünü'), 'https://www.arnica.com.tr/x'), null);
  assert.equal(productFromHtml(page('Kumtel Digital Plus Ankastre Set'), 'https://www.kumtel.com/test6'), null);
  assert.notEqual(productFromHtml(page('Test Strip Glukometre'), 'https://example.com/test-strip-glukometre'), null);
});

test('stok bilgisi olmayan sayfa stokta sayılmaz', () => {
  const page = (offer) => productFromHtml(ld({ '@type': 'Product', name: 'Nevresim', offers: { price: '10', priceCurrency: 'TRY', ...offer } }), 'u');
  assert.equal(page({}).inStock, null);
  assert.equal(page({ availability: 'InStock' }).inStock, true);
  assert.equal(page({ availability: 'http://schema.org/SoldOut' }).inStock, false);
});

test('kargo ücreti yalnız doğrulanmış mağazalardan okunur', () => {
  const ship = (url, shippingDetails) => productFromHtml(ld({ '@type': 'Product', name: 'Kamera', offers: { '@type': 'Offer', price: '10', priceCurrency: 'TRY', shippingDetails } }), url).shipping;
  const rate = (value, currency = 'TRY') => ({ '@type': 'OfferShippingDetails', shippingRate: { value, currency } });
  assert.equal(ship('https://fotocarsi.com/x', rate(0)), 'Ücretsiz kargo');
  assert.equal(ship('https://fotocarsi.com/x', rate(200)), 'Kargo 200 TL');
  assert.equal(ship('https://www.turkcell.com.tr/x', [rate('0.0')]), 'Ücretsiz kargo');
  assert.equal(ship('https://www.casper.com.tr/x', undefined), null);
  assert.equal(ship('https://www.casper.com.tr/x', rate('')), null);
  assert.equal(ship('https://www.casper.com.tr/x', rate(5, 'EUR')), null);
  assert.equal(ship('https://www.joker.com.tr/x', rate(0)), undefined);
  assert.equal(ship('https://sahtefotocarsi.com/x', rate(0)), undefined);
});

test('stok ve kargo yalnız AggregateOffer üzerindeyse oradan okunur (Turkcell)', () => {
  const agg = (availability) => productFromHtml(ld({ '@type': 'Product', name: 'Modem', offers: {
    '@type': 'AggregateOffer', lowPrice: 10, priceCurrency: 'TRY', availability,
    offers: [{ '@type': 'Offer', price: 10, priceCurrency: 'TRY' }],
    shippingDetails: { shippingRate: { value: '0.0', currency: 'TRY' } },
  } }), 'https://www.turkcell.com.tr/x');
  assert.equal(agg('https://schema.org/InStock').inStock, true);
  assert.equal(agg('https://schema.org/OutOfStock').inStock, false);
  assert.equal(agg('https://schema.org/InStock').shipping, 'Ücretsiz kargo');
});

test('yorum bloğundaki fiyatsız ürün yerine aynı ürünün fiyatlı kaydı okunur (Casper)', () => {
  const review = ld({ '@type': 'Review', itemReviewed: { '@type': 'Product', name: 'Excalibur E650', sku: 'E65' } });
  const main = (sku) => ld({ '@type': 'Product', name: 'Excalibur E650', sku, offers: { price: '100', priceCurrency: 'TRY' } });
  assert.equal(productFromHtml(review + main('E65'), 'u').price, '100');
  assert.equal(productFromHtml(review + main('BASKA'), 'u'), null);
});
