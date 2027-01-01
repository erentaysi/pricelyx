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
  [{ title: 'Apple iPhone 15 128GB Siyah', brand: 'Apple' }, { title: 'iPhone 15 128 GB Akıllı Telefon Black (Apple Türkiye Garantili)', brand: 'APPLE' }],
  [{ title: 'Apple iPhone 17 256GB Sis Mavisi', brand: 'Apple' }, { title: 'iPhone 17 256 GB Mavi', brand: 'Apple' }],
  [{ title: 'Nike Pegasus 41 Kadın Siyah Koşu Ayakkabısı', brand: 'Nike' }, { title: 'Nike Pegasus 41 Siyah Koşu Ayakkabısı', brand: 'Nike' }],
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
  // Foto Çarşı ilk turu (14 Aralık 2026): marka adındaki rakam ve dürbün ölçüsü model kodu sayılıyordu.
  [{ title: 'Insta360 Ace Pro / Ace Pro 2 Screen Protector (Ekran Koruyucu)', brand: 'Insta360' }, { title: 'Insta360 Crab Clamp', brand: 'Insta360', barcode: '6977644766873' }],
  [{ title: 'Insta360 Ace Pro 2 Star Filter', brand: 'Insta360' }, { title: 'Insta360 Motorcycle U-Bolt Mount (Yeni Versiyon)', brand: 'Insta360' }],
  [{ title: 'Nikon Aculon A211 16x50 Dürbün', brand: 'Nikon' }, { title: 'Nikon Action 16x50 Dürbün', brand: 'Nikon' }],
  [{ title: 'Nikon Z 24-70mm F/2.8 S Lens', brand: 'Nikon' }, { title: 'Nikon Z 24-70mm İi F/2.8 S Lens', brand: 'Nikon' }],
  [{ title: 'Nikon Zfc 16-50 mm VR Vlogger Aynasız Fotoğraf Makinesi Kit', brand: 'Nikon' }, { title: 'Nikon Zfc 16-50 mm Aynasız Fotoğraf Makinesi Kit', brand: 'Nikon' }],
  // Tek ve çift vericili mikrofon seti; iki mağaza aynı barkodu yazmış:
  [{ title: 'DJI Mic Mini 2S (1 TX + 1 RX)', brand: 'DJI', barcode: '6937224149403' }, { title: 'Dji Mic Mini 2S (2 TX + 1 RX + Şarj Kutusu)', brand: 'DJI', barcode: '6937224149403' }],
  [{ title: 'Apple Watch Ultra 4 GPS + Cellular 49 mm Titanyum Kasa ve Milanese Loop', brand: 'Apple' }, { title: 'Apple Watch Ultra 4 GPS + Cellular, 49mm Titanyum Kasa ve Alpine Loop', brand: 'Apple' }],
  [{ title: 'iPad Air M4 Wi-Fi Cellular 11 inç 128GB', brand: 'Apple' }, { title: 'Apple 11 inç iPad Air M4 Wi-Fi 128GB Mavi', brand: 'Apple' }],
  [{ title: 'MacBook Pro Proled XDR 16 inç M5 Max 36GB 2TB SSD', brand: 'Apple' }, { title: 'MacBook Pro 16 inç M5 Max 36GB 2TB SSD', brand: 'Apple' }],
  [{ title: 'Apple AirPods 4', brand: 'Apple' }, { title: 'Apple Airpods 4. Nesil Aktif Gürültü Önleme Özellikli', brand: 'Apple' }],
  [{ title: 'Arnica Solara Flex Şarjlı Dik Süpürge', brand: 'Arnica' }, { title: 'Arnica Solara Şarjlı Dik Süpürge', brand: 'Arnica' }],
  [{ title: 'Tulpar T7 V26.2.2 17,3" Oyun Bilgisayarı', brand: 'Monster Notebook' }, { title: 'Tulpar T7 V26.2 17,3" Oyun Bilgisayarı', brand: 'Monster Notebook' }],
  // Outlet/teşhir ürünü sıfır ürünle karşılaştırılmaz, barkodu tutsa da:
  [{ title: 'iPhone 17 256 GB - Ada Çayı - Outlet', brand: 'Apple' }, { title: 'iPhone 17 256 GB Ada Çayı', brand: 'Apple' }],
  [{ title: 'Teşhir - Apple Watch Ultra 3', brand: 'Apple', barcode: '5702017117171' }, { title: 'Apple Watch Ultra 3', brand: 'Apple', barcode: '5702017117171' }],
  // Parça, ana ürünün barkoduyla satılıyor (22 Aralık 2026):
  [{ title: 'Dyson V16 Piston Animal Kablosuz Süpürge Ayaklı Ünite', brand: 'Dyson', barcode: '5025155116944' }, { title: 'V16 Piston Animal kablosuz süpürge (Mat siyah/Bakır)', brand: 'Dyson', barcode: '5025155116944' }],
  [{ title: 'DJI Mic 3 Charging Case', brand: 'DJI', barcode: '6937224116382' }, { title: 'DJI Mic 3 2 Kişilik Kompakt Dijital Kablosuz Mikrofon Sistemi', brand: 'DJI', barcode: '6937224116382' }],
  // Renk ve cinsiyet (14 Aralık 2026): iki başlıkta da yazıyor ve farklıysa ayrı ürün.
  [{ title: 'Apple iPhone 15 128GB Siyah', brand: 'Apple' }, { title: 'iPhone 15 128 GB Akıllı Telefon Mavi (Apple Türkiye Garantili)', brand: 'APPLE' }],
  [{ title: 'Nike Juniper Trail 3 Kadın Gri Koşu Ayakkabısı', brand: 'Nike' }, { title: 'Nike Juniper Trail 3 Erkek Gri Koşu Ayakkabısı', brand: 'Nike' }],
  [{ title: 'Nike Revolution 7 Kadın Pembe Koşu Ayakkabısı', brand: 'Nike' }, { title: 'Nike Revolution 7 Kadın Beyaz Koşu Ayakkabısı', brand: 'Nike' }],
  [{ title: 'Nike Phantom 6 Low Academy Erkek Krampon', brand: 'Nike' }, { title: 'Nike Phantom 6 Low Academy Çocuk Krampon', brand: 'Nike' }],
  [{ title: 'Hawk Gaming Fab V Serisi Kumaş Oyuncu Koltuğu', brand: 'Hawk' }, { title: 'Hawk Gaming Fab C1 Serisi Kumaş Oyuncu Koltuğu', brand: 'Hawk' }],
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

test('Apple adayları "Apple" yazmayan adlarda da aranır', () => {
  assert.deepEqual(m.applePatterns(m.fingerprint({ title: 'Apple iPhone 17 Pro Max 1 TB', brand: 'Apple' })), ['%iphone%', '%17%', '%1%tb%']);
  assert.equal(m.applePatterns(m.fingerprint({ title: 'iPhone 17 Pro Kılıf', brand: 'Apple' })), null);
  assert.equal(m.applePatterns(m.fingerprint({ title: 'Samsung Galaxy S24 256GB', brand: 'Samsung' })), null);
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

test('bilgisayar: işlemci, RAM ya da disk farklıysa barkod tutsa da farklı ürün', () => {
  const c = m.specConflict;
  assert.equal(c('Legion 5 15IAX10 Ultra 9 275HX 32GB 1TB SSD RTX 5070 8GB', 'Legion 5 15IAX10 Intel Core Ultra 7 255HX DDR5 96GB 1TB SSD RTX5070 8GB'), 'cpu');
  assert.equal(c('Dell Pro 15 Core3-100U 16GB DDR5 RAM 512GB M.2 SSD', 'Dell Pro 15 Core3-100U 8GB RAM 512GB M.2 SSD'), 'ram');
  assert.equal(c('Monster Tulpar T7 Ultra 9 185H 16 GB RAM 500 GB SSD 8 GB RTX 5060', 'Monster Tulpar T7 Ultra 9 185H 16 GB RAM 1 TB SSD 8 GB RTX 5060'), 'disk');
  assert.equal(c('Asus TUF F16 Core 5 210H 16GB DDR5 512GB SSD RTX 4050 6GB', 'Asus TUF F16 Core 5 210H 16GB 1TB SSD RTX 4050 6GB'), 'disk');
  // Aynı donanım, farklı yazım
  assert.equal(c('Excalibur G915 i7-13620H 32GB 1TB 8GB RTX5060', 'Casper Excalibur G915 Intel Core i7 13620H 32 GB RAM 1 TB SSD RTX5060'), null);
  assert.equal(c('Nirvana X600 Ryzen 5 7430U 16GB 500GB SSD', 'Nirvana X600 Ryzen 5 7430U 16GB 512GB SSD'), null);
  // Ekran kartı belleği RAM sanılmaz; hangisi olduğu belirsizse karar verilmez
  assert.equal(c('MSI Katana i7 14650HX 16GB 1TB SSD RTX5060 8GB', 'MSI Katana i7 14650HX 8GB RTX5060 1TB SSD'), null);
  // Bilgisayar olmayan ürünlerde RAM/disk denetimi yok
  assert.equal(c('Samsung Galaxy S24 8GB 256GB', 'Samsung Galaxy S24 12GB 256GB'), null);
  assert.deepEqual([...m.extractSpecs('JBL Tune 100h pil ömrü').cpu], []);
});

test('donanım yalnızca linkte yazıyorsa oradan okunur (Casper)', () => {
  const url = 'https://www.casper.com.tr/excalibur-g915-1362-ge70x-c-i7-13620h-500gb-m2-8gb-rtx-5070-freedos-oyun-bilgisayari-p-204-10120134';
  const casper = m.fingerprint({ title: 'Excalibur G915 Gaming Laptop', brand: 'Casper', url });
  assert.deepEqual([...casper.specs.gpu], ['5070']);
  assert.deepEqual([...casper.specs.disk], ['512gb']);
  const card = m.fingerprint({ title: 'Casper Excalibur G915 i7 13620H 32GB 1TB SSD RTX5060 Gaming Laptop', brand: 'Casper' });
  assert.equal(m.compareFingerprints(casper, card).reason, 'spec_gpu');
  // Başlıkta yazan özellik linkteki adla ezilmez
  assert.deepEqual([...m.fingerprint({ title: 'Parfüm 100 ml', url: 'https://x.com/parfum-50-ml-p-1' }).specs.ml], ['100']);
  assert.equal(m.urlName('bozuk link'), '');
});

test('Wi-Fi ve hücresel tablet ayrı, "Wi-Fi"/"Wifi" yazımı aynı; kurumsal sürüm (EE) ayrı', () => {
  const { fingerprint: f, compareFingerprints: c } = require('./product-matching');
  const m = (a, b) => c(f({ title: a }), f({ title: b })).match;
  assert.equal(m('Samsung Galaxy Tab S11 (Wi-Fi) 128 GB', 'Samsung Galaxy Tab S11 Wifi 12GB Ram 128GB Hafıza Tablet'), true);
  assert.equal(m('Samsung Galaxy Tab S11 (Wi-Fi) 128 GB', 'Samsung Galaxy Tab S11 5G 128 GB'), false);
  assert.equal(m('Samsung Galaxy Tab A11 (Wi-Fi) 128 GB', 'Samsung Galaxy Tab A11 LTE 128GB'), false);
  assert.equal(m('Apple iPad Air 11 M3 Wi-Fi 128 GB', 'Apple iPad Air 11 M3 Wi-Fi + Cellular 128 GB'), false);
  assert.equal(m('Samsung Galaxy A37 5G 128 GB', 'Samsung Galaxy A37 EE 5G 8GB 128GB'), false);
  assert.equal(m('Samsung Galaxy A37 5G 128 GB', 'Samsung Galaxy A37 5G 6GB Ram 128GB'), true);
});

test('aday listesi dolunca model ve kapasiteyle yeniden aranır (binlerce kılıf arasında telefon)', async () => {
  const { findMatchingProduct, narrowPatterns, fingerprint } = require('./product-matching');
  assert.deepEqual(narrowPatterns(fingerprint({ title: 'Samsung Galaxy A37 5G 8GB RAM 256 GB' })), ['%a37%', '%256%gb%']);
  assert.deepEqual(narrowPatterns(fingerprint({ title: 'Samsung Galaxy Tab S11 Ultra 12GB 1 TB' })), ['%s11%', '%1%tb%']);
  const phone = { id: 'tel', title: 'Samsung Galaxy A37 5G 6GB Ram 128GB', canonical_id: null };
  const cases = Array.from({ length: 60 }, (_, i) => ({ id: 'k' + i, title: `Samsung Galaxy A0${i} Kılıf`, canonical_id: null }));
  let calls = 0;
  const supabase = { from: () => {
    const pats = [];
    const q = { select: () => q, ilike: (_, p) => { pats.push(p); return q; },
      limit: async () => { calls++; return { data: pats.includes('%a37%') ? [phone] : cases, error: null }; } };
    return q;
  } };
  const m = await findMatchingProduct(supabase, { title: 'Samsung Galaxy A37 5G 128 GB' }, []);
  assert.equal(m && m.product.id, 'tel');
  assert.equal(calls, 2);
});

test('normalizeBrand: kesme işaretli marka ile bitişik yazımı aynı', () => {
  const { normalizeBrand } = require('./product-matching.js');
  assert.equal(normalizeBrand("De'Longhi"), normalizeBrand('DELONGHI'));
  assert.equal(normalizeBrand('L’Oréal Paris'), 'loreal paris');
});

test('paket adedi farklıysa aynı barkod bile eşleşme sayılmaz', () => {
  const { fingerprint, compareFingerprints, specConflict } = require('./product-matching');
  const bc = '8691900174049';
  const a = fingerprint({ title: 'Kotex Ultra Uzun 7 Adet', brand: 'Kotex', barcode: bc });
  const b = fingerprint({ title: 'Kotex Ultra Uzun Hijyenik Ped Uzun 18’li Süper Ekonomik', brand: 'Kotex', barcode: bc });
  assert.equal(compareFingerprints(a, b).reason, 'spec_pack');
  assert.equal(specConflict("Orkid Uzun 28'li", 'Orkid Günlük Ped Uzun 28 Adet'), null);
  assert.equal(specConflict('Paşabahçe Bardak', "Paşabahçe Bardak 6'lı"), null); // tek tarafta yazıyorsa çelişki yok
  assert.equal(specConflict('Kalem 1 Adet', "Kalem 12'li"), null);
});

test('giyimde beden barkodu: başlığı aynı ürün, barkod farklı olsa da aynı ürün; elektronikte ve başka renkte değil', () => {
  const { compareFingerprints, fingerprint } = require('./product-matching');
  const c = (ta, tb) => compareFingerprints(fingerprint({ title: ta, barcode: '885259549568' }), fingerprint({ title: tb, barcode: '885259547151' })).match;
  const t = 'Nike Dry Park Erkek Beyaz Futbol Tişört BV6883-100';
  assert.equal(c(t, t), true);
  assert.equal(c(t, 'Nike Dry Park Erkek Siyah Futbol Tişört BV6883-010'), false);
  assert.equal(c('Skechers Escape Plan Erkek Ayakkabı 51591 BBK', 'Skechers Escape Plan Erkek Ayakkabı 51591 NVOR'), false);
  assert.equal(c('Samsung Galaxy S24 SM-S921B 256GB', 'Samsung Galaxy S24 SM-S921B 256GB'), false);
  assert.equal(c('Columbia Tamiami II Kadın Gömlek', 'Columbia Tamiami II Kadın Gömlek'), false); // kod yok: renk bilinmiyor
});

test('bütün beden barkodlarıyla aranır; stil kodunun renk eki çelişen kart alınmaz', async () => {
  const { findMatchingProduct } = require('./product-matching');
  const ara = (rows) => {
    const q = { select: () => q, ilike: () => q, eq: () => q, in: (_, l) => { q.l = l; return q; }, limit: async () => ({ data: q.l ? rows.filter((r) => q.l.includes(r.barcode)) : [], error: null }), maybeSingle: async () => ({ data: null }) };
    return { from: () => { q.l = null; return q; } };
  };
  const item = { title: 'Under Armour Assert 11 Erkek Siyah Koşu Ayakkabısı 6006723-001', barcode: '885259549568', barcodes: ['885259549568', '885259547151'] };
  const kart = (title) => [{ id: '1', title, barcode: '885259547151', canonical_id: null, brand_id: null }];
  assert.equal((await findMatchingProduct(ara(kart('Under Armour Assert 11 Ayakkabı')), item, []))?.method, 'barcode');
  assert.equal(await findMatchingProduct(ara(kart('Under Armour 6006723-005 Ua Assert 11 Ayakkabı')), item, []), null);
});

// 30 Aralık 2026: Sportive'in 64 yeni ürünü, aynı stil kodu sitede varken ayrı kart açtı (barkodlar beden barkodu, başlıklar farklı yazılmış).
test('giyimde renk dahil tam stil kodu aynıysa farklı beden barkodu ve farklı başlık eşleşmeyi bozmaz', () => {
  const { compareFingerprints, fingerprint } = require('./product-matching');
  const cmp = (t1, t2, brand, b1 = '4067892294289', b2 = '4067892294296') => compareFingerprints(
    fingerprint({ title: t1, brand, barcode: b1 }), fingerprint({ title: t2, brand, barcode: b2 })).match;
  assert.equal(cmp('adidas D4T Essentials Erkek Siyah Antrenman T-Shirt KE9932', 'adidas D4T Essentials Erkek Siyah Yuvarlak Yaka Tişört KE9932', 'Adidas'), true);
  assert.equal(cmp('adidas Duramo SL2 Kadın Beyaz Koşu Ayakkabısı IH8223', 'adidas Duramo Sl 2 Kadın Beyaz Koşu Ayakkabısı IH8223', 'Adidas', null, null), true);
  assert.equal(cmp('Nike V5 Rnr Erkek Siyah Sneaker Ayakkabı HJ5228-004', 'Nike V5 Rnr Erkek Spor Ayakkabı HJ5228-004', 'Nike'), true);
  // renk eki farklı, renk eki yok, kod farklı ya da giyim değil: barkod farkı geçerli kalır
  assert.equal(cmp('Nike V5 Rnr Erkek Siyah Sneaker HJ5228-004', 'Nike V5 Rnr Erkek Beyaz Sneaker HJ5228-101', 'Nike'), false);
  assert.equal(cmp('Nike V5 Rnr Erkek Siyah Sneaker HJ5228', 'Nike V5 Rnr Erkek Spor Ayakkabı HJ5228', 'Nike'), false);
  assert.equal(cmp('adidas Duramo Kadın Beyaz Koşu Ayakkabısı IH8223', 'adidas Duramo Kadın Beyaz Koşu Ayakkabısı IH8222', 'Adidas'), false);
  assert.equal(cmp('Nike VakıfBank Erkek Gri Voleybol Sweatshirt CW6894-071', 'Nike Park Erkek Gri Kapüşonlu Hoodie CW6894-071', 'Nike'), false);
  assert.equal(cmp('Philips Airfryer XL HD9270', 'Philips Airfryer HD9270', 'Philips'), false);
});

// 31 Aralık 2026, Narecza: SPF50 krem, barkodsuz kopya kart üzerinden başka barkodlu ana karta; serum da seri adıyla başka seruma bağlandı.
test('barkodsuz kopya karta uyan ürün, barkodu farklı ana karta bağlanmaz; seri adı model kodu sayılmaz', async () => {
  const { findMatchingProduct, compareFingerprints, fingerprint } = require('./product-matching');
  const kopya = { id: 'k', title: 'Nivea Luminous630 Leke Karşıtı SPF50 Yüz Güneş Kremi 40 ml', barcode: null, canonical_id: 'a', brand_id: null };
  const ana = (barcode) => ({ id: 'a', title: 'Nivea Skin Glow Günlük UV Fluid Krem Spf50 40 ML', barcode, canonical_id: null, brand_id: null });
  const db = (root) => ({ from: () => {
    const q = { select: () => q, ilike: () => q, eq: () => q, in: () => { q.bc = true; return q; }, limit: async () => ({ data: q.bc ? [] : [kopya], error: null }), maybeSingle: async () => ({ data: root }), single: async () => ({ data: root }) };
    return q;
  } });
  const item = { title: 'Nivea Luminous630 Leke Karşıtı SPF50 Güneş Kremi 40 ml', barcode: '4005900998088' };
  assert.equal(await findMatchingProduct(db(ana('4006000263168')), item, []), null);
  assert.equal((await findMatchingProduct(db(ana(null)), item, []))?.product.id, 'a');
  const f = (title) => fingerprint({ title, brand: 'Nivea' });
  assert.equal(compareFingerprints(f('Nivea Luminous630 Leke Yaşlanma Karşıtı Serum Hyaluronik Asit ve Kolajen Tetikleyici 30 ml'), f('Nivea Luminous630 Thiamidol Etkili Leke Karşıtı Serum 30 ml')).match, false);
});
