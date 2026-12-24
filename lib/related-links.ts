import { supabase } from '@/lib/supabase';
import { isAccessoryTitle } from '@/lib/matching/product-matching';

export type ProductLink = { title: string; slug: string };

const SEARCHED = 5;
const RING = 6;

/** Listeden, ürüne göre değişen ama hep aynı kalan bir dilim: linkler tek birkaç ürüne yığılmaz. */
export function rotate<T>(list: T[], key: string, count: number): T[] {
  if (list.length <= count) return list;
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: count }, (_, i) => list[(h + i) % list.length]);
}

/** Aynı kategoride/markada id sırasıyla sonraki ürünler; sona gelince baştan. Böylece her ürün sayfası link alır. */
async function ring(column: 'category_id' | 'brand_id', value: number | null, id: string): Promise<ProductLink[]> {
  if (value == null) return [];
  const base = () => supabase.from('products').select('title, slug').eq(column, value)
    .is('canonical_id', null).not('best_price', 'is', null).not('slug', 'is', null).order('id').limit(RING);
  const { data } = await base().gt('id', id);
  if ((data || []).length === RING) return data as ProductLink[];
  const { data: first } = await base().lt('id', id);
  return [...(data || []), ...(first || [])].slice(0, RING) as ProductLink[];
}

/** Kategorinin Google'da ilk sayfaya yakın ürünleri (searched_products), en çok görünenden aza. */
export async function searchedLinks(categoryId: number | null, limit: number): Promise<ProductLink[]> {
  if (categoryId == null) return [];
  const { data } = await supabase.from('searched_products')
    .select('impressions, products!inner(title, slug, canonical_id, best_price)')
    .eq('category_id', categoryId).is('products.canonical_id', null).not('products.best_price', 'is', null)
    .order('impressions', { ascending: false }).limit(limit);
  return (data || []).map((r: any) => (Array.isArray(r.products) ? r.products[0] : r.products)).filter((p: any) => p?.slug);
}

/** Ürün sayfasının altındaki linkler: çok arananlardan bir dilim + aynı kategori ve markadan komşular. */
export async function relatedLinks(product: { id: string; slug: string; title: string; category_id: number | null; brand_id: number | null }): Promise<ProductLink[]> {
  const [searched, brand, category] = await Promise.all([
    searchedLinks(product.category_id, 60),
    ring('brand_id', product.brand_id, product.id),
    ring('category_id', product.category_id, product.id),
  ]);
  const seen = new Set([product.slug]);
  const accessoryPage = isAccessoryTitle(product.title);
  return [...rotate(searched.filter((p) => p.slug !== product.slug), product.id, SEARCHED), ...brand, ...category].filter((p) => {
    if (seen.has(p.slug) || (!accessoryPage && isAccessoryTitle(p.title))) return false; // telefon sayfasında kılıf "benzer model" değildir
    seen.add(p.slug);
    return true;
  });
}
