const test = require('node:test');
const assert = require('node:assert');
const { classifyCategory: c } = require('./classify');

const cases = [
  ['KINGSTON Beast RGB KF432C16BB2A/32TR 32GB DDR4 3200MHz CL16 Masaüstü Bellek Ram', 'bilgisayar-donanimi'],
  ['Samsung 990 Pro 2TB NVMe SSD', 'bilgisayar-donanimi'],
  ['MSI Ventus 2X OC GDDR6 128bit GeForce RTX 5050 8 GB Ekran Kartı', 'bilgisayar-donanimi'],
  ['HP 15 8GB 512GB SSD Laptop', 'bilgisayar-laptop'],
  ['POPULER Philips FC9923 Marathon Ultimate Uyumlu Kumanda Sapı ve Hepa Filtre Seti', 'supurge-temizlik'],
  ['POPULER Rowenta RO6954 RO6993 Uyumlu Filtre Seti', 'supurge-temizlik'],
  ['POPULER Bosch Siemens 611475 Bulaşık Makinesi Uyumlu Alt Sepet Tekeri', 'beyaz-esya'],
  ['LG Deluxe 24K BTU - S3-M24K21ZA', 'isitma-sogutma'],
  ['Philips Su Isıtıcı Kettle 1.7 L', 'mutfak-aletleri'],
  ['KORKMAZ Boena 26x7.5 cm A3955 Kısa Tencere Siyah', 'mutfak-gerecleri-zuccaciye'],
  ['CASIO CT-X700 61 Tuşlu Org', 'muzik-enstruman'],
  ['Bluetooth Mikrofonlu Işıklı RGB Gamer Bilgisayar Kulaklığı Gaming Kulaklık', 'kulaklik'],
  ['LOQ 15IRX10 Intel Core i7-13700HX 24GB 1TB RTX5050 15.6 Win11 AI-Powered Gaming Laptop', 'bilgisayar-laptop'],
  ['Acer Nitro 16S NH.U07EY.001 Ryzen Aı 9 365 16GB 1tb SSD RTX5070Tİ-12GB 180Hz', 'bilgisayar-laptop'],
  ['Apple MacBook Pro M5 Pro 24GB 2TB SSD macOS 14" Taşınabilir Bilgisayar', 'bilgisayar-laptop'],
  ['Anker Soundcore R50i NC Kulak İçi Bluetooth Kulaklık, Aktif Gürültü Engelleme', 'kulaklik'],
  ['Huawei Freebuds 6i - Siyah', 'kulaklik'],
  ['Apple 3,5 mm Kulaklık Jaklı EarPods', 'kulaklik'],
  ['Razer Kraken V3 X USB - Kablolu USB Oyun Kulaklığı', 'kulaklik'],
  ['Vothoon Macbook Notebook/laptop Tablet Standı Katlanabilir Metal', 'bilgisayar-donanimi'],
  ['Çift Renk Deri Mousepad Laptop Bilgisayar Için 80x40 Cm', 'bilgisayar-donanimi'],
  ['Yükseklik Ayarlı Laptop Sehpası ve Çalışma Masası', 'bilgisayar-donanimi'],
  ['Dreame X40 Ultra Robot Süpürge Beyaz, 12.000PA Emiş Gücü', 'supurge-temizlik'],
  ['Fantom Provac P5000 Orijinal Toz Haznesi Aksesuarı', 'supurge-temizlik'],
  ['Philips TAK4200CT/00 Kablosuz Kulak Üstü Çocuk Kulaklığı', 'kulaklik'],
  ['Apple iPhone 15 Pro Max 256 GB Siyah', 'cep-telefonu-aksesuar'],
  ['Samsung Galaxy Watch 7 44mm', 'akilli-saat-bileklik'],
  ['Apple iPad Air 11 M2 128GB', 'tablet'],
  ['Sony PlayStation 5 Slim Digital', 'oyun-konsollari'],
  ['Philips Airfryer XXL HD9650', 'mutfak-aletleri'],
  ['Civil Baby Arı Baskı Empirme 0-1 Ay Zıbın Takımları - Ekru', null],
  ['My LG – Ürünlerinizi, hizmetlerinizi ve üyeliğinizi yönetin', null],
  ['Philips All-in-One Trimmer 5000 Series MG5922/15, 10 u 1 Arada Erkek Bakım', 'kisisel-bakim'],
  ['Telefon fonksiyonlu akıllı saat, 1,32 inç, Nabız Monitörü', 'akilli-saat-bileklik'],
  ['Art Sanat Temalı Laptop Notebook Tablet Telefon Valiz Sticker Seti', null],
  ['Asus Vivobook 15, Core 7-150U, 24GB RAM, 512GB SSD, 15.6" Windows 11 + Mouse', 'bilgisayar-laptop'],
  ['Yeni 2025 MatePad 11.5" PaperMatte 8GB 256GB Tablet + Klavye', 'tablet'],
  ['Dreame L40 Ultra AE Robot Süpürge, 19.000 Pa, Akıllı Telefon Uygulaması', 'supurge-temizlik'],
  ['Dyson V15s, V15, V12, V11, V10 Şarj Aleti', 'supurge-temizlik'],
  ['Yüksek Kalite Metal 360 Dönebilen Telefon Ve Tablet Tutucu', 'cep-telefonu-aksesuar'],
  ['PS4 Kablosuz Oyun Kolu Titreşimli Joystick Tablet Telefon PC Uyumlu', 'oyun-konsollari'],
  ['Ninja Combi All-in-One Multicooker, Fırın ve Az Yağlı Pişirici', 'mutfak-aletleri'],
  ['ASUS ROG Xbox Ally X taşınabilir oyun konsolu', 'oyun-konsollari'],
  ['Samsung Galaxy Tab S11 Ultra Yapay Zeka (AI) Tablet, WiFi, 12GB RAM', 'tablet'],
  ['LG 19" Standard Geniş Monitör - W1954S-PF', 'bilgisayar-donanimi'],
  ['Philips Kablosuz Dikey Süpürge', 'supurge-temizlik'],
  ['1.5 Metre HDMI Kablo 4K', 'bilgisayar-donanimi'],
  // 14 Aralık 2026: "tablet" hap, yem ve çikolata adında da geçiyor; iPad kılıfı da tablet değildir
  ['Solgar Magnesium Citrate 200 Mg 60 Tablet', null],
  ['Nutraxin Hepa Forte 60 Tablet', null],
  ['Supradyn All Day Efervesan 30 Tablet', null],
  ['Tetra Wafer Mix Dip Balıkları ve Kabuklular İçin Tablet Balık Yemi 100 ml', null],
  ['Ritter Sport Tablet Çikolata Bisküvili 100 gr', null],
  ['Berghoff LEO Balance Tablet Standlı Kesme Tahta', null],
  ['13 inç iPad Air (M4) için Smart Folio - Açık Mor', 'cep-telefonu-aksesuar'],
  ['11 inç iPad Pro (M5) için Magic Keyboard - Türkçe Q Klavye - Siyah', 'cep-telefonu-aksesuar'],
  ['Juo 20W GaN USB-C Şarj Aleti iPhone & iPad & Android Uyumlu PD QC4.0', 'cep-telefonu-aksesuar'],
  ['Apple iPad A16 Wi-Fi 128GB - Gümüş', 'tablet'],
  ['Casper Pad M10 8GB Ram128GB Tablet ve Kalem', 'tablet'],
  ['Black Shark Pad 7 Gri 4G 6 GB 128 GB 11\'\' Tablet', 'tablet'],
  ['Teclast P50T 4/128 GB 11\'\' Tablet', 'tablet'],
  ['4 ü 1 Arada Manyetik Laptop Tablet Telefon Standı Tripod', 'bilgisayar-donanimi'],
];

for (const [title, want] of cases) {
  test(`${title.slice(0, 50)} → ${want}`, () => assert.strictEqual(c(title), want));
}

test('stand mikser mutfak, laptop standı donanım', () => {
  assert.equal(c('Admix Mutfak Şefi & Stand Mikser Antrasit'), 'mutfak-aletleri');
  assert.equal(c('Ayarlanabilir Laptop Standı Alüminyum'), 'bilgisayar-donanimi');
});

test('Samsung ve SharkNinja cihazları doğru kategoride', () => {
  const { classifyCategory: c } = require('./classify');
  for (const [title, slug] of [
    ['Samsung Galaxy Buds4', 'kulaklik'],
    ['Samsung Jet 60 Turbo 150W Emiş Gücü', 'supurge-temizlik'],
    ["HydroVac Kablolu 3'ü 1 Arada Islak-Kuru Zemin Temizleyici WD100EU", 'supurge-temizlik'],
    ['Shark BreatheClear with NeverChange Hava Temizleyici HP162EU', 'isitma-sogutma'],
    ['Shark Flexbreeze HydroGo Serinletici Buharlı Fan', 'isitma-sogutma'],
    ['Ninja Cold Press Juicer - Katı Meyve Sıkacağı', 'mutfak-aletleri'],
    ['Ninja Foodi MAX PRO Az Yağlı Pişirici', 'mutfak-aletleri'],
  ]) assert.equal(c(title), slug, title);
});
