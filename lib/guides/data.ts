import { cache } from 'react';
// Anon istemci: ürün sayfaları gibi Next fetch önbelleğiyle çalışır (ISR); servis istemcisi no-store
// olduğundan statik üretimde "Dynamic server usage" hatası verir.
import { supabase } from '@/lib/supabase';
import type { GuideTopic } from './topics';

export type GuideProduct = {
  slug: string;
  title: string;
  image_url: string | null;
  min_price: number;
  max_price: number;
  store_count: number;
  cheapest_store: string | null;
  last_update: string | null;
};

// Bir rehberde gösterilen en fazla ürün ve sayfanın Google'a açılması için gereken en az ürün.
export const GUIDE_LIMIT = 30;
export const GUIDE_MIN_PRODUCTS = 6;

/**
 * Konunun ürünleri: her başlık sorgusu ayrı çalışır, sonuçlar birleşir (aynı ürün bir kez),
 * önce çok mağazalı (karşılaştırılabilir), sonra ucuz olan.
 * Veritabanı hatasında null döner: sayfa boş liste yerine hata verir (Google boş sayfayı indekslemesin).
 */
export const getGuideProducts = cache(async (topic: GuideTopic): Promise<GuideProduct[] | null> => {
  // Sorgular sırayla çalışır ve zaman aşımında (57014) bir kez daha denenir. Hepsi aynı anda gidince
  // (blog site haritası 17 rehberi birden ister) tek başına ~1 sn süren sorgu 3 sn sınırını aşıyordu
  // (16-17 Aralık 2026: günde ~100 hata, rehber sayfası 500).
  const results = [];
  for (const include of topic.queries) {
    const call = () => supabase.rpc('topic_products', { p_include: include, p_exclude: topic.exclude, p_limit: GUIDE_LIMIT });
    let r = await call();
    if (r.error && r.error.code === '57014') r = await call();
    results.push(r);
    if (r.error) break;
  }
  if (results.some((r) => r.error)) {
    console.error('[guides] ürünler çekilemedi:', topic.slug, results.find((r) => r.error)?.error?.message);
    return null;
  }
  const bySlug = new Map<string, GuideProduct>();
  for (const r of results) {
    for (const row of (r.data || []) as any[]) {
      if (!bySlug.has(row.slug)) {
        bySlug.set(row.slug, {
          ...row,
          min_price: Number(row.min_price),
          max_price: Number(row.max_price),
          store_count: Number(row.store_count),
        });
      }
    }
  }
  return Array.from(bySlug.values())
    .sort((a, b) => b.store_count - a.store_count || a.min_price - b.min_price || a.slug.localeCompare(b.slug))
    .slice(0, GUIDE_LIMIT);
});

export function guideStats(products: GuideProduct[]) {
  const stores = new Set(products.map((p) => p.cheapest_store).filter(Boolean));
  const cheapest = products.reduce<GuideProduct | null>((m, p) => (!m || p.min_price < m.min_price ? p : m), null);
  const biggestGap = products
    .filter((p) => p.store_count > 1 && p.max_price > p.min_price)
    .reduce<GuideProduct | null>((m, p) => (!m || p.max_price - p.min_price > m.max_price - m.min_price ? p : m), null);
  const lastUpdate = products.reduce<string | null>((m, p) => (p.last_update && (!m || p.last_update > m) ? p.last_update : m), null);
  const multiStore = products.filter((p) => p.store_count > 1).length;
  return { stores, cheapest, biggestGap, lastUpdate, multiStore };
}

export const trPrice = (n: number) =>
  new Intl.NumberFormat('tr-TR', { maximumFractionDigits: n < 100 ? 2 : 0 }).format(n) + ' TL';

export const monthYear = (d = new Date()) => d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
