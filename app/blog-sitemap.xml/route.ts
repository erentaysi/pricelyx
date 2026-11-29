import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { SITE_URL } from '@/lib/routes';

export const revalidate = 3600;

export async function GET() {
  const baseUrl = SITE_URL;
  
  const { data: blogs } = await supabase
    .from('blogs')
    .select('slug, published_at, created_at')
    .not('slug', 'is', null);

  const blogUrls = (blogs || []).map((blog) => {
    const lastMod = new Date(blog.published_at || blog.created_at || new Date()).toISOString();
    return `
  <url>
    <loc>${baseUrl}/blog/${blog.slug}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
  }).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/blog</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>${blogUrls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
