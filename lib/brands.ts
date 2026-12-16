import { supabase } from '@/lib/supabase';
import { generateSeoSlug } from '@/lib/utils';

/**
 * brands tablosunda slug kolonu yok (yalnızca id, name). Marka URL'leri isimden türetilir.
 * İleride brands.slug kolonu eklenirse yalnızca bu dosya değişir.
 */
export function brandSlug(name: string): string {
  return generateSeoSlug(name);
}

/** URL slug'ından markayı bulur. Türkçe karakterler slug'da ASCII'ye döndüğü için ILIKE ile geniş aday çekip slug'ı birebir karşılaştırır. */
export async function findBrandBySlug(slug: string): Promise<{ id: number; ids: number[]; name: string; slug: string } | null> {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;

  // c/g/i/o/s/u harfleri ç/ğ/ı/ö/ş/ü'den gelmiş olabilir: tek karakter joker (_); tire ise boşluk/noktalama: çok karakter joker (%).
  const pattern = slug.replace(/[cgiosu]/g, '_').replace(/-+/g, '%');
  const { data, error } = await supabase
    .from('brands')
    .select('id, name')
    .ilike('name', pattern)
    .limit(50);

  // Veritabanı hatası 404 sayılmaz: hata fırlatılır ki ISR önbellekteki sağlam sayfayı korusun
  // (aksi halde anlık bir zaman aşımı, markanın sayfasını bir saat boyunca 404 olarak önbelleğe alır).
  if (error) throw new Error(`[brands] Marka araması başarısız: ${error.message}`);

  // Aynı marka birden çok kayıtta olabilir ('TP-Link', 'TP-LINK', 'Tp Link'): hepsi aynı slug'a düşer ve birlikte okunur.
  // Tek kayıt seçilince ürünlerin bir kısmı marka sayfasında görünmüyor, kategori+marka linkleri 404 veriyordu (16 Aralık 2026).
  let matches = (data || []).filter((b) => brandSlug(b.name) === slug);

  // Slug'da kaybolan noktalama (ör. "De'Longhi" -> "delonghi") ILIKE desenini kaçırabilir: tüm markalarda ara.
  if (matches.length === 0) {
    for (let from = 0; ; from += 1000) {
      const { data: page } = await supabase.from('brands').select('id, name').order('id').range(from, from + 999);
      if (!page || page.length === 0) break;
      matches = matches.concat(page.filter((b) => brandSlug(b.name) === slug));
      if (page.length < 1000) break;
    }
  }
  if (matches.length === 0) return null;

  // Ad ve gece özeti (listing_stats, kayıt başına) için en çok ürünü olan kayıt esas alınır.
  let main = matches[0];
  if (matches.length > 1) {
    const counts = await Promise.all(matches.map((b) =>
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('brand_id', b.id).is('canonical_id', null)));
    let best = -1;
    matches.forEach((b, i) => { const c = counts[i].count ?? 0; if (c > best) { best = c; main = b; } });
  }
  return { id: main.id, ids: matches.map((b) => b.id), name: main.name, slug };
}
