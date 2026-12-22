import { NextResponse } from 'next/server';
import { SITE_URL } from '@/lib/routes';
import { getListedBlogs } from '@/app/blog/_lib/data';
import { GUIDE_TOPICS } from '@/lib/guides/topics';
import { getGuideProducts, GUIDE_MIN_PRODUCTS } from '@/lib/guides/data';

export const revalidate = 21600; // rehber sayfalarıyla aynı: her yenilemede bütün rehberlerin ürünleri okunur
export const maxDuration = 60;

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

  // Fiyat rehberleri: yalnızca Google'a açık olanlar (yeterli ürünü olanlar).
  // Aynı anda en çok 3 rehber: hepsi birden veritabanını zaman aşımına düşürüyordu.
  const guides: { t: (typeof GUIDE_TOPICS)[number]; p: Awaited<ReturnType<typeof getGuideProducts>> }[] = [];
  for (let i = 0; i < GUIDE_TOPICS.length; i += 3) {
    guides.push(...await Promise.all(GUIDE_TOPICS.slice(i, i + 3).map(async (t) => ({ t, p: await getGuideProducts(t) }))));
  }
  const guideUrls = guides
    .filter(({ p }) => p && p.length >= GUIDE_MIN_PRODUCTS)
    .map(({ t, p }) => {
      const last = p!.reduce<string | null>((m, x) => (x.last_update && (!m || x.last_update > m) ? x.last_update : m), null);
      return `
  <url>
    <loc>${baseUrl}/en-ucuz/${t.slug}</loc>${last ? `
    <lastmod>${new Date(last).toISOString()}</lastmod>` : ''}
  </url>`;
    }).join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/blog</loc>${latest ? `\n    <lastmod>${new Date(latest).toISOString()}</lastmod>` : ''}
  </url>
  <url>
    <loc>${baseUrl}/en-ucuz</loc>
  </url>${guideUrls}${blogUrls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
