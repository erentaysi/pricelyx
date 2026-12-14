import { notFound, permanentRedirect } from 'next/navigation';
import { Metadata } from 'next';
import { cache } from 'react';
import { routes } from '@/lib/routes';
import { ListingHeader, ProductGrid, Pagination } from '@/app/components/Listing';
import { getCategory, getCategoryPageCount, getCategoryProducts } from '@/lib/category-listing';
import { parsePageParam } from '@/lib/pagination';

// Kategorinin 2. ve sonraki sayfaları: Google (ve ziyaretçi) ilk sayfadaki ürünlerin ötesine buradan ulaşır.
export const revalidate = 86400; // günde bir: binlerce sayfa var, saatlik yenileme veritabanını boşuna yorar
export const maxDuration = 30;

type Props = { params: { slug: string; page: string } };

export async function generateStaticParams() {
  return [];
}

// notFound() metadata içinde de çağrılır: bkz. kategori/[slug] (soft 404).
const getData = cache(async (slug: string, pageParam: string) => {
  const page = parsePageParam(pageParam);
  if (!page) return null;
  const category = await getCategory(slug);
  if (!category) return null;
  const totalPages = await getCategoryPageCount(category);
  if (page > totalPages) return null;
  if (page === 1) return { category, page, totalPages, products: [] as any[] };
  const products = await getCategoryProducts(category, page);
  return products.length ? { category, page, totalPages, products } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getData(params.slug, params.page);
  if (!data) notFound();
  const { category, page, totalPages } = data;
  if (page === 1) permanentRedirect(routes.category(category.slug));

  const title = `${category.name} Fiyatları - Sayfa ${page}`;
  const description = `${category.name} ürünlerinin mağaza fiyatları, ${totalPages} sayfanın ${page}. sayfası.`;
  // Her sayfa kendini gösterir: 1. sayfayı gösterseydi Google buradaki ürün linklerini dikkate almayabilirdi.
  const canonical = routes.categoryPageCanonical(category.slug, page);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function CategoryListPage({ params }: Props) {
  const data = await getData(params.slug, params.page);
  if (!data) notFound();
  const { category, page, totalPages, products } = data;
  if (page === 1) permanentRedirect(routes.category(category.slug));

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: category.name, item: routes.categoryCanonical(category.slug) },
      { '@type': 'ListItem', position: 3, name: `Sayfa ${page}`, item: routes.categoryPageCanonical(category.slug, page) },
    ],
  };
  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${category.name} - Sayfa ${page}`,
    url: routes.categoryPageCanonical(category.slug, page),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: routes.productCanonical(p.slug) })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbLd, collectionLd]).replace(/</g, '\\u003c') }} />
      <div className="bg-slate-50 min-h-screen">
        <ListingHeader
          crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: category.name, href: routes.category(category.slug) }, { name: `Sayfa ${page}` }]}
          title={`${category.name} fiyatları`}
          count={`Sayfa ${page} / ${totalPages}`}
        />
        <div className="container mx-auto px-4 py-5">
          <ProductGrid products={products} />
          <Pagination page={page} totalPages={totalPages} href={(p) => routes.categoryPage(category.slug, p)} jump />
        </div>
      </div>
    </>
  );
}
