// Kategori ve marka sayfaları için gerçek veriden özet ve SSS (yol haritası 3.4).
// Kaynak: listing_stats tablosu (her gece piinti_refresh_listing_stats ile dolar). Uydurma cümle yok:
// her cevap bir sayıya dayanır ve tarihi yazılır. Sayı yetersizse o soru hiç sorulmaz.

export type ListingStats = {
  kind: 'category' | 'brand';
  ref_id: number;
  n: number;
  multi: number;
  min_price: number | string | null;
  median_price: number | string | null;
  median_gap: number | string | null;
  gap_n: number;
  vendors: number;
  top_vendors: { name: string; n: number }[];
  top_related: { id: number; name: string; slug?: string; n: number }[];
  updated_at: string;
  /** Sayfada yazan tarih: en yeni fiyatın tarihi. Yoksa updated_at yazılır. */
  data_date?: string;
};

export type Faq = { q: string; a: string };

const MAX_AGE_MS = 3 * 24 * 3600 * 1000;
const tl = (v: number | string | null) => {
  const n = Number(v);
  const cents = n < 100 && !Number.isInteger(n);
  return `${new Intl.NumberFormat('tr-TR', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }).format(n)} TL`;
};
const num = (v: number) => new Intl.NumberFormat('tr-TR').format(v);
const trDate = (iso: string) =>
  new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(iso));

/** Özet gösterilecek kadar taze ve dolu mu? */
export function usableStats(s: ListingStats | null | undefined): s is ListingStats {
  return !!s && s.n >= 5 && s.min_price != null && Date.now() - new Date(s.updated_at).getTime() < MAX_AGE_MS;
}

type OfferRow = {
  best_price: number | string | null;
  product_prices?: { vendor_id: number; price: number | string; last_updated_at: string | null; product_url?: string | null; vendors?: any }[] | null;
};

const median = (v: number[]) => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Gece özeti olmayan listeler (kategori + marka) için aynı sayılar, ürünlerin kendisinden. Yalnız son 30 günün fiyatları. */
export function statsFromProducts(rows: OfferRow[], now = Date.now()): ListingStats {
  const prices: number[] = [];
  const gaps: number[] = [];
  const vendors = new Set<number>();
  const wins = new Map<string, number>();
  let newest = '';
  for (const r of rows) {
    if (!(Number(r.best_price) > 0)) continue;
    prices.push(Number(r.best_price));
    const fresh = (r.product_prices || []).filter((p) => p.product_url && Number(p.price) > 0
      && now - Date.parse(p.last_updated_at || '') < 30 * 864e5 && !(Array.isArray(p.vendors) ? p.vendors[0] : p.vendors)?.blocked_since);
    fresh.forEach((p) => { vendors.add(p.vendor_id); if (p.last_updated_at! > newest) newest = p.last_updated_at!; });
    if (new Set(fresh.map((p) => p.vendor_id)).size < 2) continue;
    const min = Math.min(...fresh.map((p) => Number(p.price)));
    gaps.push((Math.max(...fresh.map((p) => Number(p.price))) - min) / min);
    const best = fresh.find((p) => Number(p.price) === min);
    const name = (Array.isArray(best?.vendors) ? best?.vendors[0] : best?.vendors)?.name;
    if (name) wins.set(name, (wins.get(name) || 0) + 1);
  }
  return {
    kind: 'category', ref_id: 0, n: prices.length, multi: gaps.length,
    min_price: prices.length ? Math.min(...prices) : null, median_price: median(prices),
    median_gap: median(gaps), gap_n: gaps.length, vendors: vendors.size,
    top_vendors: Array.from(wins, ([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n).slice(0, 3),
    top_related: [], updated_at: new Date(now).toISOString(),
    // "Bugün" yerine en yeni fiyatın tarihi: hem doğru, hem fiyat gelmeyen gün sayfa boşuna değişmez
    data_date: newest || undefined,
  };
}

/** Başlık altındaki tek paragraf. En düşük fiyat burada yok: tek bir hatalı mağaza fiyatı başlığa çıkmasın (ortanca etkilenmez). */
export function summaryText(name: string, s: ListingStats): string {
  const where = s.kind === 'category' ? `${name} kategorisinde` : `${name} markasında`;
  const stores = s.vendors > 1 ? `${s.vendors} mağazadan` : 'mağazasından';
  const multi = s.multi > 0 ? ` Bunların ${num(s.multi)} tanesi birden çok mağazada satılıyor, yan yana karşılaştırabilirsin.` : '';
  return `${where} ${num(s.n)} ürünün güncel fiyatını ${stores} takip ediyoruz.${multi} Ürünlerin yarısının fiyatı ${tl(s.median_price)} ve altında. (${trDate(s.data_date || s.updated_at)} verisi)`;
}

/** Sık sorulan sorular: yalnız verisi yeterli olanlar. */
export function faqItems(name: string, s: ListingStats): Faq[] {
  const date = trDate(s.data_date || s.updated_at);
  const out: Faq[] = [];
  const of = `${name} ürünü`;

  out.push({
    q: `En ucuz ${of} kaç TL?`,
    a: `${date} itibarıyla Piinti'de fiyatı görünen en ucuz ${of} ${tl(s.min_price)}. Takip ettiğimiz ${num(s.n)} ürünün yarısının fiyatı ${tl(s.median_price)} ve altında. Listeyi "En düşük fiyat" sıralamasıyla açarak en ucuzdan başlayabilirsin.`,
  });

  const tv = (s.top_vendors || []).filter((v) => v && v.name && v.n > 0);
  if (s.multi >= 10 && tv.length) {
    const parts = tv.map((v) => `${num(v.n)} tanesinde ${v.name}`).join(', ');
    out.push({
      q: `${name} ürünlerinde en ucuz fiyat en sık hangi mağazada?`,
      a: `Birden çok mağazada satılan ${num(s.multi)} üründen ${parts} en ucuz fiyatı veriyor (${date}). Bu ürüne göre değişir; her ürün sayfasında tüm mağaza fiyatları ucuzdan pahalıya sıralı.`,
    });
  }

  const gap = Number(s.median_gap);
  if (s.gap_n >= 10 && Number.isFinite(gap)) {
    const pct = Math.round(gap * 100);
    out.push({
      q: 'Mağazalar arasında fiyat farkı ne kadar?',
      a: pct < 1
        ? `Birden çok mağazada satılan ${num(s.gap_n)} ürünün en az yarısında mağazalar aynı fiyatı veriyor (${date}). Fark olan ürünlerde ürün sayfasındaki mağaza listesine bakmak yeterli.`
        : `Birden çok mağazada satılan ${num(s.gap_n)} ürünün yarısında en pahalı mağaza, en ucuz mağazadan en az %${pct} daha pahalı (${date}). Aynı ürün için mağaza seçmek fark yaratıyor.`,
    });
  }

  const rel = (s.top_related || []).filter((r) => r && r.name && r.n >= 3); // 1-2 ürünlü marka listeyi şişirir
  if (rel.length >= 2) {
    const list = rel.slice(0, 6).map((r) => `${r.name} (${num(r.n)})`).join(', ');
    out.push(s.kind === 'category'
      ? { q: `${name} kategorisinde hangi markalar var?`, a: `En çok ürünü olan markalar: ${list}. Parantez içi, fiyatı görünen ürün sayısı (${date}).` }
      : { q: `${name} hangi kategorilerde ürün satıyor?`, a: `${name} ürünlerinin en çok olduğu kategoriler: ${list}. Parantez içi, fiyatı görünen ürün sayısı (${date}).` });
  }

  out.push({
    q: 'Fiyatlar ne sıklıkla güncelleniyor?',
    a: 'Fiyatlar mağazaların kendi sitelerinden ve paylaştıkları ürün listelerinden düzenli aralıklarla alınır. Her fiyatın yanında son güncellenme zamanı yazar; 30 günden eski fiyatlar en ucuz hesabına katılmaz. Satın almadan önce fiyatı mağaza sayfasında kontrol et.',
  });
  return out;
}

export function faqJsonLd(items: Faq[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}
