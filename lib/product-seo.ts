// Ürün sayfasının Google başlığı ve açıklaması. Yalnız sayfadaki gerçek veriden üretilir.
// Google sonuçta yaklaşık 60 karakter başlık, 155 karakter açıklama gösterir.

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const SITE_SUFFIX = ' | Piinti'; // layout.tsx title.template ile eklenir

/** Mağaza başlığında marka yoksa ("V8 Cyclone kablosuz süpürge") başa eklenir. */
export function nameWithBrand(title: string, brand?: string | null): string {
  return brand && !title.toLocaleLowerCase('tr').includes(brand.toLocaleLowerCase('tr')) ? `${brand} ${title}` : title;
}

/**
 * Ürün adı kısaltılmaz: sondaki model kodu aranan şeydir. Uzun adda site adı eklenmez,
 * o zaman { absolute } döner (layout şablonu devre dışı).
 */
export function productTitle(name: string): string | { absolute: string } {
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
    const price = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(lowest));
    rest = stores.length > 1
      ? `: ${stores.length} mağazada en düşük fiyat ${price} TL. ${stores.slice(0, 2).join(', ')}${stores.length > 2 ? ' ve diğerlerini' : ' fiyatlarını'} karşılaştırın.`
      : `: ${stores[0]} fiyatı ${price} TL. Güncel fiyatı ve fiyat geçmişini inceleyin.`;
  } else {
    rest = ' fiyat geçmişi ve mağaza fiyatları. Güncel fiyat geldiğinde burada karşılaştırabilirsiniz.';
  }
  return shorten(name, DESCRIPTION_MAX - rest.length) + rest;
}
