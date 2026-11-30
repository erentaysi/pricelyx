import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';

// Build anında bir kez üretilip donmasın: saatte bir yenilensin.
export const revalidate = 3600;

const PAGE_SIZE = 1000; // PostgREST varsayılan satır limiti

export async function GET() {
  // Yalnızca en az bir fiyatı olan (içeriği dolu) ürün sayfalarını listele.
  const products: { slug: string; lastmod: string | null }[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('products')
      .select('slug, updated_at, created_at, product_prices!inner(id)')
      .not('slug', 'is', null)
      .is('canonical_id', null) // kopya ürünler ana ürüne yönlenir, sitemap'e girmez
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error('[products-sitemap] Ürünler çekilemedi:', error.message);
      break;
    }
    if (!data || data.length === 0) break;
    products.push(...data.map((p: any) => ({ slug: p.slug, lastmod: p.updated_at || p.created_at })));
    if (data.length < PAGE_SIZE || products.length >= 45000) break; // sitemap başına 50.000 URL sınırı
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${products.map((product) => `
  <url>
    <loc>${SITE_URL}/urunler/${product.slug}</loc>
    <lastmod>${product.lastmod ? new Date(product.lastmod).toISOString() : new Date().toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>`).join('')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate'
    }
  });
}
