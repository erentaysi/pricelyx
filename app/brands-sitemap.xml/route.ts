import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';
import { brandSlug } from '@/lib/brands';

export const revalidate = 3600;

// Marka sayfası en az bu kadar güncel fiyatlı ürün gösteriyorsa dizine açılır (sayfadaki noindex kuralıyla aynı).
const BRAND_MIN_LIVE = 3;

export async function GET() {
  // brands tablosunda slug kolonu yok: URL isimden türetilir. Yalnızca dolu markalar (zayıf sayfa yok).
  const slugs = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.rpc('sitemap_brands', { p_min: BRAND_MIN_LIVE }).range(from, from + 999);
    if (error) {
      console.error('[brands-sitemap] Markalar çekilemedi:', error.message);
      break;
    }
    if (!data || data.length === 0) break;
    data.forEach((b: { name: string | null }) => {
      const s = b.name ? brandSlug(b.name) : '';
      if (s) slugs.add(s);
    });
    if (data.length < 1000) break;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${Array.from(slugs).map((slug) => `
  <url>
    <loc>${SITE_URL}/marka/${slug}</loc>
    <changefreq>weekly</changefreq>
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
