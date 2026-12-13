const test = require('node:test');
const assert = require('node:assert/strict');
const { troyBrand } = require('./troy-brand');
const T = 'https://www.troyestore.com/x_1';
const b = (title) => troyBrand('Apple', title, T);

test('başka markalar ürün adından okunur', () => {
  assert.equal(b('JBL Tune 310C USB-C Kulakiçi Kulaklık - Siyah'), 'JBL');
  assert.equal(b('Thule Subterra 2 Çanta'), 'Thule');
  assert.equal(b('SPERA iPhone 17 Kılıf'), 'Spera');
  assert.equal(b('I·PRO iPhone 14 / 13 FullFit Temperli Cam Ekran Koruyucu'), 'I·PRO');
  assert.equal(b('Case Logic 13 inç Notebook Kılıfı - Grafit'), 'Case Logic');
  assert.equal(b('Piili Apple iPad 10.9/11 Multi Bracket Deri Kılıf - Siyah'), 'Piili');
  assert.equal(b('MagSafe özellikli Beats iPhone 16 Kılıfı - Gece Siyahı'), 'Beats');
});

test('Apple ürünleri Apple kalır', () => {
  for (const t of ['iPhone 17 Pro 1TB Kozmik Turuncu', 'Teşhir - Apple Watch Ultra 3', '42 mm Açık Mavi Spor Loop', '46mm Volt Splash Nike Spor Kordon', 'i 40 mm Tebeşir Rengi Nike Spor Loop',
    '13" MacBook Air: 10 çekirdekli CPU', '12.9 inç iPad Pro (5. nesil) için Smart Folio - Beyaz', '35 W Çift USB-C Bağlantı Noktalı Güç Adaptörü', 'Çapraz Askı – Lacivert',
    'PROLED XDR Ekranlı MacBook Pro 14 inç', 'MagSafe Şarj Aygıtı (2 m)', 'iMac 24 inç', 'Magic Mouse (USB-C)']) assert.equal(b(t), 'Apple', t);
});

test('tanınmayan ad boş kalır, başka mağazaya dokunulmaz', () => {
  assert.equal(b('YeniMarka iPhone 18 Kılıf'), null);
  assert.equal(troyBrand('Apple', 'JBL Tune', 'https://www.trendyol.com/x'), 'Apple');
  assert.equal(troyBrand('JBL', 'Tune 310C', T), 'JBL');
  assert.equal(troyBrand('Apple', 'Keephone Apple iPhone 18 Pro Max Kılıf', 'https://www.gurgencler.com.tr/x'), 'Keephone');
});
