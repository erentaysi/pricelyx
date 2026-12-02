// Ürün başlığından kategori tahmini. Kurallar sırayla denenir; ilk eşleşen kazanır.
// Sıra önemlidir: "Gamer Bilgisayar Kulaklığı" kulaklıktır (bilgisayar değil), "Laptop Standı" donanımdır (laptop değil),
// "Nabız monitörlü akıllı saat" saattir (monitör değil), "All-in-One tıraş seti" kişisel bakımdır (bilgisayar değil).
// Eşleşme yoksa null döner: emin olunmayan ürüne kategori uydurulmaz.
const { foldTr } = require('../matching/product-matching');

// Dizüstü/masaüstü: işlemci + bellek/depolama birlikte geçiyorsa
const CPU = /\b(ryzen|core ?(i[3579]|ultra|[3579])|i[3579] \d{4,5}|celeron|pentium|snapdragon x|apple m[1-5]|intel core|ultra [579] \d{3})/;
const MEMORY = /\b\d{1,3} ?gb\b|\b\d ?tb\b|\bssd\b/;
const SKIP = 'skip';

const RULES = [
  [SKIP, /(sticker|stiker|yapiskan|cikartma|temizleme seti|temizleme kiti)/],
  ['oyun-konsollari', /(oyun konsolu|el konsolu|rog ally|steam deck|legion go)/],
  ['bilgisayar-laptop', (t) => CPU.test(t) && MEMORY.test(t)],
  ['akilli-saat-bileklik', /(akilli saat|smart ?watch|akilli bileklik|apple watch|galaxy watch|redmi watch|\bwatch (gt|fit|se|ultra|series|\d)|mi band|smart band|galaxy fit)/],
  ['kulaklik', /(kulaklik|kulakligi|kulakliklar|airpods|earpods|earbuds|headset|freebuds|freeclip|\bbuds\b|\btws\b|\banc\b|kulak (ici|ustu)|kulakici|kulakustu|boyun bantli)/],
  ['oyun-konsollari', /(playstation|\bps[45]\b|xbox|nintendo|gamepad|joystick|oyun kolu|oyun konsolu|dualsense)/],
  ['kisisel-bakim', /(tiras makinesi|trimmer|erkek bakim|tiras seti|epilator|sac kurutma|sac duzlestirici|sac masasi|dis fircasi|agiz dusu|banyo tartisi|baskul|sac sekillendirici)/],
  ['supurge-temizlik', /(supurge|robot temizlik|hali yikama|koltuk yikama|toz torbasi|toz haznesi|buharli temizleyici|cam silme robotu|\bdyson v\d)/],
  ['bilgisayar-donanimi', /(\bkablo\b|kablosu\b|ethernet|\bhdmi\b)/],
  ['cep-telefonu-aksesuar', /(telefon tutucu|tablet tutucu|telefon ve tablet|arac ici tutucu)/],
  ['bilgisayar-donanimi', /(\bstandi?\b(?! ?mikser)|sehpasi|\bisigi\b|mouse ?pad|mousepad|laptop (sehpa|stand|canta|kilif)|notebook (stand|sogutucu|canta|kilif)|(laptop|notebook|tablet) standi|sogutucu|usb hub|harici disk|flash bellek)/],
  ['bilgisayar-laptop', /\b(laptop|notebook|dizustu|tasinabilir bilgisayar|macbook|masaustu bilgisayar|oyun bilgisayari)\b/],
  ['tablet', /(\btablet\b|\bipad\b|galaxy tab|matepad|redmi pad|xiaomi pad|lenovo tab)/],
  ['cep-telefonu-aksesuar', /(iphone|galaxy [asmz]\d|redmi note|redmi \d|\bpoco\b|cep telefonu|akilli telefon|telefon kilifi|ekran koruyucu|powerbank)/],
  ['bilgisayar-donanimi', /(\bmouse\b|klavye|keyboard|monitor|webcam)/],
  ['utu-giysi-bakimi', /(\butu\b|buhar kazanli|buharli utu|utu masasi|buhar jeneratoru|kiyafet buharlayici|tiftik)/],
  ['mutfak-aletleri', /(airfryer|air fryer|fritoz|blender|kahve makinesi|espresso|tost makinesi|kettle|su isitici|mikser|dograyici|mutfak robotu|cay makinesi|ekmek kizartma|waffle|mini firin|multicooker)/],
  ['tv-ses-goruntu-sistemleri', /(televizyon|\btv\b|hoparlor|soundbar|projeksiyon|projektor|bluetooth speaker|ses sistemi|uydu alicisi)/],
  ['fotograf-kamera', /(fotograf makinesi|aksiyon kamera|gimbal|kamera lensi|instax)/],
];

/** Başlıktan kategori slug'ı; emin değilse null. */
function classifyCategory(title) {
  const t = foldTr(title).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ');
  for (const [slug, rule] of RULES) {
    const hit = typeof rule === 'function' ? rule(t) : rule.test(t);
    if (hit) return slug === SKIP ? null : slug;
  }
  return null;
}

module.exports = { classifyCategory };
