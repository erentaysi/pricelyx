import { classifyCategory } from './categories/classify';
// Ürün sayfasının Google başlığı ve açıklaması. Yalnız sayfadaki gerçek veriden üretilir.
// Google sonuçta yaklaşık 60 karakter başlık, 155 karakter açıklama gösterir.

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const SITE_SUFFIX = ' | Piinti'; // layout.tsx title.template ile eklenir

/**
 * Mağaza başlığında marka yoksa ("V8 Cyclone kablosuz süpürge") başa eklenir.
 * Mağaza markayı iki kez yazmışsa ("PUMA PUMA Club II") bir kez kalır. "Joseph Joseph" gibi iki kelimelik
 * marka adı bozulmaz: yalnız marka + boşluk + marka ile başlayan ad düzeltilir.
 */
// Türkçe küçük harf "HUAWEI"yi "huaweı" yapar, "Huawei" ise "huawei" olur: ı ve i aynı sayılır.
// (15 Aralık 2026'ya kadar bu yüzden ~945 üründe "HUAWEI Huawei…" gibi marka iki kez yazılıyordu.)
const fold = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i');

export function nameWithBrand(title: string, brand?: string | null): string {
  if (!brand) return title;
  const lower = fold(title);
  const b = fold(brand);
  if (lower.startsWith(`${b} ${b} `)) return title.slice(b.length + 1);
  return lower.includes(b) ? title : `${brand} ${title}`;
}

// Atılan tanıtım parçalarından başlığa taşınan ayırt edici bilgiler: ölçü, kapasite, renk
const FACTS = new RegExp(String.raw`(?<![\p{L}\d])(?:\d+(?:[.,]\d+)?\s?(?:GB|TB|ml|cl|lt|kg|gr|g|cm|mm|W|watt|mAh|inç|adet|parça|kişilik|numara|yaş)|kadın|erkek|kız|siyah|beyaz|kırmızı|mavi|lacivert|yeşil|sarı|turuncu|mor|pembe|gri|bej|kahverengi|krem|ekru|haki|bordo|antrasit|lila|turkuaz|gümüş|altın|black|white)(?![\p{L}\d])`, 'giu'); // tsc hedefi eski: u bayraklı /…/ yazımı derlenmiyor
// Harf ve rakam karışık model kodu: "A3949", "KCMC-01"
const CODE = new RegExp(String.raw`^[\p{Lu}\d][\p{Lu}\d./-]{3,}$`, 'u');
const UPPER = new RegExp(String.raw`\p{Lu}`, 'u');
const isCode = (w: string) => CODE.test(w) && /\d/.test(w) && UPPER.test(w);
const ENGLISH_PITCH = /\s(?:&|for|with|and)\s/;

/**
 * Uzun adın Google başlığı için kısası. Yalnız tanıtım parçaları atılır:
 *  - "… | 3 İp Uzun Kol | Günlük Kullanım - Siyah": dikey çizgili parçalar
 *  - "… Kulaklık, 30 Saat Çalma Süresi, Beyaz": virgüllü özellikler; ad virgülden önce ürünün ne olduğunu zaten söylüyorsa
 *  - "… - High Pigmentation & Smooth Application": İngilizce tanıtım cümlesi
 * Kısa çizgiden sonraki diğer parçalar (renk, seri, uyumlu model) hep kalır. Atılandaki ölçü, renk ve model kodu da korunur.
 */
export function titleName(name: string): string {
  if (`${name} Fiyatları`.length <= TITLE_MAX) return name;
  const parts = name.split(/(,\s+| [-–|] )/);
  const head = parts[0].trim();
  if (parts.length < 3 || head.length < 15 || head.split(/\s+/).length < 3 || /[([]/.test(name)) return name;
  const kind = classifyCategory(head);
  const headSaysWhat = kind !== null && kind === classifyCategory(name);
  let out = head;
  const dropped: string[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const sep = parts[i].trim();
    const text = parts[i + 1].trim();
    // Sondaki "| Gold" ya da ", İpek Beyazı" renk/seçenektir; "| Hava Üflemeli Saç Şekillendirici" ürünün ne olduğunu söyler: ikisi de kalır
    const option = i === parts.length - 2 && !/\d/.test(text) && text.split(/\s+/).length <= 3;
    const saysWhat = kind === null && classifyCategory(text) !== null;
    const pitch = (sep === '|' && !option && !saysWhat) || (sep === ',' && headSaysWhat && !option)
      || ((sep === '-' || sep === '–') && ENGLISH_PITCH.test(text));
    if (pitch) dropped.push(text);
    else out += parts[i] + text;
  }
  if (!dropped.length) return name;
  const tail = dropped.join(' ');
  for (const fact of [...(tail.match(FACTS) || []), ...tail.split(/\s+/).filter(isCode)]) {
    if (!` ${fold(out)} `.includes(fold(fact))) out += ` ${fact}`;
  }
  return out.length <= name.length - 8 ? out : name;
}

function trPrice(n: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));
}

/**
 * Ürün adı karakter sayısına göre kısaltılmaz (yalnız tanıtım kuyruğu atılır, bkz. titleName): Google başlıktaki her kelimeyle eşleştirir, sondaki model kodu da aranan şeydir.
 * (15 Aralık 2026'da 60 karaktere kısaltma denendi: "Flying Tiger Copenhagen Pembe Fiyatları" gibi
 * ne olduğu anlaşılmayan başlıklar çıktı, vazgeçildi.)
 * Fiyat sığıyorsa başlıkta görünür: karşılaştırma sitesine tıklatan en güçlü bilgi.
 * Uzun adda site adı eklenmez, o zaman { absolute } döner (layout şablonu devre dışı).
 */
export function productTitle(name: string, lowest = 0, stores = 0): string | { absolute: string } {
  name = titleName(name);
  if (lowest > 0) {
    // 2+ mağaza: sayısı da başlıkta ("3 mağazada"), sığmazsa yalnız fiyat kalır.
    const counted = `${name} Fiyatları: ${stores} Mağazada ${trPrice(lowest)} TL'den`;
    if (stores > 1 && counted.length + SITE_SUFFIX.length <= TITLE_MAX) return counted;
    const priced = `${name} Fiyatları: ${trPrice(lowest)} TL'den`;
    if (priced.length + SITE_SUFFIX.length <= TITLE_MAX) return priced;
    if (priced.length <= TITLE_MAX) return { absolute: priced };
    const short = `${name} Fiyatı ${trPrice(lowest)} TL`;
    if (short.length <= TITLE_MAX) return { absolute: short };
  }
  const base = `${name} Fiyatları`;
  return base.length + SITE_SUFFIX.length <= TITLE_MAX ? base : { absolute: base };
}

/** Kelime ortasından kesmeden kısaltır. */
export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:(\-–+&/]+$/, '')}…`;
}

export function productDescription(name: string, stores: string[], lowest: number): string {
  let rest: string;
  if (lowest > 0 && stores.length > 0) {
    const price = trPrice(lowest);
    rest = stores.length > 1
      ? `: ${stores.length} mağazada en düşük fiyat ${price} TL. ${stores.slice(0, 2).join(', ')}${stores.length > 2 ? ' ve diğerlerini' : ' fiyatlarını'} karşılaştırın.`
      : `: ${stores[0]} fiyatı ${price} TL. Güncel fiyatı ve fiyat geçmişini inceleyin.`;
  } else {
    rest = ' fiyat geçmişi ve mağaza fiyatları. Güncel fiyat geldiğinde burada karşılaştırabilirsiniz.';
  }
  return shorten(name, DESCRIPTION_MAX - rest.length) + rest;
}

export type PriceFact = { vendor: string; price: number; date: string | null };

/**
 * Ürün sayfasındaki soru-cevaplar: fiyat, mağaza ve fiyatın okunduğu tarih açık cümleyle yazar.
 * Google ve yapay zekâ asistanları (ChatGPT, Bing) bu metni okur; aynı metin sayfada görünür ve yapısal veriye girer.
 * offers: mağaza başına tek, son 30 günde görülmüş, gösterilebilen fiyat. Tarih, fiyatın kendi tarihidir (bugün değil).
 */
export function priceFaq(name: string, offers: PriceFact[], opts: { soldOut?: boolean; amazonHidden?: boolean } = {}): { q: string; a: string }[] {
  const list = offers.filter((o) => o.price > 0).sort((a, b) => a.price - b.price);
  const best = list[0];
  const on = (o: PriceFact) => (o.date ? ` (${o.date} tarihli fiyat)` : '');
  const amazon = opts.amazonHidden ? " Ürün Amazon'da da var, orada daha ucuz olabilir." : '';
  if (!best) return [{ q: `${name} fiyatı ne kadar?`, a: `${name} için son 30 günde güncellenmiş fiyat bulunmuyor.${amazon}` }];

  const price = `${trPrice(best.price)} TL`;
  let answer: string;
  if (opts.soldOut) {
    answer = `${name} takip ettiğimiz mağazalarda şu an stokta görünmüyor. Son görülen ${list.length > 1 ? 'en düşük ' : ''}fiyat ${best.vendor} mağazasında ${price}${on(best)}.`;
  } else if (list.length > 1) {
    answer = `${name} için ${opts.amazonHidden ? 'fiyatını bildiğimiz' : 'takip ettiğimiz'} ${list.length} mağaza arasında en düşük fiyat ${best.vendor} mağazasında ${price}${on(best)}.`;
  } else {
    answer = `${name} fiyatı ${best.vendor} mağazasında ${price}${on(best)}.`;
  }
  const faq = [{ q: `${name} ${list.length > 1 && !opts.soldOut ? 'en ucuz nerede' : 'fiyatı ne kadar'}?`, a: answer + amazon }];
  if (list.length > 1) {
    const shown = list.slice(0, 8).map((o) => `${o.vendor}: ${trPrice(o.price)} TL${o.date ? ` (${o.date})` : ''}`).join(', ');
    faq.push({ q: `${name} hangi mağazalarda var?`, a: `${shown}${list.length > 8 ? ` ve ${list.length - 8} mağaza daha` : ''}.` });
  }
  return faq;
}

/** Yapısal veri için geçerli barkod (GTIN): kontrol hanesi tutmayan ve mağazanın kendi verdiği (2 ile başlayan) kodlar verilmez. */
export function validGtin(barcode?: string | null): string | null {
  const code = String(barcode || '').trim();
  if (!/^(\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return null;
  if (code.length === 13 && code[0] === '2') return null;
  const digits = code.split('').map(Number);
  const check = digits.pop() as number;
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check ? code : null;
}
