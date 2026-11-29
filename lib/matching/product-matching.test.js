// Çalıştır: node --test lib/matching/
const test = require('node:test');
const assert = require('node:assert/strict');
const m = require('./product-matching');

const cmp = (a, b) => m.compareFingerprints(m.fingerprint(a), m.fingerprint(b));

test('normalizeTitle: Türkçe katlama, birim, renk ve pazarlama gürültüsü', () => {
  assert.equal(m.normalizeTitle('Apple iPhone 16 128 GB Siyah - Apple Türkiye Garantili'), 'apple iphone 16 128gb');
  assert.equal(m.normalizeTitle('Philips Airfryer 1.200 Watt'), 'philips airfryer 1p200w');
  assert.equal(m.normalizeTitle('SAMSUNG Galaxy S24+ 256GB'), 'samsung galaxy s24 plus 256gb');
  assert.equal(m.normalizeTitle('Kulaklık İÇİN Kılıf'), 'kulaklik icin kilif');
});

test('cleanBarcode', () => {
  assert.equal(m.cleanBarcode(' 869-0000-000017 '), '8690000000017');
  assert.equal(m.cleanBarcode('08690000000017'), '8690000000017');
  assert.equal(m.cleanBarcode('12345'), null);
  assert.equal(m.cleanBarcode('00000000'), null);
  assert.equal(m.cleanBarcode(null), null);
});

const SAME = [
  [{ title: 'Apple iPhone 15 128GB Siyah', brand: 'Apple' }, { title: 'iPhone 15 128 GB Akıllı Telefon Mavi (Apple Türkiye Garantili)', brand: 'APPLE' }],
  [{ title: 'Samsung Galaxy S24 Ultra 256GB Titanyum', brand: 'Samsung' }, { title: 'SAMSUNG GALAXY S24 ULTRA 256 GB 12 GB RAM', brand: 'Samsung' }],
  [{ title: 'Dyson V15 Detect Absolute Kablosuz Süpürge', brand: 'Dyson' }, { title: 'Dyson V15 Detect Absolute Şarjlı Dikey Süpürge', brand: 'Dyson' }],
  [{ title: 'Sony WH-1000XM5 Kablosuz Kulaklık', brand: 'Sony' }, { title: 'Sony WH1000XM5 Gürültü Engelleyici Bluetooth Kulaklık Siyah', brand: 'Sony' }],
  [{ title: 'Philips Airfryer XXL HD9650/90', brand: 'Philips' }, { title: 'Philips HD9650/90 Airfryer XXL Fritöz', brand: 'Philips' }],
  [{ title: 'Apple AirPods Pro 2. Nesil USB-C', brand: 'Apple' }, { title: 'AirPods Pro (2. nesil) USB-C MagSafe Şarj Kutulu', brand: 'Apple' }],
  [{ title: 'Lego Classic 11717 Tuğla Paketi', brand: 'LEGO', barcode: '5702017117171' }, { title: 'Yaratıcı Yapım Seti', brand: 'Lego', barcode: '5702017117171' }],
];

const DIFFERENT = [
  [{ title: 'Apple iPhone 15 128GB', brand: 'Apple' }, { title: 'Apple iPhone 16 128GB', brand: 'Apple' }],
  [{ title: 'Apple iPhone 15 128GB', brand: 'Apple' }, { title: 'Apple iPhone 15 Pro 128GB', brand: 'Apple' }],
  [{ title: 'Apple iPhone 15 128GB', brand: 'Apple' }, { title: 'Apple iPhone 15 256GB', brand: 'Apple' }],
  [{ title: 'Samsung Galaxy S24 256GB', brand: 'Samsung' }, { title: 'Samsung Galaxy S24+ 256GB', brand: 'Samsung' }],
  [{ title: 'Apple Watch Series 9 45mm', brand: 'Apple' }, { title: 'Apple Watch Series 9 41mm', brand: 'Apple' }],
  [{ title: 'Dyson V15 Detect Süpürge', brand: 'Dyson' }, { title: 'Dyson V12 Detect Süpürge', brand: 'Dyson' }],
  [{ title: 'Xiaomi Redmi Note 13 256GB', brand: 'Xiaomi' }, { title: 'Xiaomi Redmi 13 256GB', brand: 'Xiaomi' }],
  [{ title: 'Philips Airfryer XXL HD9650/90', brand: 'Philips' }, { title: 'Tefal Airfryer XXL HD9650/90', brand: 'Tefal' }],
  [{ title: 'Prima Bebek Bezi 4 Numara 60 Adet', brand: 'Prima' }, { title: 'Prima Bebek Bezi 5 Numara 60 Adet', brand: 'Prima' }],
  [{ title: 'Lego Classic', brand: 'Lego', barcode: '5702017117171' }, { title: 'Lego Classic', brand: 'Lego', barcode: '5702017117188' }],
];

for (const [a, b] of SAME) {
  test(`aynı ürün: "${a.title}" ~ "${b.title}"`, () => {
    const r = cmp(a, b);
    assert.equal(r.match, true, JSON.stringify(r));
    assert.equal(cmp(b, a).match, true, 'simetrik olmalı');
  });
}
for (const [a, b] of DIFFERENT) {
  test(`farklı ürün: "${a.title}" ≠ "${b.title}"`, () => {
    const r = cmp(a, b);
    assert.equal(r.match, false, JSON.stringify(r));
    assert.equal(cmp(b, a).match, false, 'simetrik olmalı');
  });
}

test('toIlikePattern Türkçe harfleri tek karakter jokerle yakalar', () => {
  assert.equal(m.toIlikePattern('kulaklik'), '%k_lakl_k%');
  assert.equal(m.toIlikePattern('a%b_c'), '%ab_%');
});

test('anchorTokens model kodunu ve markayı öne alır', () => {
  const fp = m.fingerprint({ title: 'Philips HD9650/90 Airfryer XXL Fritöz', brand: 'Philips' });
  assert.deepEqual(m.anchorTokens(fp), ['hd9650', 'philips']);
});

test('seoSlug lib/utils generateSeoSlug ile aynı', () => {
  assert.equal(m.seoSlug('Çılgın Şık Ürün 128 GB!'), 'cilgin-sik-urun-128-gb');
});
