import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { findBrandBySlug } from '@/lib/brands';
import { ListingHeader, ChipLinks, ProductGrid } from '@/app/components/Listing';
import ListingFaq from '@/app/components/ListingFaq';
import { usableStats, summaryText, faqItems, type ListingStats } from '@/lib/listing-insights';
import { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { withTimeoutRetry } from '@/lib/db-retry';

const BRAND_MIN_LIVE = 3; // app/brands-sitemap.xml ile aynı eşik

export const revalidate = 21600; // 6 saat: fiyatlar günde iki kez gelir; saatlik yenileme Vercel önbellek yazma ücretini şişiriyordu
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

type Props = {
  params: { slug: string };
};

// brands tablosunda slug kolonu yok: sayfalar ilk istekte üretilip önbelleğe alınır.
export async function generateStaticParams() {
  return [];
}

// Metadata ve sayfa aynı veriyi kullanır. notFound() metadata içinde: bkz. kategori/[slug] (soft 404).
const getBrandPageData = cache(async (slug: string) => {
  const brand = await findBrandBySlug(slug);
  if (!brand) return null;

  const { data: products, error } = await withTimeoutRetry(() => supabase
    .from('products')
    .select(`
      id, title, slug, image_url, rating, reviews_count,
      brands (name),
      categories (name, slug),
      product_prices (price, last_updated_at, updated_at, vendors(name, blocked_since))
    `)
    .in('brand_id', brand.ids)
    .is('canonical_id', null) // kopya (birleştirilmiş) ürünler listelenmez
    .neq('product_prices.product_url', '') // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
    .order('store_count', { ascending: false }) // önce çok mağazada güncel fiyatı olanlar
    .order('best_price', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(40));

  // Hata 404 değildir: fırlatılır ki ISR önceki sağlam sayfayı göstermeye devam etsin.
  if (error) throw new Error(`[marka] Ürünler okunamadı (${slug}): ${error.message}`);

  // Zayıf İçerik Koruması
  if (!products || products.length === 0) return null;
  // Son 30 günde okunmuş, linkli fiyatı olan ürün sayısı: 3'ün altı noindex (site haritası da aynı kuralı kullanır)
  const since = Date.now() - 30 * 86_400_000;
  const liveCount = products.filter((p: any) =>
    (p.product_prices || []).some((pp: any) => new Date(pp.updated_at || pp.last_updated_at || 0).getTime() > since)
  ).length;
  const { data: stats } = await supabase.from('listing_stats').select('*').eq('kind', 'brand').eq('ref_id', brand.id).maybeSingle();
  return { brand, products, liveCount, stats: usableStats(stats as ListingStats) ? (stats as ListingStats) : null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pageData = await getBrandPageData(params.slug);
  if (!pageData) notFound();
  const { brand, liveCount, stats } = pageData;

  const title = `${brand.name} Ürünleri, Fiyatları ve Kampanyaları`;
  const description = stats ? summaryText(brand.name, stats) : routes.seoContent.getBrandDescription(brand.name);
  const canonical = routes.brandCanonical(params.slug);

  return {
    title,
    description,
    alternates: { canonical },
    ...(liveCount < BRAND_MIN_LIVE ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, url: canonical, type: 'website' },
    twitter: { card: 'summary_large_image', title, description }
  };
}

export default async function BrandPage({ params }: Props) {
  const pageData = await getBrandPageData(params.slug);
  if (!pageData) notFound();
  const { brand, products, stats } = pageData;
  const summary = stats ? summaryText(brand.name, stats) : routes.seoContent.getBrandDescription(brand.name);
  const faqs = stats ? faqItems(brand.name, stats) : [];

  // Extract Categories for Internal Linking (e.g. Apple Telefonlar, Apple Tabletler)
  const categoriesMap = new Map();
  products.forEach(p => {
    if (p.categories) {
      const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
      if (cat?.slug && cat?.name) {
        categoriesMap.set(cat.slug, cat.name);
      }
    }
  });

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: 'Markalar', item: routes.listingCanonical() },
      { '@type': 'ListItem', position: 3, name: brand.name, item: routes.brandCanonical(brand.slug) }
    ]
  };

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: brand.name,
    url: routes.brandCanonical(brand.slug),
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.slice(0, 20).map((p, i) => ({
        '@type': 'ListItem', position: i + 1, url: routes.productCanonical(p.slug)
      }))
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, '\\u003c') }} />

      <div className="bg-slate-50 min-h-screen">
        <ListingHeader
          crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Tüm ürünler', href: '/urunler' }, { name: brand.name }]}
          title={`${brand.name} ürünleri ve fiyatları`}
          description={summary}
        />
        <div className="container mx-auto px-4 py-5 space-y-5">
          <ChipLinks label="Kategoriler:" links={Array.from(categoriesMap.entries()).map(([catSlug, catName]) => ({ name: `${brand.name} ${catName}`, href: routes.categoryBrand(catSlug, brand.slug) }))} />
          <ProductGrid products={products} />
          <ListingFaq title={`${brand.name} hakkında sık sorulanlar`} items={faqs} />
        </div>
      </div>
    </>
  );
}
