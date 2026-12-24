// Çalıştır: npm run test:seo
const test = require('node:test');
const assert = require('node:assert/strict');
const jiti = require('jiti')(__filename);
const { nameWithBrand, productTitle, productDescription, shorten, titleName, priceFaq, validGtin } = jiti('./product-seo.ts');

const LONG = 'Casper Excalibur E650 Intel Core Ultra 5 225F 32GB RAM 2TB + 2TB SSD 6GB RTX 3050 Windows 11 Home Masaüstü Oyun Bilgisayarı E65Z.225F-DN50A-VFE';

test('ad kısaltılmaz; fiyat yalnız sığarsa başlığa girer', () => {
  assert.equal(productTitle('LYKD Banana Pudra'), 'LYKD Banana Pudra Fiyatları');
  assert.equal(productTitle('LYKD Banana Pudra', 349.9), "LYKD Banana Pudra Fiyatları: 350 TL'den");
  assert.deepEqual(productTitle('Philips XC7040/01 Dikey Süpürge', 13599), { absolute: "Philips XC7040/01 Dikey Süpürge Fiyatları: 13.599 TL'den" });
  assert.deepEqual(productTitle(LONG), { absolute: `${LONG} Fiyatları` });
  assert.deepEqual(productTitle(LONG, 137998), { absolute: `${LONG} Fiyatları` });
  assert.deepEqual(productTitle('Benri Köpüren Lavabo Gider Temizleyici 400 ml', 178, 1), { absolute: 'Benri Köpüren Lavabo Gider Temizleyici 400 ml Fiyatı 178 TL' });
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

test('uzun addan yalnız tanıtım atılır; renk, ölçü ve model kodu kalır', () => {
  const cases = {
    'Samsung Galaxy A57 5G Akıllı Telefon, 256GB Hafıza, 8GB RAM, Gri, 6 Nesil Güncelleme': 'Samsung Galaxy A57 5G Akıllı Telefon 256GB 8GB Gri',
    'Philips SpeedPro Max Dik Süpürge, 25.2 V, 65 dkya kadar çalışma, PowerCyclone 8, XC7040/01': 'Philips SpeedPro Max Dik Süpürge XC7040/01',
    'Civil Boys Erkek Çocuk Pike Pantolon | Pike | Okul Kreş ve Günlük Kullanım - Siyah': 'Civil Boys Erkek Çocuk Pike Pantolon - Siyah',
    'Stellary Lip Liner Dudak Kalemi 07 Warm Nude - High Pigmentation & Smooth Application': 'Stellary Lip Liner Dudak Kalemi 07 Warm Nude',
    'Berghoff Gem Titan 1,7 L Su Isıtıcı – 2200 W, Paslanmaz Çelik Gövde | Füme': 'Berghoff Gem Titan 1,7 L Su Isıtıcı – 2200 W | Füme',
  };
  for (const [long, short] of Object.entries(cases)) assert.equal(titleName(long), short);
});

test('ürünün ne olduğu ya da rengi kaybolacaksa ad kısaltılmaz', () => {
  for (const name of [
    'Homend Pottoman 1843H 5 Fincan Kapasiteli, Bol Köpüklü Türk Kahve Makinesi',
    'Apple iPhone 18 Pro Max için MagSafe özellikli Tech Dokuma Kılıf - Klasik Zeytin Yeşili',
    'Bloominbag Bloomcase Apple Iphone 16 Pro Max – Urban Moccasin Hakiki Deri Cüzdanlı Telefon Kılıfı',
    'Genel Markalar 7 In 1 Çok Fonksiyonlu Ekran, Bilgisayar, Laptop, Klavye, Telefon Temizleyici Kit',
    'Arzum AR5162 Revolution | Hava Üflemeli Saç Şekillendirici Tarak Seti, Siyah',
  ]) assert.equal(titleName(name), name);
});

test('fiyat bilgisi: fiyat, mağaza ve fiyatın kendi tarihi yazar', () => {
  const a = { vendor: 'Gratis', price: 349.9, date: '21 Aralık 2026' };
  const b = { vendor: 'Rossmann', price: 320, date: '22 Aralık 2026' };
  assert.deepEqual(priceFaq('LYKD Pudra', [a]), [
    { q: 'LYKD Pudra fiyatı ne kadar?', a: 'LYKD Pudra fiyatı Gratis mağazasında 350 TL (21 Aralık 2026 tarihli fiyat).' },
  ]);
  const two = priceFaq('LYKD Pudra', [a, b]);
  assert.equal(two[0].a, 'LYKD Pudra için takip ettiğimiz 2 mağaza arasında en düşük fiyat Rossmann mağazasında 320 TL (22 Aralık 2026 tarihli fiyat).');
  assert.equal(two[1].a, 'Rossmann: 320 TL (22 Aralık 2026), Gratis: 350 TL (21 Aralık 2026).');
  assert.match(priceFaq('LYKD Pudra', [a, b], { amazonHidden: true })[0].a, /fiyatını bildiğimiz 2 mağaza.*Amazon'da da var/);
  assert.doesNotMatch(priceFaq('LYKD Pudra', [a, b], { soldOut: true })[0].a, /arasında en düşük/);
  assert.match(priceFaq('LYKD Pudra', [])[0].a, /güncellenmiş fiyat bulunmuyor/);
});

test('yalnız geçerli barkod yapısal veriye girer', () => {
  assert.equal(validGtin('8684016018789'), '8684016018789');
  assert.equal(validGtin('8684016018780'), null);
  assert.equal(validGtin('2000000000008'), null);
  assert.equal(validGtin('0000000000000'), null);
  assert.equal(validGtin(null), null);
});
