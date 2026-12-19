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
  d ? new Date(d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }) : '';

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

  // Rehberde anılan ürünler: Google'a sayfadaki "Güncel fiyatları karşılaştır" listesiyle aynı sırada (ItemList özet sayfası).
  const itemListLd = links.products.length >= 2
    ? {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${blog.title}: anılan ürünler`,
        numberOfItems: links.products.length,
        itemListElement: links.products.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.title,
          url: `${SITE_URL}${p.href}`,
        })),
      }
    : null;

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([articleLd, breadcrumbLd, ...(itemListLd ? [itemListLd] : [])]) }} />

      <div className="max-w-3xl mx-auto px-4 pt-3 md:pt-4">
        <nav aria-label="Sayfa yolu" className="-my-2 flex items-center gap-1 text-[13px] text-slate-500 overflow-hidden whitespace-nowrap">
          <Link href="/" className="shrink-0 inline-flex items-center hover:text-primary">Ana Sayfa</Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <Link href="/blog" className="shrink-0 inline-flex items-center hover:text-primary">Blog</Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate text-slate-700" aria-current="page">{blog.title}</span>
        </nav>

        <article className="mt-3 bg-white rounded-xl p-4 md:p-8 border border-slate-200">
          <header className="mb-6">
            <p className="flex items-center gap-1.5 text-[13px] text-slate-500">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <time dateTime={published || undefined}>{formatDate(published)}</time>
            </p>
            <h1 className="mt-2 text-2xl md:text-3xl font-bold text-slate-900 leading-tight">{blog.title}</h1>
            {blog.excerpt && <p className="mt-3 text-base md:text-lg text-slate-600 leading-relaxed">{blog.excerpt}</p>}
            <div className="mt-5 relative aspect-[16/9] rounded-lg overflow-hidden bg-slate-100">
              <Image src={image} alt={blog.title} fill priority sizes="(max-width: 768px) 100vw, 720px" className="object-cover" />
            </div>
          </header>

          {hasOldPrice && (
            <p className="mb-6 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3">
              Yazıdaki fiyatlar {formatDate(published)} tarihindeki fiyatlardır. Güncel fiyatlar için aşağıdaki ürün sayfalarına bakın.
            </p>
          )}

          <div className="max-w-none [&_img]:rounded-lg">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // Sayfada tek H1 olsun: içerikteki H1'ler H2'ye iner
                h1: ({ node, ...props }) => <h2 className="text-xl md:text-2xl font-bold text-slate-900 mt-8 mb-3" {...props} />,
                h2: ({ node, ...props }) => <h2 className="text-xl md:text-2xl font-bold text-slate-900 mt-8 mb-3" {...props} />,
                h3: ({ node, ...props }) => <h3 className="text-lg md:text-xl font-bold text-slate-900 mt-6 mb-2" {...props} />,
                p: ({ node, ...props }) => <p className="text-slate-700 leading-relaxed mb-4 text-base md:text-[17px]" {...props} />,
                ul: ({ node, ...props }) => <ul className="list-disc pl-5 text-slate-700 mb-4 space-y-1.5 text-base md:text-[17px]" {...props} />,
                li: ({ node, ...props }) => <li className="leading-relaxed" {...props} />,
                a: ({ node, ...props }) => <a className="inline text-primary font-semibold underline underline-offset-2 min-h-0 min-w-0" {...props} />,
                strong: ({ node, ...props }) => <strong className="font-semibold text-slate-900" {...props} />,
                // Geniş veri tabloları telefonda sayfayı taşırmasın: tablo kendi içinde yana kayar
                table: ({ node, ...props }) => (
                  <div className="my-5 overflow-x-auto rounded-lg border border-slate-200">
                    <table className="min-w-full text-sm md:text-[15px] text-slate-700" {...props} />
                  </div>
                ),
                th: ({ node, ...props }) => <th className="bg-slate-50 px-3 py-2 text-left font-semibold text-slate-900 whitespace-nowrap" {...props} />,
                td: ({ node, ...props }) => <td className="border-t border-slate-100 px-3 py-2 align-top" {...props} />,
                blockquote: ({ node, ...props }) => <blockquote className="border-l-4 border-primary pl-4 py-2 my-5 text-slate-600 bg-slate-50 rounded-r-lg" {...props} />,
              }}
            >
              {content}
            </ReactMarkdown>
          </div>

          {/* Otomatik iç linkler: ürün / kategori / marka */}
          {(links.products.length > 0 || links.categories.length > 0 || links.brands.length > 0) && (
            <section aria-labelledby="fiyat-karsilastir" className="mt-8 pt-6 border-t border-slate-200">
              <h2 id="fiyat-karsilastir" className="text-lg md:text-xl font-bold text-slate-900 mb-1">Güncel fiyatları karşılaştır</h2>
              <p className="text-sm text-slate-500 mb-4">Bu yazıyla ilgili ürünlerin mağaza fiyatlarını Piinti&apos;de yan yana görün.</p>

              {links.products.length > 0 && (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
                  {links.products.map((p) => (
                    <li key={p.href}>
                      <Link prefetch={false} href={p.href} className="group flex gap-3 items-center p-3 rounded-lg border border-slate-200 hover:border-primary transition-colors h-full">
                        <div className="w-16 h-16 shrink-0 rounded-lg bg-white overflow-hidden flex items-center justify-center">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.imageUrl} alt={p.title} loading="lazy" className="w-full h-full object-contain" />
                          ) : (
                            <Tag className="w-6 h-6 text-slate-300" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {p.brand && <span className="text-xs font-semibold text-primary">{p.brand}</span>}
                          <p className="text-sm text-slate-900 line-clamp-2 group-hover:text-primary">{p.title}</p>
                          <p className="text-sm text-slate-500 mt-1">
                            {p.minPrice ? <>En düşük <strong className="text-slate-900">{formatPrice(p.minPrice)}</strong></> : 'Fiyatları gör'}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-2">
                {links.categories.map((c) => (
                  <Link key={c.href} prefetch={false} href={c.href} className="inline-flex items-center gap-1.5 bg-primary text-white px-4 h-10 rounded-lg font-semibold text-sm hover:bg-primary-dark transition-colors">
                    {c.name} fiyatları <ArrowRight className="w-4 h-4" />
                  </Link>
                ))}
                {links.brands.map((b) => (
                  <Link key={b.href} prefetch={false} href={b.href} className="inline-flex items-center gap-1.5 border border-slate-300 text-slate-700 px-4 h-10 rounded-lg font-semibold text-sm hover:border-primary hover:text-primary transition-colors">
                    <Store className="w-4 h-4" /> {b.name} ürünleri
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>

        {related.length > 0 && (
          <section aria-labelledby="ilgili-yazilar" className="mt-6">
            <h2 id="ilgili-yazilar" className="text-lg font-bold text-slate-900 mb-3">İlgili yazılar</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link prefetch={false} href={`/blog/${r.slug}`} className="group block h-full bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-primary transition-colors">
                    <div className="aspect-[16/10] relative bg-slate-100">
                      <Image src={r.image_url || BLOG_FALLBACK_IMAGE} alt={r.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                    </div>
                    <div className="p-3">
                      <time dateTime={r.published_at || undefined} className="text-xs text-slate-500">{formatDate(r.published_at)}</time>
                      <p className="text-sm font-semibold text-slate-900 line-clamp-2 mt-1 group-hover:text-primary">{r.title}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-6 text-center">
          <Link href="/blog" className="inline-flex items-center gap-2 border border-slate-300 bg-white hover:border-primary hover:text-primary text-slate-700 px-5 h-11 rounded-lg font-semibold text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Tüm yazılar
          </Link>
        </div>
      </div>
    </main>
  );
}
