import type { SupabaseClient } from '@supabase/supabase-js';

const MIN_IMPRESSIONS = 5;
const MIN_POSITION = 4; // ilk 3'tekinin yardıma ihtiyacı yok
const MAX_POSITION = 20;

type Page = { impressions: number; position: number };

/** İç linkle desteklenecek sayfalar: Google'da 4-20. sırada görünen, yani ilk sayfaya yakın ürünler. */
export function nearFirstPage(pages: Map<string, Page>): [string, Page][] {
  return Array.from(pages).filter(([, p]) => p.impressions >= MIN_IMPRESSIONS && p.position >= MIN_POSITION && p.position <= MAX_POSITION);
}

/**
 * searched_products tablosunu yeniler (ürün ve kategori sayfalarındaki "çok aranan" linkleri).
 * Birleştirilmiş ürünün gösterimi ana ürüne yazılır; fiyatı olmayan ürün alınmaz.
 */
export async function refreshSearchedProducts(db: SupabaseClient, pages: Map<string, Page>, now = new Date()): Promise<number> {
  const wanted = nearFirstPage(pages);
  if (!wanted.length) return 0; // Google cevabı boşsa eldeki liste korunur
  const FIELDS = 'id, slug, canonical_id, category_id, best_price';
  const read = async (column: 'slug' | 'id', values: string[]) => {
    const rows: any[] = [];
    for (let i = 0; i < values.length; i += 80) {
      const { data, error } = await db.from('products').select(FIELDS).in(column, values.slice(i, i + 80));
      if (error) throw new Error(`searched_products: ${error.message}`);
      rows.push(...(data || []));
    }
    return rows;
  };
  const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
  const bySlug = new Map((await read('slug', wanted.map(([s]) => decode(s)))).map((r) => [r.slug, r]));
  const parentIds = Array.from(new Set(Array.from(bySlug.values()).map((r) => r.canonical_id).filter(Boolean)));
  const parents = new Map((await read('id', parentIds)).map((r) => [r.id, r]));

  const rows = new Map<string, { product_id: string; category_id: number | null; impressions: number; position: number; updated_at: string }>();
  for (const [slug, page] of wanted) {
    const hit = bySlug.get(decode(slug));
    const p = hit?.canonical_id ? parents.get(hit.canonical_id) : hit;
    if (!p || p.canonical_id || !(Number(p.best_price) > 0)) continue;
    const prev = rows.get(p.id);
    rows.set(p.id, {
      product_id: p.id, category_id: p.category_id, impressions: page.impressions + (prev?.impressions || 0),
      position: Math.round(Math.min(page.position, prev?.position ?? 99) * 10) / 10, updated_at: now.toISOString(),
    });
  }
  const list = Array.from(rows.values());
  for (let i = 0; i < list.length; i += 500) {
    const { error } = await db.from('searched_products').upsert(list.slice(i, i + 500));
    if (error) throw new Error(`searched_products: ${error.message}`);
  }
  if (list.length) await db.from('searched_products').delete().lt('updated_at', now.toISOString());
  return list.length;
}
