import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { generateSeoSlug } from '@/lib/utils';
import { searchTokens } from '@/lib/search';
import { withTimeoutRetry } from '@/lib/db-retry';
import { isVendorHidden } from '@/lib/price-utils';
import { STORE_PAGE_SIZE, type StoreInfo, type StoreOffer, type StoreQuery } from '@/lib/store-query';

export * from '@/lib/store-query';

const MAX_AGE_MS = 3 * 864e5;

/** Ürünü olan mağazalar, çok ürünlüden aza. Sayılar her gece hesaplanır (store_stats). Bizi 7 günden uzun süredir engelleyen mağaza listede yoktur. */
export const getStores = cache(async (): Promise<StoreInfo[]> => {
  const { data, error } = await supabase
    .from('store_stats')
    .select('n, multi, cheapest, categories, updated_at, vendors!inner(id, name, blocked_since)')
    .gt('n', 0)
    .order('n', { ascending: false });
  // Veritabanı hatası "mağaza yok" demek değildir: fırlatılır ki önceki sağlam sayfa gösterilmeye devam etsin.
  if (error) throw new Error(`[magaza] Mağazalar okunamadı: ${error.message}`);
  return (data || [])
    .map((r: any) => ({ ...r, v: Array.isArray(r.vendors) ? r.vendors[0] : r.vendors }))
    .filter((r) => r.v && !isVendorHidden(r.v.blocked_since) && Date.now() - Date.parse(r.updated_at) < MAX_AGE_MS)
    .map((r) => ({ id: r.v.id, name: r.v.name, slug: generateSeoSlug(r.v.name), n: r.n, multi: r.multi, cheapest: r.cheapest, categories: r.categories || [], updated_at: r.updated_at }));
});

/** Sayfası açık mağazaların adresleri; her sayfanın altındaki liste için günde bir kez okunur. */
export const getOpenStoreSlugs = unstable_cache(async () => (await getStores()).map((s) => s.slug), ['open-store-slugs'], { revalidate: 86400 });

/** Mağazanın kendi ilanları (store_products): stoğu biten, 30 günden eski ve linksiz fiyatlar gelmez. */
export async function getStoreOffers(vendorId: number, q: StoreQuery): Promise<{ offers: StoreOffer[]; total: number }> {
  const { data, error } = await withTimeoutRetry(() => supabase.rpc('store_products', {
    p_vendor: vendorId, p_cat: q.cat ?? null, p_tokens: q.q ? searchTokens(q.q) : [], p_sort: q.sort,
    p_limit: STORE_PAGE_SIZE, p_offset: (q.page - 1) * STORE_PAGE_SIZE,
  }));
  if (error) throw new Error(`[magaza] Ürünler okunamadı (${vendorId}): ${error.message}`);
  const rows = (data || []) as (StoreOffer & { total: number })[];
  return { offers: rows, total: Number(rows[0]?.total || 0) };
}
