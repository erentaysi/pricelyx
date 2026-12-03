import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';
import { PRODUCT_SITEMAP_PAGE_SIZE } from '@/lib/sitemap';

export const dynamic = 'force-dynamic';

/**
 * /products-sitemap.xml?page=N → N. parça (1'den başlar, parametre yoksa 1).
 * Eskiden ~45.000 ürünü tek dosyada veriyordu: dosya Vercel'in 4,5 MB yanıt sınırını aşıp 413 dönüyor,
 * Google'a hiç ürün bildirilmiyordu (2026-12-03). Parça listesi sitemap.xml'de.
 * Veritabanı hatasında yarım/boş harita yerine 503 döner: Google eksik listeyle sayfaları düşürmez, sonra tekrar dener.
 */
export async function GET(request: Request) {
  const page = Math.max(1, Math.floor(Number(new URL(request.url).searchParams.get('page') || '1')) || 1);
  const { data, error } = await supabaseAdmin.rpc('sitemap_products', {
    p_offset: (page - 1) * PRODUCT_SITEMAP_PAGE_SIZE,
    p_limit: PRODUCT_SITEMAP_PAGE_SIZE,
  });
  if (error || !Array.isArray(data)) {
    console.error('[products-sitemap] ürünler çekilemedi:', error?.message);
    return new NextResponse('Geçici hata', { status: 503, headers: { 'Retry-After': '3600', 'Cache-Control': 'no-store' } });
  }

  const urls = data
    .filter((p: any) => p.slug)
    .map((p: any) => `<url><loc>${SITE_URL}/urunler/${encodeURI(p.slug)}</loc>${p.lastmod ? `<lastmod>${new Date(p.lastmod).toISOString()}</lastmod>` : ''}</url>`)
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      // CDN'de 6 saat tutulur: her Google isteği veritabanına gitmez
      'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400',
    },
  });
}
