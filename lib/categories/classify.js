// Ürün başlığından kategori tahmini. Kurallar sırayla denenir; ilk eşleşen kazanır.
// Sıra önemlidir: "Gamer Bilgisayar Kulaklığı" kulaklıktır (bilgisayar değil), "Laptop Standı" donanımdır (laptop değil),
// "Nabız monitörlü akıllı saat" saattir (monitör değil), "All-in-One tıraş seti" kişisel bakımdır (bilgisayar değil).
// Eşleşme yoksa null döner: emin olunmayan ürüne kategori uydurulmaz.
const { foldTr } = require('../matching/product-matching');

// Dizüstü/masaüstü: işlemci + bellek/depolama birlikte geçiyorsa
const CPU = /\b(ryzen|core ?(i[3579]|ultra|[3579])|i[3579] \d{4,5}|celeron|pentium|snapdragon x|apple m[1-5]|intel core|ultra [579] \d{3})/;
const MEMORY = /\b\d{1,3} ?gb\b|\b\d ?tb\b|\bssd\b/;
const SKIP = 'skip';

// "Tablet" hap, balık yemi ve çikolata adında da geçer: cihaz sayılması için hafıza, bağlantı ya da bilinen seri adı gerekir.
const DEVICE_MEMORY = /\d ?(gb|tb)\b/;
const PILLS = /(\b\d+ ?(efervesan |cignenebilir |dil ?alti )?tablet\b|\befervesan\b|takviye edici|\bvitamin|tablet (balik yemi|tatil yemi|cikolata))/;
const TABLET_SERIES = /(\bipad\b|galaxy tab|matepad|redmi pad|xiaomi pad|lenovo tab|idea tab|yoga tab|casper pad|casper via s50|black shark (gaming )?pad)/;
const TABLET_ACCESSORY = /(kilif|folio|smart cover|kalem|pencil|stylus|sarj|powerbank|ekran koruyucu|cantasi|tutucu|keyboard|klavye|combo touch)/;
const isPill = (t) => PILLS.test(t) && !DEVICE_MEMORY.test(t) && !TABLET_SERIES.test(t) && !/\b(inc|android|wi ?fi)\b/.test(t);
const isTabletAccessory = (t) => /\b(tablet|ipad)\b/.test(t) && TABLET_ACCESSORY.test(t) && !DEVICE_MEMORY.test(t);
const isTablet = (t) => TABLET_SERIES.test(t)
  || (/\btablet\b/.test(t) && (DEVICE_MEMORY.test(t) || /\b(android|wi ?fi|tablet pc)\b/.test(t)));

const RULES = [
  [SKIP, /(sticker|stiker|yapiskan|cikartma|temizleme seti|temizleme kiti)/],
  [SKIP, isPill],
  ['oyun-konsollari', /(oyun konsolu|el konsolu|rog ally|steam deck|legion go)/],
  ['bilgisayar-laptop', (t) => CPU.test(t) && MEMORY.test(t)],
  ['akilli-saat-bileklik', /(akilli saat|smart ?watch|akilli bileklik|apple watch|galaxy watch|redmi watch|\bwatch (gt|fit|se|ultra|series|\d)|mi band|smart band|galaxy fit)/],
  ['kulaklik', /(kulaklik|kulakligi|kulakliklar|airpods|earpods|earbuds|headset|freebuds|freeclip|\bbuds\d?\b|\btws\b|\banc\b|kulak (ici|ustu)|kulakici|kulakustu|boyun bantli)/],
  ['oyun-konsollari', /(playstation|\bps[45]\b|xbox|nintendo|gamepad|joystick|oyun kolu|oyun konsolu|dualsense)/],
  ['kisisel-bakim', /(tiras makinesi|trimmer|erkek bakim|tiras seti|epilator|sac kurutma|sac duzlestirici|sac masasi|dis fircasi|agiz dusu|banyo tartisi|baskul|sac sekillendirici|hava sekillendiricili tarak)/],
  ['supurge-temizlik', /(supurge|robot temizlik|hali yikama|koltuk yikama|toz torbasi|toz haznesi|buharli temizleyici|cam silme robotu|\bdyson v\d|islak.?kuru zemin temizleyici|leke cikarma makinesi|\d+ ?w emis gucu)/],
  ['bilgisayar-donanimi', /(\bkablo\b|kablosu\b|ethernet|\bhdmi\b)/],
  ['cep-telefonu-aksesuar', /(telefon tutucu|tablet tutucu|telefon ve tablet|arac ici tutucu)/],
  ['mobilya-dekorasyon', /\b(bahce|koltuk|orta|yan|zigon) sehpasi/],
  ['bilgisayar-donanimi', /(\bstandi?\b(?! ?mikser)|sehpasi|\bisigi\b|mouse ?pad|mousepad|laptop (sehpa|stand|canta|kilif)|notebook (stand|sogutucu|canta|kilif)|(laptop|notebook|tablet) standi|sogutucu(?! canta)|usb hub|harici disk|flash bellek)/],
  // Parçalar: ekran kartı, anakart her zaman; RAM ve disk yalnız başlıkta cihaz geçmiyorsa ("… 12GB RAM 512GB SSD Tablet" tablettir)
  ['bilgisayar-donanimi', /(ekran karti|anakart|guc kaynagi|bilgisayar kasasi|masaustu bellek|notebook ram|laptop ram|mikrofon)/],
  ['bilgisayar-donanimi', (t) => /(\bram\b|\bssd\b|\bnvme\b|hard ?disk|\bhdd\b)/.test(t)
    && !/\b(laptop|notebook|dizustu|macbook|bilgisayar|all in one|tablet|ipad|tab|pad|telefon|iphone|galaxy|redmi|poco|xiaomi|konsol)\b/.test(t)],
  ['beyaz-esya', /(bulasik makinesi|camasir makinesi|camasir kurutma|buzdolabi|davlumbaz|ankastre|derin dondurucu)/],
  ['isitma-sogutma', /(klima|\bbtu\b|elektrikli isitici|fanli isitici|radyator|vantilator|nem alma|hava temizleyici|buharli fan|serinletici fan)/],
  ['supurge-temizlik', /(uyumlu .*(filtre seti|yenileme seti|baslig|paspas)|hepa|emici baslik|yan firca|ana firca|mop bezi|kumanda sapi|marathon ultimate|powerpro|robot vacuum|vacuum cleaner)/],
  ['bilgisayar-laptop', /\b(laptop|notebook|dizustu|tasinabilir bilgisayar|macbook|masaustu bilgisayar|oyun bilgisayari)\b/],
  ['cep-telefonu-aksesuar', isTabletAccessory],
  ['tablet', isTablet],
  ['cep-telefonu-aksesuar', /(iphone|galaxy [asmz]\d|redmi note|redmi \d|\bpoco\b|cep telefonu|akilli telefon|telefon kilifi|ekran koruyucu|powerbank)/],
  ['bilgisayar-donanimi', /(\bmouse\b|klavye|keyboard|monitor|webcam)/],
  ['utu-giysi-bakimi', /(\butu\b|buhar kazanli|buharli utu|utu masasi|buhar jeneratoru|kiyafet buharlayici|tiftik)/],
  ['mutfak-aletleri', /(airfryer|air fryer|fritoz|blender|kahve makinesi|espresso|tost makinesi|kettle|su isitici|mikser|dograyici|mutfak robotu|cay makinesi|ekmek kizartma|waffle.*makine|mini firin|multicooker|az yagli pisirici|meyve sikacagi|dondurma makinesi|cam hazneli pisirme)/],
  // "Tv battaniye" ve "Tv ünitesi" televizyon değildir (22 Aralık 2026: TV kategorisinin önemli kısmı battaniyeydi)
  ['ev-tekstili', /battaniye/],
  ['mobilya-dekorasyon', /\b(tv|televizyon) (unite|sehpa|konsol|dolab|koltu)/],
  ['tv-ses-goruntu-sistemleri', /(televizyon|\btv\b|hoparlor|soundbar|projeksiyon|projektor|bluetooth speaker|ses sistemi|uydu alicisi)/],
  ['mutfak-gerecleri-zuccaciye', /(tencere|\btava\b|catal|bicak seti|saklama kabi|termos|surahi|cay bardagi|yemek takimi|kahvalti takimi)/],
  ['muzik-enstruman', /(ukulele|gitar|\borg\b|piyano|keman|bateri)/],
  ['mobilya-dekorasyon', /(masa sandalye|sandalye takimi|kitaplik|gardirop)/],
  ['oto-aksesuar-lastik', /(arac ici kamera|arac kamerasi|carplay|arac multimedya)/],
  ['outdoor-kamp', /(\bolta\b|jigging|misina|uyku tulumu|kamp cadiri)/],
  ['ofis-mobilyasi-ekipmanlari', /(yazar kasa|pos cihazi)/],
  ['cep-telefonu-aksesuar', /(yedek batarya)/],
  ['fotograf-kamera', /(fotograf makinesi|aksiyon kamera|gimbal|kamera lensi|instax)/],
];

/** Başlıktan kategori slug'ı; emin değilse null. */
function classifyCategory(title) {
  const t = foldTr(title).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ')
    // Mickey Mouse fare, "Un Poco" telefon değildir (22 Aralık 2026: 100'den fazla kupa ve ayakkabı bilgisayar donanımındaydı)
    .replace(/\b(mickey|minnie) mouse\b/g, '$1').replace(/\bun poco\b/g, ' ');
  for (const [slug, rule] of RULES) {
    const hit = typeof rule === 'function' ? rule(t) : rule.test(t);
    if (hit) return slug === SKIP ? null : slug;
  }
  return null;
}

// Vitamin ve sporcu gıdası mağazaları (varsayılan kategorisi "Sağlık Ürünleri") giyim, spor ekipmanı ve evcil hayvan ürünü de satar.
// 23 Aralık 2026: Puma çanta ve bereler, MuscleCloth taytlar, kedi macunları sağlık ürünü görünüyordu.
// Birden çok ürünü birleştiren paketlerde ("Kreatin + Shaker") ve kapsül/toz/bar gibi gıdalarda kategori değişmez.
const EDIBLE = /\b(\d+ ?(kapsul|kapsulu|tablet|sase|ampul|gr|g|kg|pastil)|kapsul|tableti?|sase|efervesan|whey|kreatin|creatine|bcaa|kombinasyonu|paketi)\b/;
const HEALTH_STORE_RULES = [
  ['kedi-urunleri', /\b(kedi|kediler|kitten)\b/, /\b(kopek|kopekler|dogs?)\b/],
  ['kopek-urunleri', /\b(kopek|kopekler|puppy)\b/, /\b(kedi|kediler|cats?)\b/],
  ['diger-evcil-hayvan-urunleri', /\b(cats?|dogs?|kedi|kediler|kopek|kopekler|petactive|vet s plus|biofeline|zoovital|solomon)\b/, /\bpuma\b/],
  ['mobilya-dekorasyon', /\bbalmumu .*\bmum\b/],
  ['mutfak-gerecleri-zuccaciye', /\b(yemek kabi|termos)\b/],
  ['ayakkabi-canta', /\b(cantasi|canta|ayakkabi|ayakkabisi|sneaker|terlik)\b/, /saklama/],
  ['spor-giyim-ekipman', /\b(t ?shirt|tisort|sort|sortu|tayt|tayti|sapka|sapkasi|bere|corap|corabi|esofman|sweatshirt|hoodie|kapusonlu|atlet|atleti|bra|sutyen|sutyeni|ceket|yelek|mont|pantolon|jogger|polo|bandana|tank top|stringer|crop|kompresyon|bileklik|sac bandi|sac bantlari|havlu|havlusu|etek)\b/],
  ['fitness', /\b(band|bandi|bantlari|lastigi|kemeri|belt|straps?|eldiven|eldiveni|dizlik|dizligi|dirseklik|bilek sargisi|bilekligi|wraps?|mat|mati|dambil|kettlebell|atlama ipi|roller|foam|hook|grips?|barfiks|barfiksi|ankle cuff|wrist support|terleme korsesi|spor baslangic seti|water tank|agirlik|shaker|shakeri|matara|matarasi|suluk|sulugu)\b/],
];

/** Varsayılanı "Sağlık Ürünleri" olan mağazanın ürünü aslında giyim, ekipman ya da evcil hayvan ürünüyse doğru slug; değilse null. */
function healthStoreCategory(title) {
  const t = foldTr(title).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ');
  const edible = EDIBLE.test(t);
  for (const [slug, rule, not] of HEALTH_STORE_RULES) {
    if (edible && !/evcil|kedi|kopek/.test(slug)) continue;
    if (rule.test(t) && !(not && not.test(t))) return slug;
  }
  return null;
}

module.exports = { classifyCategory, healthStoreCategory };
