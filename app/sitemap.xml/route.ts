import { NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/routes';
import { supabaseAdmin } from '@/lib/supabase';
import { PRODUCT_SITEMAP_PAGE_SIZE } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

export async function GET() {
  const baseUrl = SITE_URL;

  // Ürün haritası parça parça (bkz. products-sitemap.xml). Sayım alınamazsa 503: eksik indeks verilmez.
  const { data: count, error } = await supabaseAdmin.rpc('sitemap_products_count');
  if (error || typeof count !== 'number') {
    console.error('[sitemap] ürün sayısı alınamadı:', error?.message);
    return new NextResponse('Geçici hata', { status: 503, headers: { 'Retry-After': '3600', 'Cache-Control': 'no-store' } });
  }
  const productPages = Math.max(1, Math.ceil(count / PRODUCT_SITEMAP_PAGE_SIZE));

  const sitemaps = [
    ...Array.from({ length: productPages }, (_, i) => `${baseUrl}/products-sitemap.xml?page=${i + 1}`),
    `${baseUrl}/categories-sitemap.xml`,
    `${baseUrl}/brands-sitemap.xml`,
    `${baseUrl}/blog-sitemap.xml`,
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps.map((url) => `<sitemap><loc>${url.replace(/&/g, '&amp;')}</loc></sitemap>`).join('\n')}
</sitemapindex>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400',
    },
  });
}
