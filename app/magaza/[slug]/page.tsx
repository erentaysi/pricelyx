import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { SITE_URL, routes } from '@/lib/routes';
import { getStores, getStoreOffers, parseStoreQuery, storeSummary } from '@/lib/stores';
import StoreListing from '@/app/components/StoreListing';

export const revalidate = 21600; // 6 saat: fiyatlar günde iki kez gelir; saatlik yenileme Vercel önbellek yazma ücretini şişiriyordu
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

// Boş liste şart: Next 14 onsuz bu sayfayı önbelleğe almaz, her ziyarette yeniden üretir.
export async function generateStaticParams() {
  return [];
}

// Hiç ürünü olmayan mağaza kaydı (deneme kayıtları, bizi engelleyen mağazalar) boş sayfa olarak yayınlanmaz.
const find = async (slug: string) => (await getStores()).find((s) => s.slug === slug);

// notFound() metadata içinde de çağrılır: bkz. kategori/[slug] (soft 404).
export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const store = await find(params.slug);
  if (!store) notFound();
  const title = `${store.name} Ürünleri ve Fiyatları`;
  const description = storeSummary(store);
  const canonical = `${SITE_URL}/magaza/${store.slug}`;
  return { title, description, alternates: { canonical }, openGraph: { title, description, url: canonical, type: 'website' } };
}

/** Mağazanın ilk sayfası (önbellekli). Kategori, arama, sıralama ve sonraki sayfalar: ./liste */
export default async function MagazaPage({ params }: { params: { slug: string } }) {
  const store = await find(params.slug);
  if (!store) notFound();
  const query = parseStoreQuery({});
  const { offers, total } = await getStoreOffers(store.id, query);
  const url = `${SITE_URL}/magaza/${store.slug}`;
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
        { '@type': 'ListItem', position: 2, name: 'Mağazalar', item: `${SITE_URL}/magaza` },
        { '@type': 'ListItem', position: 3, name: store.name, item: url },
      ],
    },
    {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${store.name} Ürünleri ve Fiyatları`, description: storeSummary(store), url,
      mainEntity: { '@type': 'ItemList', itemListElement: offers.slice(0, 20).map((o, i) => ({ '@type': 'ListItem', position: i + 1, url: routes.productCanonical(o.slug) })) },
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <StoreListing store={store} offers={offers} total={total} query={query} />
    </>
  );
}
