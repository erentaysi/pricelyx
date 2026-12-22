// Çalıştır: npm run test:feeds
const test = require('node:test');
const assert = require('node:assert/strict');
const { adaptStoreItem, sizesFromUrl } = require('./store-adapt');
const { productFromHtml } = require('./jsonld');
const { fingerprint, compareFingerprints, findMatchingProduct } = require('../matching/product-matching');

const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
const crumbs = (...names) => ld({ '@type': 'BreadcrumbList', itemListElement: names.map((name) => ({ '@type': 'ListItem', name })) });
const item = (title, extra = {}) => ({ id: '1', title, price: '100', originalPrice: null, url: '', barcode: null, brand: null, inStock: true, image: null, ...extra });
const same = (a, b) => compareFingerprints(fingerprint(a), fingerprint(b)).match;

test('IKEA: marka, ölçü ve ürün no eklenir; aynı adlı iki boy ayrı ürün kalır', () => {
  const html = crumbs('Ana Sayfa', 'Ürünler', 'Mobilyalar', 'Dolaplar');
  const a = adaptStoreItem(item('BESTA dolap ünitesi, venge', { brand: 'BESTÅ' }), html, 'https://www.ikea.com.tr/urun/besta-venge-120x40x64-cm-dolap-unitesi-50245953');
  const b = adaptStoreItem(item('BESTA dolap ünitesi, venge', { brand: 'BESTÅ' }), html, 'https://www.ikea.com.tr/urun/besta-venge-60x40x64-cm-dolap-unitesi-10245955');
  assert.equal(a.title, 'IKEA BESTA dolap ünitesi, venge 120x40x64 cm 50245953');
  assert.equal(a.brand, 'IKEA');
  assert.equal(a.categorySlug, 'mobilya-dekorasyon');
  assert.equal(same(a, b), false);
  assert.equal(same(a, a), true);
});

test('IKEA: restoran yemeği alınmaz; belirsiz ölçü yazılmaz', () => {
  assert.equal(adaptStoreItem(item('Fish and chips'), crumbs('IKEA', 'Ürünler', 'IKEA Yiyecek-İçecek', 'İsveç Restoranı'), 'https://www.ikea.com.tr/urun/fish-and-chips-ana-yemek-96250786'), null);
  assert.equal(adaptStoreItem(item('NORDEN yemek masası'), crumbs('IKEA', 'Ürünler', 'Mobilyalar', 'Yemek Masası Takımları'), 'https://www.ikea.com.tr/urun/norden-yemek-masasi-09630071').title, 'IKEA NORDEN yemek masası 09630071');
  assert.deepEqual(sizesFromUrl('/urun/x-0-5-lt-termos-1'), []);
  assert.deepEqual(sizesFromUrl('/urun/x-120-210-cm-masa-1'), []);
  assert.deepEqual(sizesFromUrl('/urun/bekvam-beyaz-50-cm-tabure-1'), ['50 cm']);
});

test('Boyner: renk seçenekli sayfada bu sayfanın ürünü ve fiyatı okunur', () => {
  const url = 'https://www.boyner.com.tr/nicer-gomlek-lacivert-p-15512616';
  const html = ld({ '@graph': [
    { '@type': 'ProductGroup', name: 'Nicer', hasVariant: [{ '@type': 'Product', '@id': url, sku: '1' }, { '@type': 'Product', '@id': 'https://www.boyner.com.tr/nicer-gomlek-yesil-p-15512617', sku: '2' }] },
    { '@type': 'Product', '@id': 'https://www.boyner.com.tr/benzer-p-9', name: 'Benzer Ürün', offers: { '@type': 'Offer', price: 5, priceCurrency: 'TRY' } },
    { '@type': 'Product', '@id': url, name: 'Nicer Gömlek Lacivert M', gtin13: '8684195271081', brand: { name: 'LUFIAN' }, offers: { '@type': 'Offer', price: 1199.99, priceCurrency: 'TRY', availability: 'https://schema.org/InStock' } },
  ] }) + crumbs('Anasayfa', 'Erkek', 'Giyim', 'Gömlek');
  const p = adaptStoreItem(productFromHtml(html, url), html, url);
  assert.equal(p.title, 'LUFIAN Nicer Gömlek Lacivert');
  assert.equal(p.price, '1199.99');
  assert.equal(p.barcode, '8684195271081');
  assert.equal(p.categorySlug, 'erkek-giyim');
});

test('Boyner: barkod olmayan mağaza kodu atılır, ayırt edici kod yoksa ürün no eklenir', () => {
  const p = adaptStoreItem(item('Fitilli T-Shirt', { brand: 'Gap', barcode: '323744677' }), crumbs('Anasayfa', 'Çocuk', 'Giyim'), 'https://www.boyner.com.tr/fitilli-t-shirt-p-16300001');
  assert.equal(p.barcode, null);
  assert.equal(p.title, 'Gap Fitilli T-Shirt 16300001');
  const q = adaptStoreItem(item('Yüzük', { barcode: '824367821618-12' }), '', 'https://www.boyner.com.tr/yuzuk-p-16300002');
  assert.equal(q.barcode, null);
});

test('Beymen: açıklamasında ham satır sonu olan veri okunur', () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"Kase","description":"bir\n\niki","brand":{"name":"Bernardaud"},"offers":{"@type":"Offer","price":"500","priceCurrency":"TRY"}}</script>';
  assert.equal(productFromHtml(html, 'https://www.beymen.com/tr/p_kase_1').title, 'Kase');
});

test('Beymen: marka ve ürün no ada eklenir; parfümde eklenmez', () => {
  const g = adaptStoreItem(item('Haki Keten Gömlek', { brand: 'Network' }), '', 'https://www.beymen.com/tr/p_network-haki-keten-gomlek_1920999');
  assert.equal(g.title, 'Network Haki Keten Gömlek 1920999');
  const p = adaptStoreItem(item('Delina EDP 75 ml Kadın Parfüm', { brand: 'Parfums de Marly' }), '', 'https://www.beymen.com/tr/p_x_304988');
  assert.equal(p.title, 'Parfums de Marly Delina EDP 75 ml Kadın Parfüm');
  assert.equal(p.categorySlug, 'saglik-bakim-kozmetik');
});

test('tütün ürünü alınmaz; ölçü kod sayılmaz; "takım" takı değildir', () => {
  const u = 'https://www.beymen.com/tr/p_x_1919999';
  assert.equal(adaptStoreItem(item('Grande Humidor 100s Puro Kutusu', { brand: 'Adorini' }), '', u), null);
  const h = adaptStoreItem(item('Solid Yüz Havlusu 50x90 cm', { brand: 'Chakra' }), '', u);
  assert.equal(h.title, 'Chakra Solid Yüz Havlusu 50x90 cm 1919999');
  assert.equal(h.categorySlug, 'ev-tekstili');
  const b = adaptStoreItem(item('Bikini Takım', { brand: 'Zeki' }), crumbs('Anasayfa', 'Kadın', 'Bikini Takım'), 'https://www.boyner.com.tr/x-p-16300003');
  assert.equal(b.categorySlug, 'kadin-giyim');
});

test('başka mağazanın ürünü aynen döner', () => {
  const x = item('Deneme');
  assert.equal(adaptStoreItem(x, '', 'https://www.karaca.com/deneme'), x);
});

test('strict: ad benzerliğiyle bağlanmaz, model koduyla ve aynı hacimli yakın adla bağlanır', async () => {
  const db = (title) => ({ from: () => { const q = { select: () => q, eq: () => q, ilike: () => q, limit: async () => ({ data: [{ id: 'a', slug: 'a', title, brand_id: 1, barcode: null, canonical_id: null }], error: null }) }; return q; } });
  const find = (mine, other, brand, strict) => findMatchingProduct(db(other), { title: mine, brand, strict }, [{ id: 1, name: brand }]);
  assert.equal((await find('Lacoste Siyah Erkek Kazak', 'Lacoste Erkek Siyah Yün Kazak', 'Lacoste', false)).method, 'title');
  assert.equal(await find('Lacoste Siyah Erkek Kazak', 'Lacoste Erkek Siyah Yün Kazak', 'Lacoste', true), null);
  assert.equal((await find('Puma Kadın Mont 40638801', 'Puma Essentials 40638801 Mont', 'Puma', true)).method, 'model_code');
  assert.equal(await find('KitchenAid 5KSM175PS Candy Apple Mikser', 'KitchenAid 5KSM175PS Vintage Blue Mikser', 'KitchenAid', true), null);
  assert.equal((await find('Lancome Idole EDP 50 ml Kadın Parfüm', 'Lancome Idole EDP 50 ml Kadın Parfüm', 'Lancome', true)).method, 'title');
  assert.equal(await find('Lancome Idole EDP 50 ml Kadın Parfüm', 'Lancome Idole EDP 100 ml Kadın Parfüm', 'Lancome', true), null);
});
