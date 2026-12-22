import Link from 'next/link';
import type { Metadata } from 'next';
import { SITE_URL, routes } from '@/lib/routes';
import { getStores } from '@/lib/stores';
import { ListingHeader } from '@/app/components/Listing';

export const revalidate = 21600;
export const maxDuration = 30;

const title = 'Fiyatlarını Karşılaştırdığımız Mağazalar';
const description = 'Piinti\'de ürün fiyatlarını takip ettiğimiz mağazalar: her mağazanın ürünleri, kategorileri ve güncel fiyatları.';

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: `${SITE_URL}/magaza` },
  openGraph: { title, description, url: `${SITE_URL}/magaza`, type: 'website' },
};

const num = (v: number) => new Intl.NumberFormat('tr-TR').format(v);

export default async function StoresPage() {
  const stores = await getStores();
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: 'Mağazalar', item: `${SITE_URL}/magaza` },
    ],
  };
  return (
    <div className="bg-slate-50 min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ListingHeader crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Mağazalar' }]} title="Mağazalar" count={`${stores.length} mağaza`} description={description} />
      <ul className="container mx-auto px-4 py-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 md:gap-3">
        {stores.map((s) => (
          <li key={s.id}>
            <Link prefetch={false} href={`/magaza/${s.slug}`} className="block h-full rounded-xl border border-slate-200 bg-white p-4 hover:border-primary transition-colors">
              <span className="block font-bold text-slate-900">{s.name}</span>
              <span className="mt-1 block text-sm text-slate-600">{num(s.n)} ürün</span>
              {s.categories.length > 0 && <span className="mt-1 block text-xs text-slate-500 line-clamp-1">{s.categories.slice(0, 3).map((c) => c.name).join(', ')}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
