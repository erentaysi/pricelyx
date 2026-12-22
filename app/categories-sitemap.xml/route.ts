import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';
import { getStores } from '@/lib/stores';

export const revalidate = 3600;

export async function GET() {
  const baseUrl = SITE_URL;
  
  const { data: categories } = await supabase
    .from('categories')
    // Yalnızca fiyatlı ürünü olan kategoriler: boş ya da fiyatsız kategori sayfası Google'a gösterilmez.
    .select('slug, products!inner(id)')
    .not('slug', 'is', null)
    .gt('products.store_count', 0)
    .is('products.canonical_id', null) // kategori dizini yalnız ana ürünleri kapsar
    .limit(1, { foreignTable: 'products' });

  // Mağaza sayfaları (/magaza/...) da burada. Okunamazsa kategoriler yine de verilir.
  const stores = await getStores().catch(() => []);

  // Fiyatlar her gün yenilenir. lastmod yokken Google sayfaları Ağustos'tan beri (eski noindex hâliyle) okumamıştı.
  const lastmod = new Date().toISOString().slice(0, 10);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${(categories || []).map((cat) => `
  <url>
    <loc>${baseUrl}/kategori/${cat.slug}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>`).join('')}
  ${stores.length ? ['', ...stores.map((s) => `/${s.slug}`)].map((path) => `
  <url>
    <loc>${baseUrl}/magaza${path}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`).join('') : ''}
  <url>
    <loc>${baseUrl}/brosurler</loc>
  </url>
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
