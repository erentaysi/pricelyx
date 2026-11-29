import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';

export const revalidate = 3600;

export async function GET() {
  const baseUrl = SITE_URL;
  
  const { data: categories } = await supabase
    .from('categories')
    // Yalnızca ürünü olan kategoriler: boş kategori sayfası 404 döner, sitemap'te olmamalı.
    .select('slug, products!inner(id)')
    .not('slug', 'is', null)
    .limit(1, { foreignTable: 'products' });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${(categories || []).map((cat) => `
  <url>
    <loc>${baseUrl}/kategori/${cat.slug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>`).join('')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
