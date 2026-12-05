import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import { ArrowRight, Calendar, BookOpen, ChevronRight } from 'lucide-react';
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
    <main className="min-h-screen bg-slate-50 pt-24 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([blogLd, breadcrumbLd]) }} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-8">
          <Link href="/" className="hover:text-slate-700 transition-colors">Ana Sayfa</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-slate-600" aria-current="page">Blog</span>
        </nav>

        {/* Başlık Alanı */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-100 text-emerald-700 font-bold text-sm mb-6">
            <BookOpen className="w-4 h-4" /> REHBER & İNCELEME
          </div>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 mb-6 tracking-tight">Alışveriş Rehberi</h1>
          <p className="text-lg md:text-xl text-slate-600 font-medium">
            Paranızı çöpe atmamak için en doğru ürünleri seçmenize yardımcı olacak rehberlerimizi inceleyin.
          </p>
        </div>

        {categories.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 mb-16" aria-label="Kategoriler">
            {categories.map((c) => (
              <Link key={c.slug} href={routes.category(c.slug)} className="px-4 py-2 rounded-full bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:border-primary hover:text-primary transition-colors">
                {c.name} fiyatları
              </Link>
            ))}
          </div>
        )}

        <section aria-label="Fiyat rehberleri" className="bg-white rounded-3xl border border-slate-100 p-6 md:p-8 mb-16">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-2xl font-black text-slate-900">Güncel fiyat rehberleri</h2>
            <Link href="/en-ucuz" className="text-sm font-bold text-primary inline-flex items-center gap-1">Tümü <ArrowRight className="w-4 h-4" /></Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {GUIDE_TOPICS.map((t) => (
              <Link key={t.slug} href={`/en-ucuz/${t.slug}`} className="px-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-sm font-bold text-slate-700 hover:border-primary hover:text-primary transition-colors">
                En ucuz {t.name.toLocaleLowerCase('tr-TR')}
              </Link>
            ))}
          </div>
        </section>

        {/* Blog Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {blogs.map((blog) => (
            <Link
              key={blog.slug}
              href={`/blog/${blog.slug}`}
              className="group bg-white rounded-3xl overflow-hidden shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 flex flex-col"
            >
              <div className="aspect-[16/10] relative overflow-hidden bg-slate-100">
                <Image
                  src={blog.image_url || BLOG_FALLBACK_IMAGE}
                  alt={blog.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>

              <div className="p-6 md:p-8 flex flex-col flex-grow">
                <div className="flex items-center gap-2 text-slate-400 text-sm font-medium mb-4">
                  <Calendar className="w-4 h-4" />
                  <time dateTime={blog.published_at || undefined}>
                    {blog.published_at && new Date(blog.published_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </time>
                </div>
                <h2 className="text-2xl font-black text-slate-900 mb-4 line-clamp-2 group-hover:text-primary transition-colors">{blog.title}</h2>
                <p className="text-slate-600 line-clamp-3 mb-8 flex-grow">{plainExcerpt(blog, 180)}</p>
                <div className="flex items-center gap-2 text-primary font-bold text-sm uppercase tracking-widest mt-auto group-hover:gap-4 transition-all">
                  Devamını Oku <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
