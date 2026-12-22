import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/routes';
import { getStores, getStoreOffers, parseStoreQuery } from '@/lib/stores';
import StoreListing from '@/app/components/StoreListing';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type Props = { params: { slug: string }; searchParams: Record<string, string | string[] | undefined> };

// Süzülmüş/sayfalı görünüm: indekslenmez (robots.txt'te de kapalı), asıl adres mağazanın ilk sayfası.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = (await getStores()).find((s) => s.slug === params.slug);
  if (!store) notFound();
  return { title: `${store.name} Ürünleri`, robots: { index: false, follow: true }, alternates: { canonical: `${SITE_URL}/magaza/${store.slug}` } };
}

export default async function StoreListPage({ params, searchParams }: Props) {
  const store = (await getStores()).find((s) => s.slug === params.slug);
  if (!store) notFound();
  const query = parseStoreQuery(searchParams);
  const { offers, total } = await getStoreOffers(store.id, query);
  return <StoreListing store={store} offers={offers} total={total} query={query} />;
}
