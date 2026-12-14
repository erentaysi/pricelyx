// Çalıştır: npm run test:seo
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { nameWithBrand, productTitle, productDescription, shorten } = jiti('./product-seo.ts');

const LONG = 'Casper Excalibur E650 Intel Core Ultra 5 225F 32GB RAM 2TB + 2TB SSD 6GB RTX 3050 Windows 11 Home Masaüstü Oyun Bilgisayarı E65Z.225F-DN50A-VFE';

test('kısa ad site adıyla, uzun ad site adı olmadan ve kesilmeden', () => {
  assert.equal(productTitle('LYKD Banana Pudra'), 'LYKD Banana Pudra Fiyatları');
  assert.deepEqual(productTitle(LONG), { absolute: `${LONG} Fiyatları` });
});

test('marka yalnız adda yoksa eklenir', () => {
  assert.equal(nameWithBrand('Matebook 14', 'HUAWEI'), 'HUAWEI Matebook 14');
  assert.equal(nameWithBrand('LENOVO ThinkPad', 'Lenovo'), 'LENOVO ThinkPad');
  assert.equal(nameWithBrand('Kulaklık', null), 'Kulaklık');
});

test('açıklama 155 karakteri aşmaz, fiyat hep görünür', () => {
  for (const stores of [['Casper'], ['Ayakkabı Dünyası', 'Sportive', 'Sporthink'], ['Trendyol', 'n11']]) {
    const d = productDescription(LONG, stores, 137998);
    assert.ok(d.length <= 155, `${d.length}: ${d}`);
    assert.match(d, /137\.998 TL/);
  }
  assert.ok(productDescription(LONG, [], 0).length <= 155);
});

test('kelime ortasından kesilmez', () => {
  assert.equal(shorten('Bir iki üç dört', 12), 'Bir iki üç…');
  assert.equal(shorten('kısa', 10), 'kısa');
});
