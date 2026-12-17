import { supabase } from '@/lib/supabase';

export type FilterCategory = { id: number; name: string; slug: string; hasProducts: boolean; subs: { id: number; name: string; slug: string }[] };
export type FilterBrand = { name: string; count: number };
export type FilterStore = { id: number; name: string; count: number };

/**
 * Liste sayfası filtreleri: ürünü olan kategoriler (ana + alt) ve en çok ürünü olan markalar.
 * Eskiden bütün ürünler (100 bin satır) çekilip sayılıyordu; şimdi kategori başına tek satırlık varlık kontrolü ve
 * mağaza sayısına göre sıralı ilk 1000 üründen marka sayımı yapılıyor (indeksli, hızlı).
 */
export async function getListingFilters(catSlug?: string) {
  const [{ data: cats }, { data: used }] = await Promise.all([
    // Yavaş veritabanında filtre listesi sayfayı bekletmesin: 5 sn'de gelmezse boş geçilir.
    supabase.from('categories').select('id, name, slug, parent_id').abortSignal(AbortSignal.timeout(5000)),
    supabase.from('categories').select('id, products!inner(id)').limit(1, { referencedTable: 'products' }).abortSignal(AbortSignal.timeout(5000)),
  ]);
  const usedIds = new Set((used || []).map((c: any) => c.id));
  const all = (cats || []).filter((c: any) => c.slug && c.name !== 'Piinti Market');

  const categories: FilterCategory[] = all
    .filter((c: any) => c.parent_id === null)
    .map((m: any) => ({
      id: m.id, name: m.name, slug: m.slug, hasProducts: usedIds.has(m.id),
      subs: all.filter((s: any) => s.parent_id === m.id && usedIds.has(s.id)).map((s: any) => ({ id: s.id, name: s.name, slug: s.slug })),
    }))
    .filter((m) => m.hasProducts || m.subs.length > 0);

  const cat = catSlug ? all.find((c: any) => c.slug === catSlug) : undefined;
  // Aynı örnekten mağazalar da sayılır: yalnız bu kategoride ürünü olan, bizi engellememiş mağazalar listelenir.
  let q = supabase.from('products').select('brands!inner(name), product_prices(vendor_id, product_url, vendors(name, blocked_since))').is('canonical_id', null);
  if (cat) q = q.eq('category_id', cat.id);
  const { data: rows } = await q.order('store_count', { ascending: false }).limit(1000).abortSignal(AbortSignal.timeout(5000));
  const counts = new Map<string, number>();
  for (const r of rows || []) {
    const b: any = Array.isArray((r as any).brands) ? (r as any).brands[0] : (r as any).brands;
    if (b?.name) counts.set(b.name, (counts.get(b.name) || 0) + 1);
  }
  const brands: FilterBrand[] = Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 40);

  const storeCounts = new Map<number, FilterStore>();
  for (const r of rows || []) {
    for (const pp of ((r as any).product_prices || []) as any[]) {
      const v = Array.isArray(pp.vendors) ? pp.vendors[0] : pp.vendors;
      if (!v?.name || v.blocked_since || !pp.product_url) continue;
      const s = storeCounts.get(pp.vendor_id) || { id: pp.vendor_id, name: v.name, count: 0 };
      s.count++;
      storeCounts.set(pp.vendor_id, s);
    }
  }
  const stores = Array.from(storeCounts.values()).sort((a, b) => b.count - a.count).slice(0, 30);

  return { categories, brands, stores, categoryName: cat?.name as string | undefined };
}
