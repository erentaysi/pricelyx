import { NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/routes';
import { getListedBlogs } from '@/app/blog/_lib/data';

export const revalidate = 3600;

// Yalnızca indexlenebilir, çift olmayan yazılar listelenir (bkz. app/blog/_lib/quality.ts).
export async function GET() {
  const baseUrl = SITE_URL;
  const blogs = await getListedBlogs();

  const latest = blogs.reduce<string | null>((max, b) => {
    const d = b.published_at || b.created_at;
    return d && (!max || d > max) ? d : max;
  }, null);

  const blogUrls = blogs.map((blog) => {
    const lastMod = new Date(blog.published_at || blog.created_at || Date.now()).toISOString();
    return `
  <url>
    <loc>${baseUrl}/blog/${blog.slug}</loc>
    <lastmod>${lastMod}</lastmod>
  </url>`;
  }).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/blog</loc>${latest ? `\n    <lastmod>${new Date(latest).toISOString()}</lastmod>` : ''}
  </url>${blogUrls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
