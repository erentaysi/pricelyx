// Çalıştır: npm run test:seo
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { nameWithBrand, productTitle, productDescription, shorten } = jiti('./product-seo.ts');

const LONG = 'Casper Excalibur E650 Intel Core Ultra 5 225F 32GB RAM 2TB + 2TB SSD 6GB RTX 3050 Windows 11 Home Masaüstü Oyun Bilgisayarı E65Z.225F-DN50A-VFE';

test('ad kısaltılmaz; fiyat yalnız sığarsa başlığa girer', () => {
  assert.equal(productTitle('LYKD Banana Pudra'), 'LYKD Banana Pudra Fiyatları');
  assert.equal(productTitle('LYKD Banana Pudra', 349.9), "LYKD Banana Pudra Fiyatları: 350 TL'den");
  assert.deepEqual(productTitle('Philips XC7040/01 Dikey Süpürge', 13599), { absolute: "Philips XC7040/01 Dikey Süpürge Fiyatları: 13.599 TL'den" });
  assert.deepEqual(productTitle(LONG), { absolute: `${LONG} Fiyatları` });
  assert.deepEqual(productTitle(LONG, 137998), { absolute: `${LONG} Fiyatları` });
  assert.equal(productTitle('LYKD Banana Pudra', 349.9, 3), "LYKD Banana Pudra Fiyatları: 3 Mağazada 350 TL'den");
  assert.equal(productTitle('LYKD Banana Pudra', 349.9, 1), "LYKD Banana Pudra Fiyatları: 350 TL'den");
  assert.deepEqual(productTitle('Philips XC7040/01 Dikey Süpürge', 13599, 4), { absolute: "Philips XC7040/01 Dikey Süpürge Fiyatları: 13.599 TL'den" });
});

test('marka yalnız adda yoksa eklenir, iki kez yazılmışsa bir kez kalır', () => {
  assert.equal(nameWithBrand('Matebook 14', 'HUAWEI'), 'HUAWEI Matebook 14');
  assert.equal(nameWithBrand('LENOVO ThinkPad', 'Lenovo'), 'LENOVO ThinkPad');
  assert.equal(nameWithBrand('Kulaklık', null), 'Kulaklık');
  assert.equal(nameWithBrand('PUMA PUMA Club II Era Ayakkabı', 'Puma'), 'PUMA Club II Era Ayakkabı');
  assert.equal(nameWithBrand('Joseph Joseph Totem Çöp Kovası', 'Joseph Joseph'), 'Joseph Joseph Totem Çöp Kovası');
  // Büyük I: Türkçe küçültmede ı olur, yine de aynı marka sayılır
  assert.equal(nameWithBrand('Huawei FreeArc Kulaklık', 'HUAWEI'), 'Huawei FreeArc Kulaklık');
  assert.equal(nameWithBrand('Xiaomi Redmi Note 14', 'XIAOMI'), 'Xiaomi Redmi Note 14');
  assert.equal(nameWithBrand('LOGITECH LOGITECH G316 Klavye', 'Logitech'), 'LOGITECH G316 Klavye');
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
