import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { brandSlug } from '@/lib/brands';
import { ListingHeader, ChipLinks, ProductGrid } from '@/app/components/Listing';
import ListingFaq from '@/app/components/ListingFaq';
import { usableStats, summaryText, faqItems, type ListingStats } from '@/lib/listing-insights';
import { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { withTimeoutRetry } from '@/lib/db-retry';

export const revalidate = 3600; // ISR (1 saat)
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

type Props = {
  params: { slug: string };
};

// Boş liste: sayfalar ilk ziyarette üretilip 1 saat önbellekte tutulur (ISR). Yayın sırasında ~30 kategoriyi aynı anda
// üretmek veritabanını zaman aşımına düşürüp yayını durduruyordu (9 Aralık 2026). Fonksiyon kalmalı: Next 14 onsuz
// bu rotayı her istekte render eder.
export async function generateStaticParams() {
  return [];
}

// Metadata ve sayfa aynı veriyi kullanır (istek başına tek sorgu).
// notFound() metadata içinde çağrılır: kök loading.tsx yüzünden sayfa gövdesi akışa 200 ile
// başladığında atılan notFound() status'u değiştiremiyor (soft 404). Metadata akıştan önce çözülür.
const getCategoryPageData = cache(async (slug: string) => {
  const { data: category, error: catError } = await supabase
    .from('categories')
    .select('id, name, slug, parent_id')
    .eq('slug', slug)
    .maybeSingle();
  // Veritabanı hatası 404 değildir: fırlatılır ki ISR önceki sağlam sayfayı göstermeye devam etsin.
  if (catError) throw new Error(`[kategori] Kategori okunamadı (${slug}): ${catError.message}`);
  if (!category) return null;

  const { data: products, error } = await withTimeoutRetry(() => supabase
    .from('products')
    .select(`
      id, title, slug, image_url, rating, reviews_count,
      brands (name),
      product_prices (price, last_updated_at, updated_at, vendors(name))
    `)
    .eq('category_id', category.id)
    .is('canonical_id', null) // kopya (birleştirilmiş) ürünler listelenmez
    .neq('product_prices.product_url', '') // Mağaza linki olmayan fiyat gösterilmez (uydurma veri; bkz. 20261202030000_archive_mock_prices.sql)
    .order('store_count', { ascending: false }) // önce çok mağazada güncel fiyatı olanlar
    .order('best_price', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(40));

  if (error) throw new Error(`[kategori] Ürünler okunamadı (${slug}): ${error.message}`);

  // Eğer kategoride hiç ürün yoksa boş sayfa oluşturma (Thin Content Koruması)
  if (!products || products.length === 0) return null;
  // Gece hesaplanan özet (listing_stats). Okunamazsa sayfa eski açıklamayla açılır.
  const { data: stats } = await supabase.from('listing_stats').select('*').eq('kind', 'category').eq('ref_id', category.id).maybeSingle();
  return { category, products, stats: usableStats(stats as ListingStats) ? (stats as ListingStats) : null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pageData = await getCategoryPageData(params.slug);
  if (!pageData) notFound();
  const { category, stats } = pageData;

  const title = `${category.name} Modelleri, Fiyatları ve İndirimleri`;
  const description = stats ? summaryText(category.name, stats) : routes.seoContent.getCategoryDescription(category.name);
  const canonical = routes.categoryCanonical(params.slug);

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    }
  };
}

export default async function CategoryPage({ params }: Props) {
  const pageData = await getCategoryPageData(params.slug);
  if (!pageData) notFound();
  const { category, products, stats } = pageData;
  const summary = stats ? summaryText(category.name, stats) : routes.seoContent.getCategoryDescription(category.name);
  const faqs = stats ? faqItems(category.name, stats) : [];

  // Fetch Related Categories
  const { data: relatedCategories } = await supabase
    .from('categories')
    .select('name, slug, products!inner(id)') // yalnızca ürünü olan kategoriler (boş kategori 404 döner)
    .eq('parent_id', category.parent_id || category.id)
    .neq('id', category.id)
    .limit(1, { foreignTable: 'products' })
    .limit(5);

  // Extract Brands for Internal Linking
  const brands = Array.from(new Set(products.map(p => {
    const b = Array.isArray(p.brands) ? p.brands[0] : p.brands;
    return b?.name;
  }).filter(Boolean)));
  
  const brandSlugs = Array.from(new Set(products.map(p => {
    const b = Array.isArray(p.brands) ? p.brands[0] : p.brands;
    return b?.name ? brandSlug(b.name) : null;
  }).filter(Boolean)));

  // Schemas
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      { '@type': 'ListItem', position: 2, name: 'Tüm Kategoriler', item: routes.listingCanonical() },
      { '@type': 'ListItem', position: 3, name: category.name, item: routes.categoryCanonical(category.slug) }
    ]
  };

  const collectionLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.name,
    url: routes.categoryCanonical(category.slug),
    description: summary,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: products.slice(0, 20).map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: routes.productCanonical(p.slug)
      }))
    }
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd).replace(/</g, '\\u003c') }} />

      <div className="bg-slate-50 min-h-screen">
        <ListingHeader
          crumbs={[{ name: 'Ana sayfa', href: '/' }, { name: 'Tüm ürünler', href: '/urunler' }, { name: category.name }]}
          title={`${category.name} fiyatları`}
          description={summary}
        />
        <div className="container mx-auto px-4 py-5 space-y-5">
          <ChipLinks label="Markalar:" links={brandSlugs.map((bs, idx) => ({ name: String(brands[idx]), href: routes.categoryBrand(category.slug, bs as string) }))} />
          <ProductGrid products={products} />
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={`/urunler?cat=${category.slug}`} className="inline-flex h-11 px-6 items-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:border-primary hover:text-primary transition-colors">
              Tüm {category.name} ürünlerini filtrele ve sırala
            </Link>
            <Link href={`/urunler?cat=${category.slug}&multi=1`} className="inline-flex h-11 px-6 items-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:border-primary hover:text-primary transition-colors">
              Yalnız 2+ mağazada satılanlar
            </Link>
          </div>
          {relatedCategories && relatedCategories.length > 0 && (
            <ChipLinks label="Benzer kategoriler:" links={relatedCategories.map((rc) => ({ name: rc.name, href: routes.category(rc.slug) }))} />
          )}
          <ListingFaq title={`${category.name} hakkında sık sorulanlar`} items={faqs} />
        </div>
      </div>
    </>
  );
}
