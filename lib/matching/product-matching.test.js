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
  [{ title: 'Samsung Galaxy S24 Ultra 256 GB 12 GB Ram Titanyum Siyah', brand: 'Samsung' }, { title: 'Samsung Galaxy S24 Ultra 12/256 GB Titanium Black', brand: 'Samsung' }],
  [{ title: 'Xiaomi Redmi Note 13 8GB+256GB', brand: 'Xiaomi' }, { title: 'Xiaomi Redmi Note 13 256 GB 8 GB RAM', brand: 'Xiaomi' }],
  [{ title: 'Apple iPhone 15 Pro Max 256 GB Natürel Titanyum', brand: 'Apple' }, { title: 'iPhone 15 Pro Max 256GB Natural Titanium Cep Telefonu (Apple Türkiye Garantili)', brand: 'Apple' }],
  [{ title: 'Apple iPhone 15 128GB Siyah', brand: 'Apple' }, { title: 'iPhone 15 128 GB Akıllı Telefon Mavi (Apple Türkiye Garantili)', brand: 'APPLE' }],
  [{ title: 'Samsung Galaxy S24 Ultra 256GB Titanyum', brand: 'Samsung' }, { title: 'SAMSUNG GALAXY S24 ULTRA 256 GB 12 GB RAM', brand: 'Samsung' }],
  [{ title: 'Dyson V15 Detect Absolute Kablosuz Süpürge', brand: 'Dyson' }, { title: 'Dyson V15 Detect Absolute Şarjlı Dikey Süpürge', brand: 'Dyson' }],
  [{ title: 'Sony WH-1000XM5 Kablosuz Kulaklık', brand: 'Sony' }, { title: 'Sony WH1000XM5 Gürültü Engelleyici Bluetooth Kulaklık Siyah', brand: 'Sony' }],
  [{ title: 'Philips Airfryer XXL HD9650/90', brand: 'Philips' }, { title: 'Philips HD9650/90 Airfryer XXL Fritöz', brand: 'Philips' }],
  [{ title: 'Apple AirPods Pro 2. Nesil USB-C', brand: 'Apple' }, { title: 'AirPods Pro (2. nesil) USB-C MagSafe Şarj Kutulu', brand: 'Apple' }],
  [{ title: 'Lenovo LOQ 15AHP10 AMD Ryzen 7 250 32GB 1TB SSD RTX 5050 8GB 15.6" FHD 83JG00BNTR', brand: 'Lenovo' }, { title: 'LOQ 15AHP10 AMD Ryzen 7 250 32GB 1TB SSD RTX 5050 8GB (100W) 15.6" FHD IPS 144Hz Freedos 83JG00BNTR', brand: 'Lenovo' }],
  [{ title: 'Philips CP0668/01 Teleskobik Boru Aksesuarı', brand: 'Philips' }, { title: 'Philips CP0668/01 Teleskobik Boru 1 Adet Orjinal Süpürge Aksesuarı Uyumlu XC8043', brand: 'Philips' }],
  [{ title: 'Lego Classic 11717 Tuğla Paketi', brand: 'LEGO', barcode: '5702017117171' },{ title: 'Yaratıcı Yapım Seti', brand: 'Lego', barcode: '5702017117171' }],
  // Spor mağazaları aynı stil koduna çok farklı ad yazıyor (9 Aralık 2026 model kodu birleştirmesi):
  [{ title: 'PUMA Rebound LITE Genç Ayakkabı 39899309', brand: 'Puma' }, { title: 'Puma Reb-L Jr Çocuk Sneaker 39899309', brand: 'Puma' }],
  [{ title: 'PUMA PUMA Phase Patch 20L Sırt Çantası 09293801', brand: 'Puma' }, { title: 'Puma Phase Patch Siyah Unisex Sırt Çantası 9293801', brand: 'Puma' }],
  [{ title: 'Nike Air Open-Hem Fleece Erkek Siyah Eşofman Altı IF1284-010', brand: 'Nike' }, { title: 'Nike Ait Bb Oh Erkek Siyah Eşofman Altı IF1284-010', brand: 'Nike' }],
  [{ title: 'New Balance 515 Çocuk Siyah Spor Ayakkabı P5151H0', brand: 'New Balance' }, { title: 'New Balance Nb Pre-School Siyah Unisex Sneaker P5151H0', brand: 'New Balance' }],
];

const DIFFERENT = [
  [{ title: 'Xiaomi Redmi Note 13 8/256 GB', brand: 'Xiaomi' }, { title: 'Xiaomi Redmi Note 13 8/128 GB', brand: 'Xiaomi' }],
  [{ title: 'Apple iPhone 15 Pro Max 256 GB', brand: 'Apple' }, { title: 'Apple iPhone 15 Pro 256 GB', brand: 'Apple' }],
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
  // Güçlü model kodu kapasite farkını ve farklı stil kodunu ezmez:
  [{ title: 'Samsung Galaxy S24 SM-S921B 128GB', brand: 'Samsung' }, { title: 'Samsung Galaxy S24 SM-S921B 256GB', brand: 'Samsung' }],
  [{ title: 'Puma Rebound V6 Low Erkek Beyaz Sneaker 40638801', brand: 'Puma' }, { title: 'Puma Rebound V6 Low Erkek Siyah Sneaker 40638802', brand: 'Puma' }],
  [{ title: 'Asus Zenbook S16 UM5606GA-SS308W AMD Ryzen AI 9 465 32GB 1TB SSD Windows 11 Home', brand: 'Asus' }, { title: 'ASUS ZenBook S16 Oled UM5606GA-SS205W 3K AMD Ryzen AI 9-465 32 GB RAM 1 TB SSD', brand: 'Asus' }],
  [{ title: 'Crucial Pro 32GB (2x16) DDR4 3200MHz CL22 Masaüstü RAM', brand: 'Crucial' }, { title: 'Crucial Pro 3200MHz UDIMM CL22 CP2K16G4DFRA32A Masaüstü Ram', brand: 'Crucial' }],
  // Canlı veride dry-run'ın yakaladığı yanlış eşleşmeler:
  [{ title: 'Roboclinic Roborock Q Revo L Robot Süpürge Uyumlu Yedek Çöp Toz Torbası 10 Adet', brand: 'Roborock' }, { title: 'Roborock Saros 20 Robot Süpürge Uyumlu Yedek Toz Torbası 10 Adet', brand: 'Roborock' }],
  [{ title: 'JBL Tune Buds2 Kulakiçi Tws Kulaklık, Siyah', brand: 'JBL' }, { title: 'JBL Wave Buds2, Kablosuz Kulakiçi Kulaklık, IE, Siyah', brand: 'JBL' }],
  [{ title: 'Huawei Matebook D16 I5-13420H 16GB Ram 512GB SSD 16" Fhd IPS WIN11PRO Notebook', brand: 'Huawei' }, { title: 'Huawei MateBook D16 Intel Core i5 13420H 16GB 512GB SSD Freedos 16" Taşınabilir Bilgisayar', brand: 'Huawei' }],
  [{ title: 'Roborock Qrevo Curv 2 Pro Akıllı Robot Süpürge 25000 Pa Emiş Gücü', brand: 'Roborock' }, { title: 'Roborock Qrevo Edge 2 Pro Akıllı Robot Süpürge', brand: 'Roborock' }],
  [{ title: 'TY6993 X-Pert 3.60 Kablosuz Dikey Şarjlı Süpürge', brand: 'Tefal' }, { title: 'Tefal Rowenta X-Pert 3.60 Süpürücü Başlık Aksesuarı Uyumlu Modellerle', brand: 'Tefal' }],
  [{ title: 'Quiclean Pro 22.2 V Kablosuz Dikey Şarjlı Süpürge', brand: 'Heifer' }, { title: 'Heifer Quiclean Pro Şarjlı Kablosuz Dikey Süpürge - Toz Haznesi Kapağı', brand: 'Heifer' }],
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

test('kısa başlıkta tek kelime farkı farklı ürün', () => {
  assert.equal(cmp({ title: 'Beaulis Show It Dipliner' }, { title: 'Beaulis Zoom It Dipliner' }).match, false);
  assert.equal(cmp({ title: 'Beaulis Zoom It Dipliner' }, { title: 'Beaulis Zoom It Dipliner Siyah' }).match, true);
});

test('barkod: mağaza iç kodları (2 ile başlayan) eşleştirmede kullanılmaz', () => {
  const { cleanBarcode } = require('./product-matching');
  assert.equal(cleanBarcode('2050003003957'), null);
  assert.equal(cleanBarcode('8690604310715'), '8690604310715');
});

test('teknik özellik çelişkisi: aynı barkod olsa da farklı ekran kartı/işlemci/hacim eşleşmez', () => {
  const { specConflict, extractSpecs } = m;
  assert.deepEqual([...extractSpecs('Excalibur G920 12GB RTX 5070Ti Win11').gpu], ['5070ti']);
  assert.deepEqual([...extractSpecs('Lenovo LOQ i7-13650HX RTX5060').cpu], ['13650hx']);
  assert.equal(specConflict(
    'CASPER Excalibur G920 RTX5090 24GB 300Hz G920.1490-DF90X-E i9-14900HX',
    'Excalibur G920.1490-CQP0A-E i9-14900HX 1TB 12GB RTX 5070Ti Win11 Home'), 'gpu');
  assert.equal(specConflict('IdeaPad Slim 3 i5 13420H 16 GB', 'IdeaPad Slim 3 i5-13620H 16 GB'), 'cpu');
  assert.equal(specConflict('Rabanne 1 Million EDP 100 ml', 'Rabanne 1 Million EDP 50 ml'), 'ml');
  // Aynı donanım, farklı yazım: çelişki yok
  assert.equal(specConflict('Legion Pro 7 RTX 5070 Ti 275HX', 'Legion Pro 7 rtx5070ti 275hx'), null);
  // Bir tarafta özellik yok: karar başlık kurallarına kalır
  assert.equal(specConflict('Asus ROG Strix G16 G614PR', 'Asus ROG Strix G16 G614PR RTX5070Ti'), null);
  const a = m.fingerprint({ title: 'Casper Excalibur G920 RTX5090 i9-14900HX', barcode: '8699247962787' });
  const b = m.fingerprint({ title: 'Casper Excalibur G920 RTX 5070Ti i9-14900HX', barcode: '8699247962787' });
  assert.equal(m.compareFingerprints(a, b).reason, 'spec_gpu');
});
