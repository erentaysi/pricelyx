'use strict';
// Piinti ortak ürün eşleştirme modülü.
//
// Tek kaynak: /api/ingest, /api/cron/sync-xml, scripts/product-matcher.js ve scripts/scrapers/* bunu kullanır.
// CommonJS + saf JS: hem Next.js route'larından (import) hem düz node scriptlerinden (require) yüklenir.
//
// Eşleştirme sırası:
//   1. Barkod / EAN birebir
//   2. Marka + ortak model kodu (çelişen kapasite/varyant yoksa)
//   3. Normalize başlık benzerliği (Jaccard ya da kısa başlığın uzun başlıkta kapsanması)
// Bulunan ürün canonical_id ile bir aileye bağlıysa her zaman ANA (root) ürün döner:
// fiyatlar ana ürüne yazılır, yeni child ürün açılmaz.

// ---------------------------------------------------------------------------
// Saf fonksiyonlar (DB yok, birim testi: lib/matching/product-matching.test.js)
// ---------------------------------------------------------------------------

const TR_MAP = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'c', 'Ğ': 'g', 'İ': 'i', 'Ö': 'o', 'Ş': 's', 'Ü': 'u' };

/** Türkçe karakterleri ASCII'ye katlar, küçültür ve aksanları atar. */
function foldTr(text) {
  return String(text || '')
    .replace(/[çğıöşüÇĞİÖŞÜ]/g, (m) => TR_MAP[m])
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

// Başlıktan atılan mağaza/pazarlama ifadeleri (katlanmış hâlde yazılır, uzunlar önce).
const NOISE_PHRASES = [
  'apple turkiye garantili', 'samsung turkiye garantili', 'turkiye garantili', 'ithalatci garantili',
  'distributor garantili', 'resmi distributor garantili', 'resmi distributor', 'garantili',
  'prime uyelerine ozel', 'gunun firsati', 'super firsat', 'firsat urunu', 'firsat', 'cok satanlar',
  'bedava kargo', 'ucretsiz kargo', 'kargo bedava', 'hizli teslimat', 'ayni gun kargo', 'yarin kapinda',
  'teslimat bilgisi', 'amazon un secimi', 'amazonun secimi', 'en cok satan', 'one cikan', 'kampanyali', 'indirimli',
  'yeni', 'new', 'original', 'orijinal', 'a kalite',
];
// Renk adı benzerlik puanına girmez; ama iki başlıkta da renk yazıyor ve farklıysa ürün farklıdır (bkz. traitConflict).
const COLOR_WORDS = [
  'space gray', 'space grey', 'natural titanium', 'desert titanium', 'blue titanium', 'black titanium', 'white titanium',
  'siyah', 'beyaz', 'mavi', 'kirmizi', 'yesil', 'mor', 'pembe', 'gri', 'altin', 'gumus', 'turuncu', 'sari', 'lacivert', 'krem', 'bej',
  'black', 'white', 'blue', 'red', 'green', 'purple', 'pink', 'gray', 'grey', 'gold', 'silver', 'orange', 'midnight', 'starlight',
];
const STOP_WORDS = new Set(['ve', 'ile', 'icin', 'the', 'for', 'with', 'and', 'of', 'tl']);
// Ürünü değiştiren varyant kelimeleri: birinde olup diğerinde olmaması = farklı ürün (iPhone 15 ≠ iPhone 15 Pro).
const VARIANT_WORDS = new Set(['pro', 'max', 'plus', 'ultra', 'mini', 'lite', 'fe', 'se', 'air', 'note', 'neo', 'slim', 'xl', 'xxl', 'flex', 'go',
  'ee', // Samsung kurumsal sürümü (A37 EE ≠ A37)
  'ii', 'iii', 'vlogger']); // ikinci/üçüncü nesil lens ve gövdeler (Nikon Z 24-70mm ≠ 24-70mm II), vlogger seti
// Aksesuar/yedek parça işaretleri: birinde olup diğerinde olmaması = ana ürün ≠ aksesuar.
const ACCESSORY_WORDS = new Set([
  'aksesuar', 'aksesuari', 'aksesuarlari', 'yedek', 'kilif', 'kilifi', 'uyumlu', 'filtre', 'filtresi', 'baslik', 'basligi',
  'kapak', 'kapagi', 'parca', 'parcasi', 'batarya', 'bataryasi', 'adaptor', 'adaptoru',
  'tamir', 'kit', 'kiti', 'torba', 'torbasi', 'fircasi',
]);
const UNIT_RE = /^\d+(p\d+)?(gb|tb|mb|mah|w|hz|mp|ml|l|kg|g|mm|cm|inc|v|k|x|lu|li|adet|cl|m)$/;

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
const NOISE_RE = new RegExp('\\b(' + NOISE_PHRASES.concat(COLOR_WORDS).map(escapeRe).join('|') + ')\\b', 'g');

/**
 * Başlığı karşılaştırılabilir parmak izine çevirir.
 * "Apple iPhone 16 128 GB Siyah - Apple Türkiye Garantili" → "apple iphone 16 128gb"
 */
function normalizeTitle(title) {
  let t = foldTr(title);
  // RAM/depolama yazımları: "12/256 GB" ve "8GB+256GB" → "12gb 256gb" ("256 GB 12 GB RAM" ile aynı parçalar)
  t = t.replace(/\b(\d{1,2})\s*(?:gb)?\s*[/+]\s*(\d{2,4})\s*(gb|tb)\b/g, '$1gb $2$3');
  t = t.replace(/\b([a-z]{2}\d{4})-(\d{3})\b/g, '$1$2'); // Nike stil-renk kodu: IF1284-010 → if1284010 (tek kod)
  t = t.replace(/\bwi-fi\b/g, 'wifi');
  t = t.replace(/\+/g, ' plus ');
  t = t.replace(/\b([a-z]{1,4})-(?=\d)/g, '$1'); // WH-1000XM5 → wh1000xm5
  t = t.replace(/\bv(\d+)\.(\d+)\.(\d+)\b/g, 'v$1p$2p$3'); // Monster V26.2.2 tek kod kalsın (V26.2 değil)
  t = t.replace(/(\d)[.,](\d)/g, '$1p$2'); // 6,1 inç → 6p1 (ondalığı korur)
  // Birim yazımlarını tekleştir: "128 GB" → "128gb", "1200 Watt" → "1200w", 55" → 55inc
  t = t.replace(/(\d+(?:p\d+)?)\s*(gb|tb|mb|mah|watt|w|hz|mp|ml|lt|l|kg|gr|g|mm|cm|inch|inc|in|"|v)(?![a-z0-9])/g, (_, n, u) => {
    const unit = { watt: 'w', lt: 'l', gr: 'g', inch: 'inc', in: 'inc', '"': 'inc' }[u] || u;
    return n + unit;
  });
  t = t.replace(/[^a-z0-9\s]/g, ' ');
  t = t.replace(NOISE_RE, ' ');
  return t.replace(/\s+/g, ' ').trim();
}

function tokenize(normalized) {
  return normalized.split(' ').filter((w) => w && !STOP_WORDS.has(w));
}

// Model kodu SAYILMAYANLAR (yine de rakamlı parça olarak çelişki kontrolüne girer):
// - bileşen kodları: farklı laptoplar aynı işlemci/ekran kartını paylaşır (13420h, 7445hs, rtx4050, ddr5, win11pro)
// - kelime + 1-2 rakam: "buds2", "beam2", "flip6" ürün serisi adıdır (Tune Buds2 ≠ Wave Buds2)
const COMPONENT_RE = /^((rtx|gtx|rx|mx|ddr|gddr|lpddr|usb|bt|wifi|ipx|win|ip)\d|\d{3,5}(h|hx|hs|u|g\d|k|kf|f|p|x|x3d)$)/;
const WEAK_CODE_RE = /^(?:[a-z]{3,}\d{1,2}|luminous630)$/; // luminous630: Nivea'nın seri adı, serum ile krem aynı değil

// 7-10 haneli salt rakam parça: giyim/ayakkabı stil kodu (Puma 36986303). Barkod (12-14 hane) ve
// fiyat/kapasite gibi kısa sayılar bu aralığa girmez.
const STYLE_NUMBER_RE = /^\d{7,10}$/;

/** Harf + rakam içeren, birim/bileşen/ölçü (dürbün 16x50) olmayan, en az 4 karakterlik parçalar ("s921b", "hd9650") ve stil numaraları. */
function extractModelCodes(tokens) {
  return tokens.filter((w) => STYLE_NUMBER_RE.test(w) || w.length >= 4 && /[a-z]/.test(w) && /\d/.test(w) && !UNIT_RE.test(w) && !/^\d+x\d+$/.test(w) && !/^\d+p\d+[a-z]*$/.test(w) && !COMPONENT_RE.test(w) && !WEAK_CODE_RE.test(w));
}

/**
 * Başlıktaki teknik özellikler: ekran kartı (rtx5070ti), işlemci (13650hx, 5825u, ultra 9 275hx), hacim (100ml) ve
 * yalnızca işlemcisi/ekran kartı yazan ürünlerde (bilgisayar) RAM ile disk. Ürün linkindeki ad da verilebilir (urlName).
 * Bazı mağazalar farklı donanımlı modellere aynı barkodu veriyor (Casper G920: RTX 5090 ve RTX 5070 Ti):
 * iki başlıkta aynı türden özellik var ve hiç ortak değer yoksa farklı üründür, barkod tutsa da.
 */
function extractSpecs(title) {
  const t = foldTr(title);
  const gpu = new Set();
  const cpu = new Set();
  const ml = new Set();
  const tx = new Set(); // kablosuz mikrofon setindeki verici sayısı (DJI Mic 1 TX ≠ 2 TX)
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(\d)\s*tx(?![a-z0-9])/g)) tx.add(m[1]);
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(?:rtx|gtx|rx)[\s-]*(\d{4})(?:[\s-]*(ti|super|xt))?(?![0-9])/g)) gpu.add(m[1] + (m[2] || ''));
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(?:i[3579][\s-]*|r[3579][\s-]*)?(\d{4,5})(hx|hs|h|u|kf|k)(?![a-z0-9])/g)) cpu.add(m[1] + m[2]);
  // Üç haneli Intel adları yalnız "Core/Ultra" ile birlikte ya da HX ekiyle sayılır ("100h pil ömrü" işlemci değildir).
  for (const m of t.matchAll(/(?:ultra|core)[\s-]*(?:[3579][\s-]+)?(\d{3})(hx|hs|h|u|v|x)(?![a-z0-9])/g)) cpu.add(m[1] + m[2]);
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(\d{3})(hx)(?![a-z0-9])/g)) cpu.add(m[1] + m[2]);
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(\d{2,4})\s*ml(?![a-z0-9])/g)) ml.add(m[1]);
  // Paket adedi: "Kotex 7 Adet" ≠ "Kotex 18'li". Mağaza ikisine aynı barkodu yazabiliyor (Narecza, 22 Aralık 2026).
  const pack = new Set();
  for (const m of t.matchAll(/(?:^|[^a-z0-9.,])(\d{1,3})\s*(?:['’`]?\s*l[iu]|adet)(?![a-z0-9])/g)) if (Number(m[1]) > 1) pack.add(m[1]);
  const { ram, disk } = gpu.size || cpu.size ? extractMemory(t) : { ram: new Set(), disk: new Set() };
  return { gpu, cpu, ml, ram, disk, tx, pack };
}

const DISK_GB = { 120: '128gb', 128: '128gb', 240: '256gb', 250: '256gb', 256: '256gb', 480: '512gb', 500: '512gb', 512: '512gb', 1000: '1tb', 1024: '1tb' };

/** Bilgisayar başlığındaki RAM ve disk. Ekran kartı belleği RAM sayılmaz; hangisi olduğu belirsizse boş bırakılır. */
function extractMemory(folded) {
  const ram = new Set();
  const disk = new Set();
  // "RTX 5070 8GB" → kartın belleği; "8GB RTX5060" → kartın belleği ya da RAM (belirsiz), ikisi de atılır.
  const t = folded
    .replace(/(rtx|gtx|rx)([\s-]*\d{4}(?:[\s-]*(?:ti|super|xt))?)[\s-]+\d{1,2}[\s-]*gb(?![a-z0-9])/g, '$1$2')
    .replace(/(^|[^a-z0-9])\d{1,2}[\s-]*gb[\s-]*(?=gddr|rtx|gtx|rx[\s-]*\d|ekran|vga)/g, '$1');
  for (const m of t.matchAll(/(?:^|[^a-z0-9])(\d{1,4})[\s-]*(gb|tb)(?![a-z0-9])(?=([\s-]*(?:m\.?2|ssd|nvme|hdd|emmc))?)/g)) {
    const n = Number(m[1]);
    if (m[2] === 'tb') { if (n >= 1 && n <= 8) disk.add(`${n}tb`); }
    else if (DISK_GB[n] && (m[3] || n !== 128)) disk.add(DISK_GB[n]);
    else if (!m[3] && n >= 4 && n <= 128) ram.add(`${n}gb`);
  }
  return { ram, disk };
}

/** Ürün linkindeki okunur ad ("excalibur-g915-1362-ge70x-c-i7-13620h-..."): bazı mağazalar donanımı yalnız burada yazar. */
function urlName(url) {
  try {
    const parts = new URL(String(url)).pathname.split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
    const name = parts.sort((a, b) => b.length - a.length)[0] || '';
    return name.replace(/\.html?$/i, '').replace(/[-_]+(?:p|pm)-[a-z0-9-]+$/i, '').replace(/[-_]+/g, ' ').trim();
  } catch { return ''; }
}

/** Başlıktaki özellikler; başlıkta bir tür hiç yoksa linkteki addan tamamlanır. */
function itemSpecs(item) {
  const fromTitle = extractSpecs(item.title);
  const name = item.url ? urlName(item.url) : '';
  if (!name) return fromTitle;
  const fromUrl = extractSpecs(`${item.title} ${name}`);
  for (const k of SPEC_KEYS) if (!fromTitle[k].size) fromTitle[k] = fromUrl[k];
  return fromTitle;
}

// Renk → yazımları. "krem" yok: kozmetikte ürün adıdır. Yakın tonlar (mavi/lacivert, gri/gümüş) ayrı tutulur.
const COLOR_GROUPS = {
  siyah: 'black', beyaz: 'white', mavi: 'blue', lacivert: 'navy', kirmizi: 'red', bordo: 'burgundy', yesil: 'green', haki: 'khaki',
  mor: 'purple', lila: 'lilac', pembe: 'pink', gri: 'grey|gray', antrasit: 'anthracite', gumus: 'silver', altin: 'gold', turuncu: 'orange',
  sari: 'yellow', kahverengi: 'brown', bej: 'beige',
};
const COLOR_OF = new Map(Object.entries(COLOR_GROUPS).flatMap(([k, v]) => [k, ...v.split('|')].map((w) => [w, k])));
const FEMALE_WORDS = new Set(['kadin', 'bayan', 'women', 'womens', 'kiz']);
const MALE_WORDS = new Set(['erkek', 'bay', 'men', 'mens']);
const CHILD_WORDS = new Set(['cocuk', 'genc', 'kids', 'junior', 'jr', 'kiz']);

/** Sıfır olmayan ürün (outlet, teşhir, yenilenmiş, ikinci el): fiyatı sıfır ürünle karşılaştırılmaz. */
const USED_RE = /(?:^|[^a-z])(?:outlet|teshir|yenilenmis|refurbished|2\. ?el|ikinci el|kutusu acik|kutu hasarli)(?![a-z])/;
const isUsed = (title) => USED_RE.test(foldTr(title));

/**
 * Ürünün yalnız bir parçası (adı parçanın adıyla bitiyor). Mağazalar parçaya ana ürünün barkodunu yazabiliyor:
 * Turkcell'in 6.999 TL'lik "Dyson V16 ... Ayaklı Ünite"si 44.000 TL'lik süpürgenin en ucuz fiyatı görünüyordu (22 Aralık 2026).
 * AirPods adındaki "MagSafe Charging Case" kulaklığın kendisidir.
 */
const PART_RE = /(?:ayakli unite|charging case)(?:si)?$/;
function isPartOnly(title) {
  const t = foldTr(title).replace(/\s+/g, ' ').trim();
  return PART_RE.test(t) && !/airpods|\+| ve /.test(t);
}

// Apple Watch aynı kasayla farklı kordonlarla satılır ve fiyatı değişir.
const WATCH_BANDS = { milano: /milan(?:ese|o)/, alpine: /alpine/, ocean: /ocean/, trail: /trail/, kordon: /spor kordon|sport band/, loop: /spor loop|sport loop/, orgulu: /orgulu/, baklali: /bakla/ };

// Apple'da fiyatı değiştiren donanım farkları: birinde yazıp diğerinde yazmıyorsa farklı modeldir.
const APPLE_FLAGS = [
  [/apple watch|\bipad\b/, /cellular|hucresel/],
  [/macbook/, /proled/],
  [/macbook|imac|\bipad\b/, /nano/],
  [/airpods 4/, /aktif gurultu|\banc\b|noise cancel/],
];

/** Başlıktaki renkler ve kimin için olduğu (kadın/erkek, çocuk). */
function extractTraits(title) {
  const t = { colors: new Set(), gender: new Set(), child: false, bands: new Set(), flags: '' };
  const folded = foldTr(title);
  if (/apple watch/.test(folded)) for (const [k, re] of Object.entries(WATCH_BANDS)) if (re.test(folded)) t.bands.add(k);
  t.flags = APPLE_FLAGS.map(([family, re]) => (family.test(folded) ? (re.test(folded) ? '1' : '0') : '-')).join('');
  for (const w of folded.split(/[^a-z0-9]+/)) {
    // "Gece Siyahı", "Sis Mavisi", "Uzay Grisi" → kök renk
    const color = COLOR_OF.get(w) || COLOR_OF.get(w.replace(/s?[iu]$/, ''));
    if (color) t.colors.add(color);
    if (FEMALE_WORDS.has(w)) t.gender.add('k');
    if (MALE_WORDS.has(w)) t.gender.add('e');
    if (CHILD_WORDS.has(w)) t.child = true;
  }
  return t;
}

/**
 * İki başlıkta da cinsiyet ya da renk yazıyor ve tutmuyorsa çelişenin adı, yoksa null. Birinde hiç yazmıyorsa çelişki sayılmaz.
 * (14 Aralık 2026: "Juniper Trail 3 Kadın Gri" ile "Juniper Trail 3 Erkek Kahverengi" aynı ürün sanılıyordu.)
 */
function traitConflict(a, b) {
  const ta = a && a.colors ? a : extractTraits(a);
  const tb = b && b.colors ? b : extractTraits(b);
  if (ta.gender.size && tb.gender.size && intersectCount(ta.gender, tb.gender) === 0) return 'gender';
  if (ta.child !== tb.child && (ta.child ? tb : ta).gender.size) return 'gender'; // yetişkin ↔ çocuk
  for (let i = 0; i < ta.flags.length; i++) if (ta.flags[i] !== tb.flags[i] && ta.flags[i] !== '-' && tb.flags[i] !== '-') return 'apple_model';
  if (ta.bands.size && tb.bands.size && intersectCount(ta.bands, tb.bands) === 0) return 'band';
  if (ta.colors.size && tb.colors.size && intersectCount(ta.colors, tb.colors) === 0) return 'color';
  return null;
}

const SPEC_KEYS = ['gpu', 'cpu', 'ml', 'ram', 'disk', 'tx', 'pack'];

/** İki başlıkta aynı türden teknik özellik var ve hiç ortak değer yoksa çelişen türün adı, yoksa null. */
function specConflict(a, b) {
  const sa = a && a.gpu ? a : extractSpecs(a);
  const sb = b && b.gpu ? b : extractSpecs(b);
  for (const k of SPEC_KEYS) {
    if (sa[k].size && sb[k].size && intersectCount(sa[k], sb[k]) === 0) return k;
  }
  return null;
}

/** Barkodu rakamlara indirger; 8-14 haneli değilse veya tek rakam tekrarıysa null. */
function cleanBarcode(barcode) {
  if (barcode === null || barcode === undefined) return null;
  const digits = String(barcode).trim().replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14) return null;
  if (/^(\d)\1+$/.test(digits)) return null;
  const code = digits.replace(/^0+(?=\d{12,})/, ''); // GTIN-14 baştaki sıfırlar → EAN-13 ile karşılaştırılabilir
  // 2 ile başlayan EAN-13 (ve 2/4 ile başlayan UPC-12) mağazanın kendi iç kodudur: başka mağazada aynı sayı
  // başka ürün olabilir, eşleştirmede kullanılmaz (ör. Gratis'in Beaulis ürünleri 2050003…).
  if (/^2\d{12}$/.test(code) || /^[24]\d{11}$/.test(code)) return null;
  return code;
}

/** Marka adını karşılaştırma için normalize eder; bilinmeyen marka → ''. */
function normalizeBrand(name) {
  // Kesme işareti silinir, boşluğa çevrilmez: De'Longhi resmî mağazası markayı "DELONGHI" yazıyor (15 Aralık 2026).
  const b = foldTr(name).replace(/['’`]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return b === 'bilinmiyor' || b === 'unknown' || b === 'diger' ? '' : b;
}

/**
 * Eşleştirme için ürün parmak izi.
 * @param {{title: string, brand?: string|null, barcode?: string|null, url?: string|null}} p
 */
function fingerprint(p) {
  const brand = normalizeBrand(p.brand);
  let norm = normalizeTitle(p.title);
  // Skechers kodu "237104 BBK" (model + renk) tek parçadır: 150093 GYMT ≠ 150093 NTMT
  if (brand === 'skechers' || norm.startsWith('skechers ')) norm = norm.replace(/\b(\d{5,6}[a-z]{0,3}) ([a-z]{2,5})$/, '$1$2');
  const tokens = tokenize(norm);
  // Marka başlıkta yazmıyorsa (ya da gürültü olarak silindiyse) token olarak ekle.
  if (brand) for (const w of brand.split(' ')) if (!tokens.includes(w)) tokens.push(w);
  const set = new Set(tokens);
  // Adında rakam olan marka (Insta360, 7Artisans) ürünü ayırt etmez: kod ve rakam kontrolüne girmez.
  const brandWords = new Set(brand.split(' '));
  const nonBrand = tokens.filter((w) => !brandWords.has(w));
  return {
    title: foldTr(p.title).replace(/\s+/g, ' ').trim(),
    norm,
    tokens: set,
    digitTokens: new Set(nonBrand.filter((w) => /\d/.test(w))),
    variants: new Set(tokens.filter((w) => VARIANT_WORDS.has(w))),
    accessories: new Set(tokens.filter((w) => ACCESSORY_WORDS.has(w))),
    // Puma stil kodu 8 hane (09293801); bazı mağazalar baştaki sıfırı atıyor (9293801).
    modelCodes: new Set(extractModelCodes(nonBrand).map((c) => (brand === 'puma' && /^\d{7}$/.test(c) ? '0' + c : c))),
    brand,
    barcode: cleanBarcode(p.barcode),
    specs: itemSpecs(p),
    traits: extractTraits(p.title),
    used: isUsed(p.title),
    part: isPartOnly(p.title),
    styleColors: styleColors(p.title),
  };
}

/** Başlıktaki "KOD-RENK" yazımları: "AQYHA04002-SGRH" → aqyha04002 → sgrh. Kod 6+ karakter ve en az 3 rakamlı, renk eki 2-5 karakter. */
function styleColors(title) {
  const out = new Map();
  for (const m of foldTr(title).matchAll(/(?:^|\s)([a-z0-9]{6,})-([a-z0-9]{2,5})(?=\s|$)/g)) {
    if (m[1].replace(/\D/g, '').length >= 3) out.set(m[1], m[2]);
  }
  return out;
}
/** Aynı model kodu, farklı renk eki (Quiksilver şapka -999 siyah, -SGRH gri): farklı ürün. */
function styleColorConflict(a, b) {
  if (!a || !b) return false;
  for (const [code, color] of a) if (b.has(code) && b.get(code) !== color) return true;
  return false;
}

function setDiff(a, b) {
  let n = 0;
  a.forEach((x) => { if (!b.has(x)) n++; });
  return n;
}
function intersectCount(a, b) {
  let n = 0;
  a.forEach((x) => { if (b.has(x)) n++; });
  return n;
}

// Tablet/saat bağlantısı: biri yalnız Wi-Fi, diğeri yalnız hücresel (5G/LTE) yazıyorsa farklı üründür (fiyatı da farklı).
const CELLULAR_WORDS = ['5g', '4g', 'lte', 'cellular'];
function connectivityConflict(a, b) {
  const cellular = (fp) => CELLULAR_WORDS.some((w) => fp.tokens.has(w));
  const wifiOnly = (fp) => fp.tokens.has('wifi') && !cellular(fp);
  const cellOnly = (fp) => cellular(fp) && !fp.tokens.has('wifi');
  return (wifiOnly(a) && cellOnly(b)) || (cellOnly(a) && wifiOnly(b));
}

// Giyim ve ayakkabıda her bedenin barkodu ayrıdır; barkod farkı başka ürün demek değildir. Yalnız başlık (stil kodu dahil)
// birebir aynıysa sayılır. Elektronik ve kozmetikte barkod farkı renk/boy farkıdır, orada kural değişmez.
const WEAR_RE = /\b(ayakkabi\w*|sneaker|terlik\w*|sandalet\w*|bot|cizme\w*|krampon\w*|tisort\w*|t-shirt|sweatshirt|hoodie|esofman\w*|sort|sortu|pantolon\w*|jean|tayt|tayti|mont|montu|ceket\w*|yelek|yelegi|kazak|kazagi|gomlek|gomlegi|forma|formasi|corap|corabi|elbise\w*|etek|etegi|bikini\w*|mayo|mayosu|atlet|bra|sutyen\w*)\b/;
function sameWearDifferentSize(a, b) {
  return a.title === b.title && WEAR_RE.test(a.title) && /(?=[a-z0-9_-]*\d[a-z0-9_-]*\d[a-z0-9_-]*\d)[a-z0-9_-]{5,}/.test(a.title);
}

/**
 * Giyim ve ayakkabıda renk dahil tam stil kodu aynı mı: adidas "IH8223" (kod rengi de belirler) ya da "HJ5228-004" gibi KOD-RENK.
 * Öyleyse beden barkodunun ve başlık yazımının farkı önemsizdir. Renk eki olmayan Nike kodu (HJ5228) yetmez.
 * (30 Aralık 2026: aynı kodlu 64 yeni Sportive ürünü bu yüzden ayrı kart açmıştı.)
 */
// Kulüp baskılı ürün, baskısızıyla aynı kodu taşıyor (Nike VakıfBank sweatshirt CW6894-071 ≠ Nike Park Hoodie CW6894-071).
const CLUB_RE = /\b(vakifbank|fenerbahce|galatasaray|besiktas|trabzonspor|eczacibasi)\b/;
function sameWearStyle(a, b) {
  if (a.title.match(CLUB_RE)?.[0] !== b.title.match(CLUB_RE)?.[0]) return false;
  if (!a.brand || !b.brand || !brandCompatible(a, b) || !(WEAR_RE.test(a.title) || WEAR_RE.test(b.title))) return false;
  if ((a.accessories.size > 0) !== (b.accessories.size > 0) || styleColorConflict(a.styleColors, b.styleColors)) return false;
  for (const [code, color] of a.styleColors) if (b.styleColors.get(code) === color) return true;
  return /^adidas\b/.test(a.brand) && [...a.modelCodes].some((c) => /^[a-z]{2}\d{4}$/.test(c) && b.modelCodes.has(c));
}

function brandCompatible(a, b) {
  if (a.brand && b.brand) {
    return a.brand === b.brand || a.brand.startsWith(b.brand + ' ') || b.brand.startsWith(a.brand + ' ');
  }
  const known = a.brand ? a : b.brand ? b : null;
  const other = known === a ? b : a;
  if (!known) return true; // ikisi de bilinmiyor: başlık kuralları karar versin
  return other.tokens.has(known.brand.split(' ')[0]);
}

/**
 * İki parmak izini karşılaştırır.
 * @returns {{match: boolean, method: 'barcode'|'model_code'|'title'|null, score: number, reason?: string}}
 */
function compareFingerprints(a, b) {
  const spec = specConflict(a.specs || a.norm, b.specs || b.norm);
  if (spec) return { match: false, method: null, score: 0, reason: `spec_${spec}` };
  if (Boolean(a.used) !== Boolean(b.used)) return { match: false, method: null, score: 0, reason: 'used' };
  if (Boolean(a.part) !== Boolean(b.part)) return { match: false, method: null, score: 0, reason: 'part' };
  if (a.barcode && b.barcode) {
    if (a.barcode === b.barcode) return { match: true, method: 'barcode', score: 1 };
    if (sameWearDifferentSize(a, b) || sameWearStyle(a, b)) return { match: true, method: 'model_code', score: 1 };
    // İki barkod da var ve farklı: farklı ürün (ör. farklı gramaj/renk paketi).
    return { match: false, method: null, score: 0, reason: 'barcode_mismatch' };
  }
  if (styleColorConflict(a.styleColors, b.styleColors)) return { match: false, method: null, score: 0, reason: 'style_color' };
  if (!brandCompatible(a, b)) return { match: false, method: null, score: 0, reason: 'brand' };
  if (sameWearStyle(a, b)) return { match: true, method: 'model_code', score: 1 };
  // Güçlü model kodu: iki markası da bilinen ve 7+ karakterlik ortak kod (Puma 40638801, Nike if1284, adidas ih8218 değil:
  // 6 karakter). Mağazalar aynı ürüne çok farklı ad yazıyor ("Puma Reb-L Jr" = "PUMA Rebound LITE Genç"); kod üründür.
  // Aksesuar ayrımı yine geçerli. (9 Aralık 2026: spor mağazalarında 468 kopya ürün bu yüzden ayrı kalmıştı.)
  // Kapasite gibi kod dışı rakamlı parçalar yine çelişmemeli (SM-S921B 128GB ≠ SM-S921B 256GB).
  // Kod ya salt 7-10 hane (stil no.) ya da harfle başlar: "3200mhz", "128gb" gibi sayı+birim kod sayılmaz.
  const shared = new Set([...a.modelCodes].filter((c) => c.length >= 7 && b.modelCodes.has(c) && (STYLE_NUMBER_RE.test(c) || /^[a-z]/.test(c))));
  const strong = a.brand && b.brand && shared.size > 0;
  // Ortak kod dışındaki rakamlı parçalar (diğer kodlar dahil) çelişmemeli: UM5606GA-SS308W ≠ UM5606GA-SS205W.
  const nonCode = (fp) => new Set([...fp.digitTokens].filter((w) => !shared.has(w) && !shared.has('0' + w)));
  const [da, db] = [nonCode(a), nonCode(b)];
  const digitClash = setDiff(da, db) > 0 && setDiff(db, da) > 0;
  if (strong && !digitClash && (a.accessories.size > 0) === (b.accessories.size > 0)) {
    return { match: true, method: 'model_code', score: 1 };
  }
  // Barkod ve güçlü model kodu yoksa: farklı cinsiyet ya da renk = farklı ürün.
  const trait = traitConflict(a.traits || a.norm, b.traits || b.norm);
  if (trait) return { match: false, method: null, score: 0, reason: trait };
  if (connectivityConflict(a, b)) return { match: false, method: null, score: 0, reason: 'connectivity' };
  // Tek başına duran kısa seri harfi/kodu iki tarafta da farklı: "Fab V" ≠ "Fab C1", kordon "S/M" ≠ "M/L".
  const shortCodes = (x, y) => [...x.tokens].some((w) => w.length <= 2 && /[a-z]/.test(w) && !y.tokens.has(w));
  if (shortCodes(a, b) && shortCodes(b, a)) return { match: false, method: null, score: 0, reason: 'short_code' };
  // Kapasite/nesil/model numarası çelişkisi: iki tarafta da diğerinde olmayan rakamlı parça var.
  if (setDiff(a.digitTokens, b.digitTokens) > 0 && setDiff(b.digitTokens, a.digitTokens) > 0) {
    return { match: false, method: null, score: 0, reason: 'digits' };
  }
  if (setDiff(a.variants, b.variants) > 0 || setDiff(b.variants, a.variants) > 0) {
    return { match: false, method: null, score: 0, reason: 'variant' };
  }
  if ((a.accessories.size > 0) !== (b.accessories.size > 0)) {
    return { match: false, method: null, score: 0, reason: 'accessory' };
  }
  const inter = intersectCount(a.tokens, b.tokens);
  const union = a.tokens.size + b.tokens.size - inter;
  const jaccard = union ? inter / union : 0;
  const small = Math.min(a.tokens.size, b.tokens.size);
  const containment = small ? inter / small : 0;

  if (intersectCount(a.modelCodes, b.modelCodes) > 0 && jaccard >= 0.3) {
    return { match: true, method: 'model_code', score: jaccard };
  }
  // Aksesuar/yedek parça başlıkları çok benzer kalıplıdır ("... Uyumlu Yedek Toz Torbası 10 Adet"): daha sıkı eşik.
  // Kısa başlıklarda iki tarafta da diğerinde olmayan bir kelime varsa tek kelime ürünü değiştirir
  // ("Beaulis Show It Dipliner" ≠ "Beaulis Zoom It Dipliner"): daha sıkı eşik.
  const bothDiffer = setDiff(a.tokens, b.tokens) > 0 && setDiff(b.tokens, a.tokens) > 0;
  const titleThreshold = a.accessories.size > 0 ? 0.8 : (bothDiffer && small <= 5 ? 0.75 : 0.6);
  if (jaccard >= titleThreshold) return { match: true, method: 'title', score: jaccard };
  // Kısa başlığın TÜM parçaları uzun başlıkta (mağazalar uzun açıklama ekler) ve ortak bir rakamlı parça var.
  // (0.85 gibi gevşek eşik "Qrevo Curv 2 Pro" ile "Qrevo Edge 2 Pro"yu birleştiriyordu.)
  if (containment === 1 && small >= 3 && a.accessories.size === 0 && intersectCount(a.digitTokens, b.digitTokens) > 0) {
    return { match: true, method: 'title', score: containment };
  }
  return { match: false, method: null, score: Math.max(jaccard, containment), reason: 'similarity' };
}

/** Başlıktan DB aday araması için 1-2 ayırt edici parça (ilike deseni olarak). */
function anchorTokens(fp) {
  const brandFirst = fp.brand ? fp.brand.split(' ')[0] : '';
  const codes = [...fp.modelCodes].sort((x, y) => y.length - x.length);
  const words = [...fp.tokens]
    .filter((w) => !/\d/.test(w) && w.length >= 3 && w !== brandFirst && !VARIANT_WORDS.has(w))
    .sort((x, y) => y.length - x.length);
  const anchors = [];
  // Ham başlıkta aranacak biçim: Nike "if1284010" başlıkta "IF1284-010" yazar → stil kısmı; Puma "09293801" → sıfırsız
  // ("%9293801%" iki yazımı da yakalar).
  if (codes[0]) anchors.push(codes[0].replace(/^([a-z]{2}\d{4})\d{3}$/, '$1').replace(/^0(\d{7})$/, '$1').replace(/^(\d{5,6})[a-z]+$/, fp.tokens.has('skechers') ? '$1' : '$&'));
  if (brandFirst.length >= 2) anchors.push(brandFirst);
  for (const w of words) {
    if (anchors.length >= 2) break;
    anchors.push(w);
  }
  return anchors.slice(0, 2);
}

/**
 * Aday listesi sınıra dayandığında aramayı daraltan ek parçalar: model/nesil ("a37", "s11", "14") + kapasite.
 * "samsung" + "galaxy" binlerce kılıf getiriyordu, telefonun kendisi ilk 60 adayda olmuyordu (14 Aralık 2026).
 */
function narrowPatterns(fp) {
  const digits = [...fp.digitTokens];
  const series = digits.find((w) => !UNIT_RE.test(w) && !/^[2-5]g$/.test(w) && !/\dp\d/.test(w));
  const capacity = digits.filter((w) => /^(\d{2,4}gb|\dtb)$/.test(w)).sort((a, b) => storageGb(b) - storageGb(a))[0];
  return [series && `%${series}%`, capacity && `%${capacity.replace(/(gb|tb)$/, '%$1')}%`].filter(Boolean);
}
const storageGb = (w) => parseInt(w, 10) * (w.endsWith('tb') ? 1024 : 1);

/**
 * Apple ürünleri için aday arama desenleri. Mağazaların çoğu ada "Apple" yazmaz ("iPhone 17 Pro 256GB"), marka ile aranınca
 * bulunmuyordu. Ürün ailesi + nesil/çip + kapasite ile aranır; "256GB" ve "256 GB" ikisi de yakalanır. Aile yoksa null.
 */
function applePatterns(fp) {
  if (fp.brand !== 'apple' || fp.accessories.size) return null;
  const family = ['iphone', 'ipad', 'macbook', 'imac', 'airpods', 'watch', 'mac'].find((w) => fp.tokens.has(w));
  if (!family) return null;
  const isMac = /mac/.test(family);
  const keys = [...fp.digitTokens].filter((w) => /^\d+(gb|tb)$/.test(w) || /^[mas]\d{1,2}$/.test(w) || (!isMac && /^\d{1,2}$/.test(w)));
  return [`%${family}%`, ...keys.slice(0, 3).map((w) => `%${w.replace(/^(\d+)(gb|tb)$/, '$1%$2')}%`)];
}

/**
 * ASCII parçayı Türkçe harfleri de yakalayan ilike desenine çevirir:
 * "kulaklik" → "%kulakl_k%" ("Kulaklık" ile eşleşir). Katlanabilen harfler tek karakter joker olur.
 */
function toIlikePattern(token) {
  return '%' + token.replace(/[%_\\]/g, '').replace(/[cgiosu]/g, '_') + '%';
}

/** SEO slug (lib/utils.ts generateSeoSlug ile aynı kural). */
function seoSlug(text) {
  return foldTr(text)
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

// ---------------------------------------------------------------------------
// Veritabanı yardımcıları (supabase istemcisi dışarıdan verilir; service role olmalı)
// ---------------------------------------------------------------------------

const CANDIDATE_LIMIT = 60;
const PRODUCT_COLS = 'id, slug, title, brand_id, barcode, canonical_id';

/** canonical_id zincirini izleyip ana ürünü döner. */
async function resolveCanonical(supabase, product) {
  let current = product;
  for (let hop = 0; hop < 3 && current && current.canonical_id; hop++) {
    const { data } = await supabase.from('products').select(PRODUCT_COLS).eq('id', current.canonical_id).maybeSingle();
    if (!data) break;
    current = data;
  }
  return current;
}

/**
 * Marka adını brands tablosunda bulur (Türkçe harf/büyük-küçük farkı gözetmez), yoksa ekler.
 * @param {Array<{id:number,name:string}>} brandsCache tüm brands satırları; yeni eklenen buraya push edilir
 */
async function resolveBrand(supabase, name, brandsCache) {
  const key = normalizeBrand(name);
  if (!key) return null;
  let found = brandsCache.find((b) => normalizeBrand(b.name) === key);
  if (found) return found;
  const { data, error } = await supabase.from('brands').insert({ name: String(name).trim() }).select('id, name').single();
  if (error) {
    // UNIQUE çakışması (paralel ekleme): tekrar oku
    const { data: again } = await supabase.from('brands').select('id, name').ilike('name', String(name).trim()).limit(1).maybeSingle();
    if (again) brandsCache.push(again);
    return again || null;
  }
  brandsCache.push(data);
  return data;
}

/**
 * Gelen ürün için mevcut ürünü bulur.
 * @param {object} supabase
 * @param {{title: string, brand?: string|null, barcode?: string|null, strict?: boolean}} item
 *   strict: adı ürünü ayırt etmeyen mağaza (Boyner, IKEA, Beymen); ad benzerliği yalnız iki tarafta da hacim (ml) varsa ve çok yüksekse sayılır
 * @param {Array<{id:number,name:string}>} brandsCache brand_id → ad çözümü için
 * @returns {Promise<null|{product: object, method: string, score: number}>} product = ana (canonical) ürün
 */
async function findMatchingProduct(supabase, item, brandsCache) {
  const fp = fingerprint(item);
  if (fp.tokens.size < 2 && !fp.barcode) return null;
  const brandName = (id) => (brandsCache.find((b) => b.id === id) || {}).name || null;

  // Giyimde her bedenin barkodu ayrı: başka mağaza kartı başka bedenin barkoduyla açmış olabilir, hepsine bakılır.
  const barcodes = Array.from(new Set([fp.barcode, ...(item.barcodes || []).map(cleanBarcode)].filter(Boolean))).slice(0, 60);
  if (barcodes.length) {
    const { data: rows, error: bcError } = await supabase.from('products').select(PRODUCT_COLS).in('barcode', barcodes).limit(20);
    // Kendi barkodu önce; aynı barkodda stil kodunun renk eki çelişiyorsa mağaza yanlış yazmıştır.
    const data = (rows || []).filter((r) => !styleColorConflict(fp.styleColors, styleColors(r.title)))
      .sort((x, y) => Number(y.barcode === fp.barcode) - Number(x.barcode === fp.barcode) || (x.id < y.id ? -1 : 1));
    // Sorgu hatası (yük altında zaman aşımı) "eşleşme yok" sayılmaz: yeni kopya ürün açılmasın, ürün sonraki turda denenir.
    if (bcError) throw new Error(`Eşleştirme sorgusu başarısız: ${bcError.message}`);
    // Aynı barkod ama başlıklarda farklı ekran kartı/işlemci/hacim: barkoda güvenilmez, başlıkla aranır.
    if (data && data[0] && !specConflict(fp.specs, data[0].title) && fp.used === isUsed(data[0].title) && fp.part === isPartOnly(data[0].title)) {
      const root = await resolveCanonical(supabase, data[0]);
      if (!specConflict(fp.specs, root.title)) return { product: root, method: 'barcode', score: 1 };
    }
  }

  const anchors = anchorTokens(fp);
  const patterns = applePatterns(fp) || anchors.map(toIlikePattern);
  if (patterns.length === 0) return null;
  const search = async (pats) => {
    let q = supabase.from('products').select(PRODUCT_COLS);
    for (const p of pats) q = q.ilike('title', p);
    const { data, error } = await q.limit(CANDIDATE_LIMIT);
    if (error) throw new Error(`Eşleştirme sorgusu başarısız: ${error.message}`);
    return data || [];
  };
  let candidates = await search(patterns);
  if (candidates.length === 0) return null;
  if (candidates.length >= CANDIDATE_LIMIT) {
    const narrow = narrowPatterns(fp);
    if (narrow.length) candidates = candidates.concat(await search([...patterns, ...narrow]));
  }

  let best = null;
  for (const c of candidates) {
    const res = compareFingerprints(fp, fingerprint({ title: c.title, brand: brandName(c.brand_id), barcode: c.barcode }));
    if (!res.match) continue;
    // KitchenAid model kodu rengi söylemiyor, renk adları da (Candy Apple, Pistachio) tanınmıyor: yalnız barkod
    if (item.strict && res.method === 'model_code' && fp.brand === 'kitchenaid') continue;
    if (item.strict && res.method === 'title' && !(fp.specs.ml.size && extractSpecs(c.title).ml.size && res.score >= 0.8)) continue;
    const rank = (res.method === 'model_code' ? 2 : 1) + res.score;
    if (!best || rank > best.rank) best = { product: c, method: res.method, score: res.score, rank };
  }
  if (!best) return null;
  const root = await resolveCanonical(supabase, best.product);
  // Barkodsuz kopya karta uydu ama ana kartın barkodu başka: ayrı ürün (Narecza Nivea SPF50, 31 Aralık 2026).
  if (root.id !== best.product.id && compareFingerprints(fp, fingerprint({ title: root.title, brand: brandName(root.brand_id), barcode: root.barcode })).reason === 'barcode_mismatch') return null;
  // Kopya başlığı tuttu ama bağlı olduğu ana kart başka donanımda (yanlış birleştirme): oraya yazılmaz.
  if (specConflict(fp.specs, root.title)) return null;
  return { product: root, method: best.method, score: best.score };
}

// Kategori slug → id (süreç başına bir kez okunur)
let categoryIdsPromise = null;
async function categoryIdFromTitle(supabase, title) {
  const { classifyCategory } = require('../categories/classify'); // döngüsel require'ı önlemek için burada
  const slug = classifyCategory(title);
  if (!slug) return null;
  if (!categoryIdsPromise) {
    categoryIdsPromise = supabase.from('categories').select('id, slug')
      .then(({ data }) => Object.fromEntries((data || []).map((c) => [c.slug, c.id])));
  }
  return (await categoryIdsPromise)[slug] ?? null;
}

/** Yeni ürün açar (sahte puan/yorum YOK) ve slug'ını yazar. Kategori verilmezse başlıktan tahmin edilir (bkz. lib/categories/classify.js). */
// fallbackCategoryId: başlıktan kategori çıkmazsa kullanılır (ör. yalnız kozmetik satan mağazanın genel kategorisi).
async function createProduct(supabase, { title, brandId = null, categoryId = null, fallbackCategoryId = null, imageUrl = null, barcode = null, isTrend = false, extra = {} }) {
  const cleanTitle = String(title).trim().slice(0, 255);
  if (categoryId == null) categoryId = (await categoryIdFromTitle(supabase, cleanTitle)) ?? fallbackCategoryId;
  const { data, error } = await supabase.from('products').insert({
    title: cleanTitle,
    brand_id: brandId,
    category_id: categoryId,
    image_url: imageUrl,
    barcode: cleanBarcode(barcode),
    is_trend: isTrend,
    ...extra,
  }).select('id').single();
  if (error) throw new Error(`Ürün eklenemedi (${cleanTitle}): ${error.message}`);
  const slug = `${seoSlug(cleanTitle)}-${data.id}`;
  const { error: slugErr } = await supabase.from('products').update({ slug }).eq('id', data.id);
  return { id: data.id, slug: slugErr ? null : slug };
}

/**
 * Tek giriş noktası: eşleşen ana ürünü bulur, yoksa yenisini açar.
 * Eşleşen üründe barkod yoksa gelen barkodu ana ürüne yazar.
 * @returns {Promise<{productId: string, slug: string|null, created: boolean, method: string|null, brandId: number|null}>}
 */
async function matchOrCreateProduct(supabase, item, ctx) {
  const brandsCache = ctx.brandsCache;
  const brand = item.brand ? await resolveBrand(supabase, item.brand, brandsCache) : null;
  const match = await findMatchingProduct(supabase, { title: item.title, brand: brand ? brand.name : item.brand, barcode: item.barcode, barcodes: item.barcodes, url: item.url, strict: item.strict }, brandsCache);
  if (match) {
    const p = match.product;
    const bc = cleanBarcode(item.barcode);
    if (bc && !p.barcode) await supabase.from('products').update({ barcode: bc }).eq('id', p.id);
    return { productId: p.id, slug: p.slug || null, created: false, method: match.method, brandId: brand ? brand.id : null };
  }
  const created = await createProduct(supabase, {
    title: item.title,
    brandId: brand ? brand.id : null,
    categoryId: item.categoryId || null,
    fallbackCategoryId: item.fallbackCategoryId || null,
    imageUrl: item.imageUrl || null,
    barcode: item.barcode,
    isTrend: !!item.isTrend,
    extra: item.extra || {},
  });
  return { productId: created.id, slug: created.slug, created: true, method: null, brandId: brand ? brand.id : null };
}

/**
 * Daha önce barkodsuz açılmış ürüne sonradan okunan barkodu yazar. Aynı barkodlu başka bir ürün varsa
 * ikisi aynı üründür: bu ürün (ve ona bağlı kopyalar) o ürünün ana kaydına bağlanır (canonical_id),
 * böylece iki mağazanın fiyatı aynı kartta görünür.
 * @returns {Promise<'none'|'set'|'linked'>}
 */
async function attachBarcode(supabase, productId, barcode, vendorId = null) {
  const bc = cleanBarcode(barcode);
  if (!bc || !productId) return 'none';
  const { data: self } = await supabase.from('products').select(PRODUCT_COLS).eq('id', productId).maybeSingle();
  if (!self) return 'none';
  const root = await resolveCanonical(supabase, self);
  if (self.barcode || (root && root.barcode)) return 'none'; // barkodu zaten var: dokunulmaz
  const { data: others } = await supabase.from('products').select(PRODUCT_COLS).eq('barcode', bc).neq('id', productId).limit(1);
  let target = others && others[0] ? await resolveCanonical(supabase, others[0]) : null;
  // Aynı barkod, farklı donanım (mağaza barkodu model ailesine veriyor): bağlanmaz, barkod da yazılmaz.
  if (target && target.id !== root.id && (specConflict(root.title, target.title) || specConflict(root.title, others[0].title))) return 'none';
  // Teşhir ürünü ya da yalnız bir parça, ana ürünün barkodunu taşıyor: ana ürüne bağlanmaz.
  if (target && target.id !== root.id && (isUsed(root.title) !== isUsed(target.title) || isPartOnly(root.title) !== isPartOnly(target.title))) return 'none';
  if (!target || target.id === root.id) {
    await supabase.from('products').update({ barcode: bc }).eq('id', root.id);
    return 'set';
  }
  // Kartta başka mağazaların fiyatları da varsa (isimle eşleşmiş) tek mağazanın barkoduyla bütün kart taşınmaz.
  if (vendorId != null) {
    const { data: family } = await supabase.from('products').select('id').or(`id.eq.${root.id},canonical_id.eq.${root.id}`);
    const ids = (family || []).map((p) => p.id);
    const { data: foreign } = await supabase.from('product_prices').select('vendor_id').in('product_id', ids.length ? ids : [root.id]).neq('vendor_id', vendorId).limit(1);
    if (foreign && foreign.length) return 'none';
  }
  // Bu ürünün ana kaydı ve ona bağlı kopyalar, barkodlu ürünün ana kaydına bağlanır.
  await supabase.from('products').update({ canonical_id: target.id }).eq('canonical_id', root.id);
  await supabase.from('products').update({ canonical_id: target.id }).eq('id', root.id);
  return 'linked';
}

/** Başlık aksesuar/yedek parça mı (kılıf, filtre, yedek fırça...). Benzer ürünlerde ana ürünlerden ayırmak için. */
function isAccessoryTitle(title) {
  return normalizeTitle(title || '').split(/\s+/).some((w) => ACCESSORY_WORDS.has(w));
}

module.exports = {
  isAccessoryTitle,
  extractSpecs,
  urlName,
  specConflict,
  extractTraits,
  traitConflict,
  foldTr,
  normalizeTitle,
  normalizeBrand,
  cleanBarcode,
  fingerprint,
  compareFingerprints,
  anchorTokens,
  narrowPatterns,
  applePatterns,
  toIlikePattern,
  seoSlug,
  resolveCanonical,
  resolveBrand,
  findMatchingProduct,
  createProduct,
  matchOrCreateProduct,
  attachBarcode,
};
