// Mağaza sayfalarının veritabanısız parçaları (tipler, adres, süzgeç, açıklama). Veri: lib/stores.ts

export type StoreInfo = {
  id: number;
  name: string;
  slug: string;
  n: number; // güncel fiyatlı ve stoğu bitmemiş ürün
  multi: number; // başka mağazada da satılanı
  cheapest: number; // en ucuzu bu mağazada olanı
  categories: { name: string; slug: string; n: number }[];
  updated_at: string;
};

const num = (v: number) => new Intl.NumberFormat('tr-TR').format(v);

/** Mağaza sayfasının açıklaması: yalnız hesaplanan sayılar. */
export function storeSummary(s: StoreInfo): string {
  const cats = s.categories.slice(0, 3).map((c) => c.name).join(', ');
  return `${s.name} mağazasındaki ${num(s.n)} ürünün güncel fiyatı tek sayfada.${cats ? ` Öne çıkan kategoriler: ${cats}.` : ''} Fiyata göre sırala, mağazaya git.`;
}

export const STORE_PAGE_SIZE = 48;
export type StoreQuery = { cat?: string; q?: string; sort: 'recommended' | 'price_asc' | 'price_desc'; page: number };
export type StoreOffer = {
  id: string; offer_product_id: string; title: string; slug: string; image_url: string | null; brand: string | null; price: number;
  product_url: string; affiliate_url: string | null; seller_name: string | null; shipping_info: string | null; last_updated_at: string;
};

export function parseStoreQuery(sp: Record<string, string | string[] | undefined>): StoreQuery {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) || '';
  const sort = one('sort');
  return {
    cat: /^[a-z0-9-]{1,80}$/.test(one('cat')) ? one('cat') : undefined,
    q: one('q').trim().slice(0, 80) || undefined,
    sort: sort === 'price_asc' || sort === 'price_desc' ? sort : 'recommended',
    page: /^[1-9]\d{0,3}$/.test(one('page')) ? Number(one('page')) : 1,
  };
}

/** Süzgeçsiz ilk sayfa önbellekli /magaza/x adresinde, geri kalanı /magaza/x/liste altında. */
export function storeListUrl(slug: string, q: StoreQuery): string {
  const p = new URLSearchParams();
  if (q.cat) p.set('cat', q.cat);
  if (q.q) p.set('q', q.q);
  if (q.sort !== 'recommended') p.set('sort', q.sort);
  if (q.page > 1) p.set('page', String(q.page));
  const s = p.toString();
  return s ? `/magaza/${slug}/liste?${s}` : `/magaza/${slug}`;
}
