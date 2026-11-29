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
export async function findBrandBySlug(slug: string): Promise<{ id: number; name: string; slug: string } | null> {
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return null;

  // c/g/i/o/s/u harfleri ç/ğ/ı/ö/ş/ü'den gelmiş olabilir: tek karakter joker (_); tire ise boşluk/noktalama: çok karakter joker (%).
  const pattern = slug.replace(/[cgiosu]/g, '_').replace(/-+/g, '%');
  const { data, error } = await supabase
    .from('brands')
    .select('id, name')
    .ilike('name', pattern)
    .limit(50);

  if (error) {
    console.error('[brands] Marka araması başarısız:', error.message);
    return null;
  }

  let match = (data || []).find((b) => brandSlug(b.name) === slug);

  // Slug'da kaybolan noktalama (ör. "De'Longhi" -> "delonghi") ILIKE desenini kaçırabilir: tüm markalarda ara.
  if (!match) {
    for (let from = 0; !match; from += 1000) {
      const { data: page } = await supabase.from('brands').select('id, name').order('id').range(from, from + 999);
      if (!page || page.length === 0) break;
      match = page.find((b) => brandSlug(b.name) === slug);
      if (page.length < 1000) break;
    }
  }

  return match ? { id: match.id, name: match.name, slug } : null;
}
