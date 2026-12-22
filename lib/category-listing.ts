import { supabase } from '@/lib/supabase';
import { withTimeoutRetry } from '@/lib/db-retry';
import { CATEGORY_PAGE_SIZE, pageCount } from '@/lib/pagination';

export type ListingCategory = { id: number; name: string; slug: string; parent_id: number | null };

export async function getCategory(slug: string): Promise<ListingCategory | null> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, parent_id')
    .eq('slug', slug)
    .maybeSingle();
  // Veritabanı hatası 404 değildir: fırlatılır ki ISR önceki sağlam sayfayı göstermeye devam etsin.
  if (error) throw new Error(`[kategori] Kategori okunamadı (${slug}): ${error.message}`);
  return data as ListingCategory | null;
}

/**
 * Kategorinin kaç sayfası var? Yalnız güncel fiyatı olan ürünler sayılır; fiyatsızlar sıralamanın sonunda
 * olduğu için 2. ve sonraki sayfalara girmez.
 */
export async function getCategoryPageCount(category: ListingCategory): Promise<number> {
  const { count, error } = await withTimeoutRetry(() => supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', category.id)
    .is('canonical_id', null)
    .gt('store_count', 0));
  if (error || count === null) throw new Error(`[kategori] Ürün sayısı okunamadı (${category.slug}): ${error?.message}`);
  return pageCount(count);
}

/**
 * Ana kategori: alt kategorileri ve onlarda en çok mağazada karşılaştırılan ürünler. Eskiden "Elektronik" sayfası yalnız
 * doğrudan kendisine bağlı ürünleri gösteriyor, laptop/kulaklık/süpürge hiç görünmüyordu (22 Aralık 2026).
 * Sayfalama değişmedi: alt kategorinin ürünleri kendi sayfalarında listelenir, aynı ürün iki yerde sayfalanmaz.
 */
export async function getSubcategoryHighlights(category: ListingCategory, limit = 20): Promise<{ subs: { name: string; slug: string }[]; products: any[] }> {
  if (category.parent_id !== null) return { subs: [], products: [] };
  const { data: subs } = await supabase.from('categories').select('id, name, slug, products!inner(id)')
    .eq('parent_id', category.id).is('products.canonical_id', null).gt('products.store_count', 0)
    .limit(1, { referencedTable: 'products' }).order('name');
  if (!subs?.length) return { subs: [], products: [] };
  const { data: products } = await supabase
    .from('products')
    .select(`
      id, title, slug, image_url, rating, reviews_count,
      brands (name),
      product_prices (price, last_updated_at, updated_at, vendors(name, blocked_since))
    `)
    .in('category_id', subs.map((s) => s.id))
    .is('canonical_id', null)
    .gte('store_count', 2)
    .neq('product_prices.product_url', '')
    .order('store_count', { ascending: false })
    .order('best_price', { ascending: true })
    .limit(limit);
  return { subs: subs.map((s) => ({ name: s.name, slug: s.slug })), products: products || [] };
}

/**
 * Bir sayfanın ürünleri. İki adım: önce sıradaki kimlikler, sonra yalnız onların fiyatları.
 * Tek sorguda OFFSET, atlanan binlerce ürünün fiyatlarını da okuyabiliyor.
 */
export async function getCategoryProducts(category: ListingCategory, page: number): Promise<any[]> {
  const from = (page - 1) * CATEGORY_PAGE_SIZE;
  const { data: rows, error } = await withTimeoutRetry(() => supabase
    .from('products')
    .select('id')
    .eq('category_id', category.id)
    .is('canonical_id', null) // kopya (birleştirilmiş) ürünler listelenmez
    .order('store_count', { ascending: false }) // önce çok mağazada güncel fiyatı olanlar
    .order('best_price', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true }) // eşitlikte sıra sabit kalsın: ürün iki sayfada çıkmasın, arada kaybolmasın
    .range(from, from + CATEGORY_PAGE_SIZE - 1));
  if (error) throw new Error(`[kategori] Ürün sırası okunamadı (${category.slug} s.${page}): ${error.message}`);
  if (!rows || rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const { data: products, error: prodError } = await withTimeoutRetry(() => supabase
    .from('products')
    .select(`
      id, title, slug, image_url, rating, reviews_count,
      brands (name),
      product_prices (price, last_updated_at, updated_at, vendors(name, blocked_since))
    `)
    .in('id', ids)
    .neq('product_prices.product_url', '')); // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
  if (prodError) throw new Error(`[kategori] Ürünler okunamadı (${category.slug} s.${page}): ${prodError.message}`);

  const byId = new Map((products || []).map((p: any) => [p.id, p]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}
