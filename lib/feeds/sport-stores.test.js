// Çalıştır: npm run test:feeds
const test = require('node:test');
const assert = require('node:assert/strict');
const { styleCode, codesFromUrl } = require('./sport-stores');
const { adaptStoreItem } = require('./store-adapt');
const { productFromHtml } = require('./jsonld');
const { fingerprint, compareFingerprints } = require('../matching/product-matching');

const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const offer = (price, stock) => ({ '@type': 'Offer', price, priceCurrency: 'TRY', ...(stock === undefined ? {} : { availability: `https://schema.org/${stock ? 'InStock' : 'OutOfStock'}` }) });
const read = (html, url) => adaptStoreItem(productFromHtml(html, url), html, url);
const same = (a, b) => compareFingerprints(fingerprint(a), fingerprint(b)).match;

test('stil kodu diğer mağazaların yazımına çevrilir', () => {
  assert.equal(styleCode('34-400731.07', 'Puma'), '40073107');
  assert.equal(styleCode('ID0478.-', 'adidas'), 'ID0478');
  assert.equal(styleCode('1376797.001', 'Under Armour'), '1376797-001');
  assert.equal(styleCode('1002098T.001', 'Converse'), '1002098T');
  assert.equal(styleCode('150066TK.BBK', 'Skechers'), '150066TK BBK');
  assert.equal(styleCode('NF0A8AETKY41', 'The North Face'), 'NF0A8AETKY41');
  assert.equal(styleCode('100209145-X', 'Reebok'), '100209145');
  assert.equal(styleCode('UNONESIZE1', 'United4'), null);
});

test('Korayspor: ilk beden tükenmiş olsa da ürün stokta; beden ada, barkod eşleştirmeye girmez', () => {
  const url = 'https://www.korayspor.com/nike-tisort-hv8182-410/';
  const size = (s, stock) => ({ '@type': 'Product', name: `Nike Forma Y NK DF ${s}`, sku: 'HV8182-410', size: s, gtin13: '0198726124848', brand: { name: 'Nike' }, offers: offer(999, stock) });
  const html = ld({ '@type': 'ProductGroup', name: 'Nike Forma Y NK DF', hasVariant: [size('S', false), size('M', true)] });
  const p = read(html, url);
  assert.deepEqual([p.title, p.inStock, p.barcode, p.strictMatch], ['Nike Forma Y NK DF HV8182-410', true, null, true]);
  assert.equal(same(p, { title: 'Nike Dri-Fit Park Erkek Mavi Forma HV8182-410', brand: 'Nike', barcode: '0198726124855' }), true);
  assert.equal(same(p, { title: 'Nike Forma Y NK DF HV8182-010', brand: 'Nike' }), false);
  assert.equal(read(ld({ '@type': 'ProductGroup', name: 'X', hasVariant: [size('S', false)] }), url).inStock, false);
});

test('SuperStep: marka mağaza adı değil; renk no birleşir', () => {
  const url = 'https://www.superstep.com.tr/urun/puma-court-classico/34-400731/';
  const html = ld({ '@type': 'Product', name: 'Puma Court Classico Erkek Beyaz', sku: '34-1', category: 'PUMA', brand: { name: 'SuperStep' }, offers: offer(4699, true) }) + '<script>x("{\\"integration_model_renk\\":\\"34-400731.07\\"}")</script>';
  const p = read(html, url);
  assert.deepEqual([p.title, p.brand], ['Puma Court Classico Erkek Beyaz 40073107', 'Puma']);
});

test('Nike: stok sayfa verisinden, renk adı başlıktan atılır; bilgi yoksa stok bilinmiyor', () => {
  const url = 'https://www.nike.com/tr/t/p-6000-DsMonn7D';
  const group = ld({ '@type': 'ProductGroup', name: 'Nike P-6000', hasVariant: [{ '@type': 'Product', name: 'Nike P-6000 Kadın Ayakkabısı - Summit White/Phantom', offers: { '@type': 'Offer', url: `${url}/IX7435-121`, price: 7499, priceCurrency: 'TRY' } }] });
  const state = (s) => `<script>{"colorwayImages":[{"statusModifier":"SOLD_OUT","id":"1","styleColor":"AA1111-111"},{"statusModifier":"${s}","id":"2","styleColor":"IX7435-121"}]}</script>`;
  const p = read(group + state('BUYABLE_BUY'), url);
  assert.deepEqual([p.title, p.inStock], ['Nike P-6000 Kadın Ayakkabısı IX7435-121', true]);
  assert.equal(read(group + state('SOLD_OUT'), url).inStock, false);
  assert.equal(read(group, url).inStock, null);
});

test('Skechers: fiyat "Price" alanında; farklı renk kodu ayrı ürün', () => {
  const url = 'https://www.skechers.com.tr/p-x-237104-bbk';
  const html = ld({ '@type': 'Product', name: 'Skechers Bionic Trail Erkek Bot 237104 BBK', sku: '237104 BBK', brand: { name: 'Skechers' }, offers: { '@type': 'Offer', Price: '6174.35', priceCurrency: 'TRY', availability: 'https://schema.org/InStock' } });
  const p = read(html, url);
  assert.equal(p.price, '6174.35');
  assert.equal(same(p, { title: 'Skechers Bionic Trail Erkek Siyah Bot 237104-BBK', brand: 'Skechers' }), true);
  assert.equal(same(p, { title: 'Skechers Bionic Trail Erkek Bot 237104 NVY', brand: 'Skechers' }), false);
});

test('FLO grubu: ürün no ada yazılır; Reebok verisi sayfadaki koddan okunur', () => {
  const url = 'https://www.reebok.com.tr/urun/reebok-floatzig-2-102180658';
  const data = { '@type': 'Product', name: 'FLOATZIG 2 Siyah Erkek Koşu Ayakkabısı', brand: { name: 'Reebok' }, offers: offer('6499.99', true) };
  const p = read(`<script>document.querySelector('#productDetailSchema').textContent = JSON.stringify(  ${JSON.stringify(data).slice(0, -1)},\n }, null, "\\t");\n</script>`, url);
  assert.deepEqual([p.title, p.price], ['Reebok FLOATZIG 2 Siyah Erkek Koşu Ayakkabısı 102180658', '6499.99']);
});

test('kodu olmayan ürün alınmaz; linkteki kodlar öncelik için okunur', () => {
  const url = 'https://www.intersport.com.tr/urun/united4-corap/unonesize1-mnt/';
  assert.equal(read(ld({ '@type': 'Product', name: 'United4 Çorap', offers: offer(99, true) }), url), null);
  assert.ok(codesFromUrl('https://www.korayspor.com/nike-tisort-hv8182-410/').includes('hv8182410'));
  assert.ok(codesFromUrl('https://www.lumberjack.com.tr/urun/lumberjack-sn77-102024675').includes('102024675'));
  assert.deepEqual(codesFromUrl('https://www.karaca.com/urun/tencere-123456'), []);
});

test('aynı model kodunun farklı renk eki ayrı üründür (harfli ek dahil)', () => {
  const p = (title) => ({ title, brand: 'Quiksilver' });
  assert.equal(same(p('Quiksilver Decades Erkek Gri Şapka AQYHA04002-SGRH'), p('Quiksilver Decades Siyah Şapka AQYHA04002-999')), false);
  assert.equal(same(p('Quiksilver Decades Erkek Yeşil Şapka AQYHA04002-15484'), p('Quiksilver Decades Lacivert Şapka AQYHA04002-BYJH')), false);
  assert.equal(same(p('Quiksilver Decades Erkek Gri Şapka AQYHA04002-SGRH'), p('Quiksilver Decades Hdwr Erkek Gri Günlük Stil Şapka Aqyha04002-sgrh')), true);
});
