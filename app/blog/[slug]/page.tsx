import { notFound } from 'next/navigation';
import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Link from 'next/link';
import { ChevronRight, Calendar, ArrowLeft, ArrowRight, Tag, Store } from 'lucide-react';
import { Metadata } from 'next';
import { SITE_URL } from '@/lib/routes';
import { getBlogBySlug, getListedBlogs, blogUrl, jsonLd, plainExcerpt, BLOG_FALLBACK_IMAGE, PUBLISHER_LOGO } from '../_lib/data';
import { isIndexableBlog, canonicalSlugFor, stripLeadingH1, wordCount } from '../_lib/quality';
import { getBlogLinks, detectTopics } from '../_lib/links';

export const revalidate = 3600;
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar
// generateStaticParams olmadan Next 14 bu dinamik rotayı her istekte render eder (revalidate yok sayılır).
// Boş liste: sayfa ilk istekte üretilir, sonra ISR ile önbellekten servis edilir.
export async function generateStaticParams() {
  return [];
}

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

const formatPrice = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n);

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const blog = await getBlogBySlug(params.slug);
  if (!blog) return { title: 'Yazı Bulunamadı', robots: { index: false, follow: true } };

  const indexable = isIndexableBlog(blog.content, blog.slug);
  const url = blogUrl(blog.slug);
  const description = plainExcerpt(blog);
  const image = blog.image_url || BLOG_FALLBACK_IMAGE;

  return {
    title: blog.title, // "| Piinti" eki layout şablonundan gelir
    description,
    alternates: { canonical: url },
    robots: indexable ? undefined : { index: false, follow: true },
    openGraph: {
      title: blog.title,
      description,
      url,
      siteName: 'Piinti',
      locale: 'tr_TR',
      type: 'article',
      publishedTime: blog.published_at || undefined,
      images: [{ url: image, alt: blog.title }],
    },
    twitter: { card: 'summary_large_image', title: blog.title, description, images: [image] },
  };
}

export default async function BlogDetailPage({ params }: { params: { slug: string } }) {
  const blog = await getBlogBySlug(params.slug);
  if (!blog) notFound();

  const content = stripLeadingH1(blog.content || '');
  const url = blogUrl(blog.slug);
  const image = blog.image_url || BLOG_FALLBACK_IMAGE;
  const published = blog.published_at || blog.created_at;

  const [links, listed] = await Promise.all([getBlogLinks(blog.title, content), getListedBlogs()]);

  // İlgili yazılar: ortak konu sayısına göre, eşitlikte en yeni
  const ownTopics = new Set(detectTopics(`${blog.title}\n${content}`).map((t) => t.label));
  const canonicalSlug = canonicalSlugFor(blog.slug);
  const related = listed
    .filter((b) => b.slug !== blog.slug && b.slug !== canonicalSlug)
    .map((b) => ({ b, score: detectTopics(`${b.title}\n${b.content || ''}`).filter((t) => ownTopics.has(t.label)).length }))
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map((x) => x.b);

  const hasOldPrice = /\d[\d.,]*\s*TL/.test(content);

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    headline: blog.title.slice(0, 110),
    description: plainExcerpt(blog),
    image: [image],
    datePublished: published,
    dateModified: published, // tabloda updated_at yok
    inLanguage: 'tr-TR',
    wordCount: wordCount(content),
    ...(links.topics.length ? { keywords: links.topics.join(', ') } : {}),
    author: { '@type': 'Organization', name: 'Piinti', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Piinti',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: PUBLISHER_LOGO },
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: blog.title, item: url },
    ],
  };

  return (
    <main className="min-h-screen bg-white pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([articleLd, breadcrumbLd]) }} />

      {/* Blog Hero Image */}
      <div className="w-full h-[40vh] md:h-[60vh] relative bg-slate-900">
        <Image src={image} alt={blog.title} fill priority className="object-cover opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent" />
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-32 relative z-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-200 mb-8 drop-shadow-md">
          <Link href="/" className="hover:text-white transition-colors">Ana Sayfa</Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
          <ChevronRight className="w-3 h-3 shrink-0" />
          <span className="text-white/70 line-clamp-1" aria-current="page">{blog.title}</span>
        </nav>

        <article className="bg-white rounded-[2rem] md:rounded-[3rem] p-6 md:p-16 shadow-2xl shadow-slate-200/50 border border-slate-100">
          <header className="mb-12 border-b border-slate-100 pb-12 text-center">
            <div className="inline-flex items-center gap-2 text-primary font-bold text-sm bg-primary/10 px-4 py-2 rounded-full mb-6 uppercase tracking-widest">
              <Calendar className="w-4 h-4" />
              <time dateTime={published || undefined}>{formatDate(published)}</time>
            </div>
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-tight mb-6">
              {blog.title}
            </h1>
            {blog.excerpt && (
              <p className="text-lg md:text-xl text-slate-500 font-medium leading-relaxed max-w-2xl mx-auto">{blog.excerpt}</p>
            )}
          </header>

          {hasOldPrice && (
            <p className="mb-10 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm px-5 py-4">
              Yazıdaki fiyatlar {formatDate(published)} tarihindeki fiyatlardır. Güncel fiyatlar için aşağıdaki ürün sayfalarına bakın.
            </p>
          )}

          <div className="prose prose-slate prose-lg md:prose-xl max-w-none prose-headings:font-black prose-headings:tracking-tight prose-a:text-primary hover:prose-a:text-primary/80 prose-img:rounded-3xl prose-img:shadow-xl">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // Sayfada tek H1 olsun: içerikteki H1'ler H2'ye iner
                h1: ({ node, ...props }) => <h2 className="text-3xl font-black text-slate-900 mt-16 mb-6" {...props} />,
                h2: ({ node, ...props }) => <h2 className="text-3xl font-black text-slate-900 mt-16 mb-6" {...props} />,
                h3: ({ node, ...props }) => <h3 className="text-2xl font-bold text-slate-800 mt-12 mb-4" {...props} />,
                p: ({ node, ...props }) => <p className="text-slate-600 leading-loose mb-8 text-lg" {...props} />,
                ul: ({ node, ...props }) => <ul className="list-disc pl-6 text-slate-600 mb-8 space-y-3" {...props} />,
                li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
                a: ({ node, ...props }) => <a className="text-primary font-bold underline decoration-2 underline-offset-4" {...props} />,
                strong: ({ node, ...props }) => <strong className="font-black text-slate-900" {...props} />,
                blockquote: ({ node, ...props }) => <blockquote className="border-l-4 border-primary pl-6 py-2 my-8 text-slate-500 italic font-medium bg-slate-50 rounded-r-xl" {...props} />,
              }}
            >
              {content}
            </ReactMarkdown>
          </div>

          {/* Otomatik iç linkler: ürün / kategori / marka */}
          {(links.products.length > 0 || links.categories.length > 0 || links.brands.length > 0) && (
            <section aria-labelledby="fiyat-karsilastir" className="mt-16 pt-12 border-t border-slate-100">
              <h2 id="fiyat-karsilastir" className="text-2xl md:text-3xl font-black text-slate-900 mb-2">Güncel fiyatları karşılaştır</h2>
              <p className="text-slate-500 mb-8">Bu yazıyla ilgili ürünlerin mağaza fiyatlarını Piinti&apos;de yan yana görün.</p>

              {links.products.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                  {links.products.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} className="group flex gap-4 items-center p-4 rounded-2xl border border-slate-200 hover:border-primary hover:shadow-lg transition-all h-full">
                        <div className="w-20 h-20 shrink-0 rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.imageUrl} alt={p.title} loading="lazy" className="w-full h-full object-contain" />
                          ) : (
                            <Tag className="w-6 h-6 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {p.brand && <span className="text-[10px] font-black text-primary uppercase tracking-widest">{p.brand}</span>}
                          <p className="text-sm font-bold text-slate-800 line-clamp-2 group-hover:text-primary">{p.title}</p>
                          <p className="text-sm text-slate-500 mt-1">
                            {p.minPrice ? <>En düşük <strong className="text-slate-900">{formatPrice(p.minPrice)}</strong></> : 'Fiyatları gör'}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-3">
                {links.categories.map((c) => (
                  <Link key={c.href} href={c.href} className="inline-flex items-center gap-2 bg-primary text-white px-5 py-3 rounded-xl font-bold text-sm hover:bg-primary/90 transition-colors">
                    {c.name} fiyatları <ArrowRight className="w-4 h-4" />
                  </Link>
                ))}
                {links.brands.map((b) => (
                  <Link key={b.href} href={b.href} className="inline-flex items-center gap-2 bg-slate-100 text-slate-700 px-5 py-3 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors">
                    <Store className="w-4 h-4" /> {b.name} ürünleri
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>

        {related.length > 0 && (
          <section aria-labelledby="ilgili-yazilar" className="mt-16">
            <h2 id="ilgili-yazilar" className="text-2xl font-black text-slate-900 mb-6">İlgili yazılar</h2>
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/blog/${r.slug}`} className="group block h-full bg-white rounded-2xl border border-slate-100 shadow-lg shadow-slate-200/50 overflow-hidden hover:-translate-y-1 transition-transform">
                    <div className="aspect-[16/10] relative bg-slate-100">
                      <Image src={r.image_url || BLOG_FALLBACK_IMAGE} alt={r.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                    </div>
                    <div className="p-5">
                      <time dateTime={r.published_at || undefined} className="text-xs text-slate-400">{formatDate(r.published_at)}</time>
                      <p className="font-black text-slate-900 line-clamp-2 mt-1 group-hover:text-primary">{r.title}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-12 text-center">
          <Link href="/blog" className="inline-flex items-center gap-3 bg-slate-100 hover:bg-slate-200 text-slate-600 px-8 py-4 rounded-2xl font-bold text-sm uppercase tracking-widest transition-colors">
            <ArrowLeft className="w-5 h-5" /> Blog&apos;a Dön
          </Link>
        </div>
      </div>
    </main>
  );
}
