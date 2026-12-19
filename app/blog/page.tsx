import Link from 'next/link';
import { ListingHeader } from '@/app/components/Listing';
import Image from 'next/image';
import { Metadata } from 'next';
import { ArrowRight, Calendar } from 'lucide-react';
import { SITE_URL, routes } from '@/lib/routes';
import { supabase } from '@/lib/supabase';
import { getListedBlogs, blogUrl, jsonLd, plainExcerpt, BLOG_FALLBACK_IMAGE, PUBLISHER_LOGO } from './_lib/data';
import { TOPICS } from './_lib/links';
import { GUIDE_TOPICS } from '@/lib/guides/topics';

export const revalidate = 3600; // ISR: yeni yazılar en geç 1 saatte görünür
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

const TITLE = 'Blog ve Alışveriş Rehberi';
const DESCRIPTION =
  'Süpürge, kulaklık, laptop ve daha fazlası için satın alma rehberleri, fiyat analizleri ve indirim incelemeleri. Almadan önce okuyun, fiyatları karşılaştırın.';
const URL = `${SITE_URL}/blog`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, siteName: 'Piinti', locale: 'tr_TR', type: 'website' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

export default async function BlogIndexPage() {
  const blogs = await getListedBlogs();

  // Rehberlerden kategori sayfalarına geçiş: ürünü olan kategoriler
  const topicSlugs = Array.from(new Set(TOPICS.map((t) => t.categorySlug)));
  const { data: cats } = await supabase.from('categories').select('name, slug').in('slug', topicSlugs);
  const categories = topicSlugs.map((s) => (cats || []).find((c) => c.slug === s)).filter((c): c is { name: string; slug: string } => !!c);

  const blogLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${URL}#blog`,
    url: URL,
    name: 'Piinti Blog',
    description: DESCRIPTION,
    inLanguage: 'tr-TR',
    publisher: { '@type': 'Organization', name: 'Piinti', url: SITE_URL, logo: { '@type': 'ImageObject', url: PUBLISHER_LOGO } },
    blogPost: blogs.map((b) => ({
      '@type': 'BlogPosting',
      headline: b.title.slice(0, 110),
      url: blogUrl(b.slug),
      datePublished: b.published_at || b.created_at,
      image: b.image_url || BLOG_FALLBACK_IMAGE,
    })),
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: URL },
    ],
  };

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([blogLd, breadcrumbLd]) }} />
      <ListingHeader
        crumbs={[{ name: 'Ana Sayfa', href: '/' }, { name: 'Blog' }]}
        title="Alışveriş rehberi"
        description="Doğru ürünü seçmenize ve fazla ödememenize yardımcı olan rehberler ve karşılaştırmalar."
      />
      <div className="container mx-auto px-4 pt-4">
        {categories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap mb-4" aria-label="Kategoriler">
            {categories.map((c) => (
              <Link key={c.slug} prefetch={false} href={routes.category(c.slug)} className="shrink-0 h-9 px-3 inline-flex items-center rounded-full bg-white border border-slate-300 text-sm text-slate-700 hover:border-primary hover:text-primary transition-colors whitespace-nowrap">
                {c.name} fiyatları
              </Link>
            ))}
          </div>
        )}

        <section aria-label="Fiyat rehberleri" className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 mb-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-base md:text-lg font-bold text-slate-900">Güncel fiyat rehberleri</h2>
            <Link href="/en-ucuz" className="text-sm font-semibold text-primary inline-flex items-center gap-1">Tümü <ArrowRight className="w-4 h-4" /></Link>
          </div>
          <div className="flex gap-2 overflow-x-auto hide-scrollbar -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
            {GUIDE_TOPICS.map((t) => (
              <Link key={t.slug} prefetch={false} href={`/en-ucuz/${t.slug}`} className="shrink-0 whitespace-nowrap h-9 px-3 inline-flex items-center rounded-full bg-slate-50 border border-slate-200 text-sm text-slate-700 hover:border-primary hover:text-primary transition-colors">
                En ucuz {t.name.toLocaleLowerCase('tr-TR')}
              </Link>
            ))}
          </div>
        </section>

        {blogs.length === 0 && (
          <p className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-600">
            Yeni yazılar hazırlanıyor. Şimdilik yukarıdaki fiyat rehberlerinden güncel en ucuz ürünlere bakabilirsiniz.
          </p>
        )}

        {/* Blog Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
          {blogs.map((blog) => (
            <Link
              key={blog.slug}
              prefetch={false} href={`/blog/${blog.slug}`}
              className="group bg-white rounded-xl overflow-hidden border border-slate-200 hover:border-primary transition-colors flex flex-col"
            >
              <div className="aspect-[16/10] relative overflow-hidden bg-slate-100">
                <Image
                  src={blog.image_url || BLOG_FALLBACK_IMAGE}
                  alt={blog.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover"
                />
              </div>

              <div className="p-4 flex flex-col flex-grow">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-2">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <time dateTime={blog.published_at || undefined}>
                    {blog.published_at && new Date(blog.published_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })}
                  </time>
                </div>
                <h2 className="text-base md:text-lg font-bold text-slate-900 mb-2 line-clamp-2 group-hover:text-primary transition-colors">{blog.title}</h2>
                <p className="text-sm text-slate-600 line-clamp-3 mb-4 flex-grow">{plainExcerpt(blog, 180)}</p>
                <div className="flex items-center gap-1 text-primary font-semibold text-sm mt-auto">
                  Devamını oku <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
