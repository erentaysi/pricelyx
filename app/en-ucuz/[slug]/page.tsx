import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ChevronRight, Store, TrendingDown, Clock, Lightbulb } from 'lucide-react';
import { SITE_URL, routes } from '@/lib/routes';
import { GUIDE_TOPICS, guideBySlug } from '@/lib/guides/topics';
import { getGuideProducts, guideStats, trPrice, monthYear, GUIDE_MIN_PRODUCTS } from '@/lib/guides/data';

// Fiyatlar günde birkaç kez değişir: sayfa 6 saatte bir yeniden üretilir.
export const revalidate = 21600;
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar
// Derleme sırasında veritabanına gidilmez (geçici bir DB hatası deploy'u düşürmesin):
// sayfalar ilk ziyarette üretilir, bilinmeyen slug 404 olur.
export function generateStaticParams() {
  return [];
}

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
const pageUrl = (slug: string) => `${SITE_URL}/en-ucuz/${slug}`;

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const topic = guideBySlug(params.slug);
  if (!topic) return { title: 'Bulunamadı', robots: { index: false, follow: true } };
  const products = (await getGuideProducts(topic)) || [];
  const { cheapest, stores } = guideStats(products);
  const title = `En Ucuz ${topic.name} Fiyatları (${cap(monthYear())})`;
  const description = cheapest
    ? `${products.length} ${topic.name.toLocaleLowerCase('tr-TR')} ${stores.size > 1 ? `${stores.size} mağazada ` : ''}karşılaştırıldı. En düşük fiyat ${trPrice(cheapest.min_price)} (${cheapest.cheapest_store}). Güncel fiyatlar ve mağaza farkları.`
    : `${topic.name} fiyatlarını mağazalar arasında karşılaştırın.`;
  return {
    title,
    description,
    alternates: { canonical: pageUrl(topic.slug) },
    // Az ürünlü rehber Google'a açılmaz (ince sayfa); ürün sayısı artınca kendiliğinden açılır.
    robots: products.length >= GUIDE_MIN_PRODUCTS ? undefined : { index: false, follow: true },
    openGraph: { title, description, url: pageUrl(topic.slug), siteName: 'Piinti', locale: 'tr_TR', type: 'article' },
  };
}

export default async function GuidePage({ params }: { params: { slug: string } }) {
  const topic = guideBySlug(params.slug);
  if (!topic) notFound();
  const products = await getGuideProducts(topic);
  // Veritabanı hatası: boş sayfa yerine hata (ISR eski sağlam sürümü sunmaya devam eder).
  if (products === null) throw new Error(`Rehber verisi alınamadı: ${topic.slug}`);

  const { stores, cheapest, biggestGap, lastUpdate, multiStore } = guideStats(products);
  const updated = lastUpdate
    ? new Date(lastUpdate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
    : null;
  const others = GUIDE_TOPICS.filter((t) => t.slug !== topic.slug);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `En ucuz ${topic.plural}`,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      numberOfItems: products.length,
      itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: routes.productCanonical(p.slug), name: p.title })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
        { '@type': 'ListItem', position: 2, name: 'Fiyat Rehberleri', item: `${SITE_URL}/en-ucuz` },
        { '@type': 'ListItem', position: 3, name: `En Ucuz ${topic.name}`, item: pageUrl(topic.slug) },
      ],
    },
  ];

  return (
    <main className="min-h-screen bg-slate-50 pt-24 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-8">
          <Link href="/" className="hover:text-slate-700">Ana Sayfa</Link>
          <ChevronRight className="w-3 h-3" />
          <Link href="/en-ucuz" className="hover:text-slate-700">Fiyat Rehberleri</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-slate-600" aria-current="page">{topic.name}</span>
        </nav>

        <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight mb-4">
          En Ucuz {topic.name} Fiyatları ({cap(monthYear())})
        </h1>
        <p className="text-lg text-slate-600 mb-8 max-w-3xl">{topic.intro}</p>

        {products.length === 0 ? (
          <p className="bg-white rounded-2xl p-8 text-slate-500 border border-slate-100">
            Şu an bu konuda güncel fiyatı olan ürün yok. Mağazalardan fiyatlar geldikçe liste kendiliğinden dolacak.
          </p>
        ) : (
          <>
            <section aria-label="Özet" className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-2"><TrendingDown className="w-4 h-4" /> En düşük fiyat</div>
                <div className="text-2xl font-black text-slate-900">{cheapest ? trPrice(cheapest.min_price) : '-'}</div>
                {cheapest && <div className="text-sm text-slate-500 mt-1">{cheapest.cheapest_store}</div>}
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-2"><Store className="w-4 h-4" /> Karşılaştırılan</div>
                <div className="text-2xl font-black text-slate-900">{products.length} ürün</div>
                <div className="text-sm text-slate-500 mt-1">{multiStore} ürün birden fazla mağazada</div>
              </div>
              <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400 mb-2"><Clock className="w-4 h-4" /> Son fiyat güncellemesi</div>
                <div className="text-2xl font-black text-slate-900">{updated || '-'}</div>
                <div className="text-sm text-slate-500 mt-1">Fiyatlar mağaza sitelerinden alınır</div>
              </div>
            </section>

            {biggestGap && (
              <p className="bg-emerald-50 border border-emerald-100 text-emerald-900 rounded-2xl p-5 mb-10">
                <strong>Karşılaştırmanın farkı:</strong>{' '}
                <Link href={routes.product(biggestGap.slug)} className="underline font-semibold">{biggestGap.title}</Link>{' '}
                mağazaya göre {trPrice(biggestGap.min_price)} ile {trPrice(biggestGap.max_price)} arasında satılıyor:{' '}
                aynı ürün için {trPrice(biggestGap.max_price - biggestGap.min_price)} fark.
              </p>
            )}

            <h2 className="text-2xl font-black text-slate-900 mb-4">Güncel {topic.name} Fiyatları</h2>
            <ol className="space-y-3 mb-12">
              {products.map((p, i) => (
                <li key={p.slug}>
                  <Link href={routes.product(p.slug)} className="flex items-center gap-4 bg-white rounded-2xl p-4 border border-slate-100 hover:border-primary hover:shadow-md transition-all">
                    <span className="w-8 text-center text-sm font-black text-slate-400 shrink-0">{i + 1}</span>
                    <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 shrink-0 overflow-hidden flex items-center justify-center">
                      {p.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.image_url.replace('http://', 'https://')} alt={p.title} loading="lazy" className="object-contain w-full h-full" />
                      ) : (
                        <Store className="w-6 h-6 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-900 line-clamp-2">{p.title}</div>
                      <div className="text-sm text-slate-500 mt-1">
                        {p.store_count > 1 ? `${p.store_count} mağazada` : '1 mağazada'}
                        {p.store_count > 1 && p.max_price > p.min_price ? ` · en yüksek ${trPrice(p.max_price)}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-black text-slate-900">{trPrice(p.min_price)}</div>
                      <div className="text-xs text-slate-500">{p.cheapest_store}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}

        <section className="bg-white rounded-2xl p-6 md:p-8 border border-slate-100 mb-12">
          <h2 className="flex items-center gap-2 text-2xl font-black text-slate-900 mb-4"><Lightbulb className="w-6 h-6 text-amber-500" /> {topic.name} alırken nelere dikkat etmeli?</h2>
          <ul className="list-disc pl-6 space-y-2 text-slate-700">
            {topic.tips.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="text-sm text-slate-500 mt-6">
            Fiyatlar mağazaların kendi sitelerinden ve ürün listelerinden alınır; son 30 günde doğrulanmayan fiyatlar listeye girmez.
            Kargo ücreti ve sepet kampanyaları son fiyatı değiştirebilir, satın almadan önce mağaza sayfasını kontrol edin.
            {stores.size > 0 && ` Bu sayfadaki en ucuz teklifler: ${Array.from(stores).join(', ')}.`}
          </p>
        </section>

        <section aria-label="Diğer rehberler">
          <h2 className="text-xl font-black text-slate-900 mb-4">Diğer fiyat rehberleri</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((t) => (
              <Link key={t.slug} href={`/en-ucuz/${t.slug}`} className="px-4 py-2 rounded-full bg-white border border-slate-200 text-sm font-bold text-slate-700 hover:border-primary hover:text-primary">
                En ucuz {t.name.toLocaleLowerCase('tr-TR')}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
