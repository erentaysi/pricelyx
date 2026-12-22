import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { findBrandBySlug, brandSlug } from '@/lib/brands';
import { ListingHeader, ChipLinks, ProductGrid } from '@/app/components/Listing';
import ListingFaq from '@/app/components/ListingFaq';
import { usableStats, summaryText, faqItems, statsFromProducts } from '@/lib/listing-insights';
import { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';

export const revalidate = 21600; // 6 saat: fiyatlar günde iki kez gelir; saatlik yenileme Vercel önbellek yazma ücretini şişiriyordu
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

type Props = {
  params: { slug: string, brand_slug: string };
};

export async function generateStaticParams() {
  return [];
}

// Metadata ve sayfa aynı veriyi kullanır. notFound() metadata içinde: bkz. kategori/[slug] (soft 404).
const getCategoryBrandPageData = cache(async (catSlug: string, brandSlugParam: string) => {
  const [catRes, brand] = await Promise.all([
    supabase.from('categories').select('id, name, slug').eq('slug', catSlug).maybeSingle(),
    findBrandBySlug(brandSlugParam),
  ]);
  if (!catRes.data || !brand) return null;
  const category = catRes.data;

  const [{ data: products }, { data: offers }] = await Promise.all([supabase
    .from('products')
    .select(`
      id, title, slug, image_url, rating, reviews_count,
      brands (name),
      categories (name, slug),
      product_prices (price, last_updated_at, updated_at, vendors(name, blocked_since))
    `)
    .eq('category_id', category.id)
    .in('brand_id', brand.ids)
    .is('canonical_id', null) // kopya (birleştirilmiş) ürünler listelenmez
    .neq('product_prices.product_url', '') // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
    .order('store_count', { ascending: false }) // önce çok mağazada güncel fiyatı olanlar
    .order('best_price', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(40),
  // Özet ve sorular bu markanın bu kategorideki bütün fiyatlı ürünlerinden hesaplanır (listede ilk 40 görünür)
  supabase
    .from('products')
    .select('best_price, product_prices(vendor_id, price, last_updated_at, product_url, vendors(name, blocked_since))')
    .eq('category_id', category.id)
    .in('brand_id', brand.ids)
    .is('canonical_id', null)
    .gt('best_price', 0)
    .limit(1000)]);

  // Zayıf İçerik Koruması (Thin Content)
  if (!products || products.length === 0) return null;
  const stats = statsFromProducts((offers || []) as any[]);
  // 1000 satır sınırına dayandıysa sayı eksik olur: özet gösterilmez
  return { category, brand, products, stats: usableStats(stats) && stats.n < 1000 ? stats : null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pageData = await getCategoryBrandPageData(params.slug, params.brand_slug);
  if (!pageData) notFound();
  const { category, brand, stats } = pageData;

  const title = `En Ucuz ${brand.name} ${category.name} Fiyatları`;
  const description = stats ? summaryText(`${brand.name} ${category.name}`, stats) : routes.seoContent.getCategoryBrandDescription(category.name, brand.name);
  const canonical = routes.categoryBrandCanonical(params.slug, params.brand_slug);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: 'website' },
    twitter: { card: 'summary_large_image', title, description }
  };
}

export default async function CategoryBrandPage({ params }: Props) {
  const pageData = await getCategoryBrandPageData(params.slug, params.brand_slug);
  if (!pageData) notFound();
  const { category, brand, products, stats } = pageData;
  const name = `${brand.name} ${category.name}`;

  // Related Brands in this Category
  const { data: relatedProducts } = await supabase
    .from('products')
    .select('brands(name)')
    .eq('category_id', category.id)
    .not('brand_id', 'in', `(${brand.ids.join(',')})`)
    .is('canonical_id', null)
    .limit(100);

  const relatedBrandsMap = new Map();
  (relatedProducts || []).forEach(p => {
    if (p.brands) {
      const b = Array.isArray(p.brands) ? p.brands[0] : p.brands;
      if (b?.name) relatedBrandsMap.set(brandSlug(b.name), b.name);
    }
  });

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: category.name, item: routes.categoryCanonical(category.slug) },
      { '@type': 'ListItem', position: 3, name: `${brand.name} ${category.name}`, item: routes.categoryBrandCanonical(category.slug, brand.slug) }
    ]
  };

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${brand.name} ${category.name}`,
    url: routes.categoryBrandCanonical(category.slug, brand.slug),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.slice(0, 20).map((p, i) => ({
        '@type': 'ListItem', position: i + 1, url: routes.productCanonical(p.slug)
      }))
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd) }} />

      <div className="bg-slate-50 min-h-screen">
        <ListingHeader
          crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: category.name, href: routes.category(category.slug) }, { name: brand.name }]}
          title={`En ucuz ${brand.name} ${category.name} fiyatları`}
          description={stats ? summaryText(name, stats) : routes.seoContent.getCategoryBrandDescription(category.name, brand.name)}
        />
        <div className="container mx-auto px-4 py-5 space-y-5">
          <ChipLinks label="Daha fazla:" links={[{ name: `Tüm ${category.name}`, href: routes.category(category.slug) }, { name: `Tüm ${brand.name} ürünleri`, href: routes.brand(brand.slug) }]} />
          <ProductGrid products={products} />
          <ChipLinks label="Diğer markalar:" links={Array.from(relatedBrandsMap.entries()).slice(0, 15).map(([bSlug, bName]) => ({ name: `${bName} ${category.name}`, href: routes.categoryBrand(category.slug, bSlug) }))} />
          <ListingFaq title={`${name} hakkında sık sorulanlar`} items={stats ? faqItems(name, stats) : []} />
        </div>
      </div>
    </>
  );
}
