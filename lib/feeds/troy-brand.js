'use strict';
// Gürgençler (gurgencler.com.tr) de çoğu aksesuara aynı şeyi yapıyor (Keephone kılıf → "Apple").
// Troy (troyestore.com) ürün sayfalarının hepsinde marka "Apple" yazıyor: JBL, Marshall, Thule dahil (13 Aralık 2026).
// Marka bu yüzden ürün adından okunur. Adın başı tanınmazsa marka boş kalır: yanlış markadan iyidir.

// Adın başındaki yazım (küçük harf) → marka
const OTHER_BRANDS = {
  'jbl': 'JBL', 'marshall': 'Marshall', 'bose': 'Bose', 'harman kardon': 'Harman Kardon', 'beats': 'Beats', 'thule': 'Thule',
  'case logic': 'Case Logic', 'kingston': 'Kingston', 'microsoft': 'Microsoft', 'segway': 'Segway', 'aqara': 'Aqara', 'meross': 'Meross',
  'buff': 'Buff', 'piili': 'Piili', 'elago': 'Elago', 'njoyny': 'Njoyny', 'spera': 'Spera', 'knit': 'Knit', 'momax': 'Momax', 'laut': 'Laut',
  'daphnela': 'Daphnela', 'i·pro': 'I·PRO', 'newface': 'Newface', 'hama': 'Hama', 'uniq': 'UNIQ', 'hoco': 'Hoco', 'skross': 'SKROSS',
  'earldom': 'Earldom', 'energea': 'Energea', 'esr': 'ESR', 'keephone': 'Keephone', 'movenchy': 'Movenchy', 'stobom': 'Stobom', 'troy club': 'Troy',
};

// Apple'ın kendi ürünleri Troy'da markasız yazılıyor: "iPhone 17…", "42 mm … Spor Loop", "13 inç iPad Air için…", "20 W USB-C Güç Adaptörü"
const APPLE_START = /^(?:apple|iphone|ipad|ipod|airpods|earpods|airtag|homepod|imac|mac|macbook|magic|magsafe|siri|studio display|pro display|proled xdr ekranlı macbook|lightning|thunderbolt|usb-c|ikili paket usb|maksimum 60 w|world travel adapter|parlatma bezi|güç adaptörü|bilek askısı|çapraz askı|(?:i )?(?:38|40|41|42|44|45|46|49) ?mm|[\d.,]+ ?(?:inç|"|″|”) (?:ipad|macbook|imac)|\d+ w (?:çift )?(?:usb-c|güç))(?![\p{L}\d])/u;

/** Troy ya da Gürgençler linki değilse gelen marka aynen döner. */
function troyBrand(brand, title, url) {
  try {
    if (!/(^|\.)(troyestore\.com|gurgencler\.com\.tr)$/i.test(new URL(String(url)).hostname)) return brand;
  } catch { return brand; }
  if (brand && String(brand).trim().toLowerCase() !== 'apple') return brand; // Troy düzeltirse onun yazdığı geçerli
  const t = String(title || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/\s+/g, ' ').trim().replace(/^(?:teşhir|outlet) - /, '');
  const key = Object.keys(OTHER_BRANDS).find((k) => t === k || t.startsWith(k + ' '));
  if (key) return OTHER_BRANDS[key];
  if (/^magsafe .*(?:^| )beats /.test(t)) return 'Beats';
  return APPLE_START_FOLDED.test(t) ? 'Apple' : null;
}

// "ı" ve "i" bir sayılır: toLocaleLowerCase('tr') "IPHONE" ve "INÇ" yazımlarını "ı" ile verir.
const APPLE_START_FOLDED = new RegExp(APPLE_START.source.replace(/ı/g, 'i'), 'u');

module.exports = { troyBrand };
