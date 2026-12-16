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

function trPrice(n: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(n));
}

/**
 * Ürün adı kısaltılmaz: Google başlıktaki her kelimeyle eşleştirir, sondaki model kodu da aranan şeydir.
 * (15 Aralık 2026'da 60 karaktere kısaltma denendi: "Flying Tiger Copenhagen Pembe Fiyatları" gibi
 * ne olduğu anlaşılmayan başlıklar çıktı, vazgeçildi.)
 * Fiyat sığıyorsa başlıkta görünür: karşılaştırma sitesine tıklatan en güçlü bilgi.
 * Uzun adda site adı eklenmez, o zaman { absolute } döner (layout şablonu devre dışı).
 */
export function productTitle(name: string, lowest = 0, stores = 0): string | { absolute: string } {
  if (lowest > 0) {
    // 2+ mağaza: sayısı da başlıkta ("3 mağazada"), sığmazsa yalnız fiyat kalır.
    const counted = `${name} Fiyatları: ${stores} Mağazada ${trPrice(lowest)} TL'den`;
    if (stores > 1 && counted.length + SITE_SUFFIX.length <= TITLE_MAX) return counted;
    const priced = `${name} Fiyatları: ${trPrice(lowest)} TL'den`;
    if (priced.length + SITE_SUFFIX.length <= TITLE_MAX) return priced;
    if (priced.length <= TITLE_MAX) return { absolute: priced };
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
