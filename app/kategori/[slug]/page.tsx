import { notFound } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import { brandSlug } from '@/lib/brands';
import { ListingHeader, ChipLinks, ProductGrid, Pagination } from '@/app/components/Listing';
import ListingFaq from '@/app/components/ListingFaq';
import { usableStats, summaryText, faqItems, type ListingStats } from '@/lib/listing-insights';
import { Metadata } from 'next';
import Link from 'next/link';
import { cache } from 'react';
import { searchedLinks } from '@/lib/related-links';
import { shorten } from '@/lib/product-seo';
import { getCategory, getCategoryPageCount, getCategoryProducts, getSubcategoryHighlights } from '@/lib/category-listing';

export const revalidate = 21600; // 6 saat: fiyatlar günde iki kez gelir; saatlik yenileme Vercel önbellek yazma ücretini şişiriyordu
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar

type Props = {
  params: { slug: string };
};

// Boş liste: sayfalar ilk ziyarette üretilip 6 saat önbellekte tutulur (ISR). Yayın sırasında ~30 kategoriyi aynı anda
// üretmek veritabanını zaman aşımına düşürüp yayını durduruyordu (9 Aralık 2026). Fonksiyon kalmalı: Next 14 onsuz
// bu rotayı her istekte render eder.
export async function generateStaticParams() {
  return [];
}

// Metadata ve sayfa aynı veriyi kullanır (istek başına tek sorgu).
// notFound() metadata içinde çağrılır: kök loading.tsx yüzünden sayfa gövdesi akışa 200 ile
// başladığında atılan notFound() status'u değiştiremiyor (soft 404). Metadata akıştan önce çözülür.
const getCategoryPageData = cache(async (slug: string) => {
  const category = await getCategory(slug);
  if (!category) return null;

  const [products, totalPages] = await Promise.all([getCategoryProducts(category, 1), getCategoryPageCount(category)]);

  // Eğer kategoride hiç ürün yoksa boş sayfa oluşturma (Thin Content Koruması)
  if (products.length === 0) return null;
  // Gece hesaplanan özet (listing_stats). Okunamazsa sayfa eski açıklamayla açılır.
  const { data: stats } = await supabase.from('listing_stats').select('*').eq('kind', 'category').eq('ref_id', category.id).maybeSingle();
  return { category, products, totalPages, stats: usableStats(stats as ListingStats) ? (stats as ListingStats) : null };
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
  const { category, products, totalPages, stats } = pageData;
  const [{ subs, products: subProducts }, searched] = await Promise.all([getSubcategoryHighlights(category), searchedLinks(category.id, 24)]);
  const summary = stats ? summaryText(category.name, stats) : routes.seoContent.getCategoryDescription(category.name);
  const faqs = stats ? faqItems(category.name, stats) : [];

  // Fetch Related Categories
  const { data: relatedCategories } = await supabase
    .from('categories')
    .select('name, slug, products!inner(id)') // yalnızca ürünü olan kategoriler (boş kategori 404 döner)
    .eq('parent_id', category.parent_id || category.id)
    .neq('id', category.id)
    .is('products.canonical_id', null) // kategori dizini yalnız ana ürünleri kapsar
    .limit(1, { foreignTable: 'products' })
    .order('name')
    // Tüm kardeşler: 5 ile sınırlıyken Elektronik'in 15 alt kategorisinden bazılarına hiç link gitmiyordu (15 Aralık 2026).
    .limit(30);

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
          {subs.length > 0 && <ChipLinks label="Alt kategoriler:" links={subs.map((s) => ({ name: s.name, href: routes.category(s.slug) }))} />}
          {subProducts.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">En çok mağazada karşılaştırılanlar</h2>
              <ProductGrid products={subProducts} />
              <h2 className="pt-2 text-lg font-bold text-slate-900">Diğer {category.name} ürünleri</h2>
            </section>
          )}
          <ChipLinks label="Markalar:" links={brandSlugs.map((bs, idx) => ({ name: String(brands[idx]), href: routes.categoryBrand(category.slug, bs as string) }))} />
          <ProductGrid products={products} />
          <Pagination page={1} totalPages={totalPages} href={(p) => routes.categoryPage(category.slug, p)} jump />
          <div className="flex flex-wrap justify-center gap-2">
            <Link prefetch={false} href={`/urunler?cat=${category.slug}`} className="inline-flex h-11 px-6 items-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:border-primary hover:text-primary transition-colors">
              Tüm {category.name} ürünlerini filtrele ve sırala
            </Link>
            <Link prefetch={false} href={`/urunler?cat=${category.slug}&multi=1`} className="inline-flex h-11 px-6 items-center rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:border-primary hover:text-primary transition-colors">
              Yalnız 2+ mağazada satılanlar
            </Link>
          </div>
          {searched.length > 0 && <ChipLinks label="Çok aranan ürünler:" links={searched.map((p) => ({ name: shorten(p.title, 60), href: routes.product(p.slug) }))} />}
          {relatedCategories && relatedCategories.length > 0 && subs.length === 0 && (
            <ChipLinks label="Benzer kategoriler:" links={relatedCategories.map((rc) => ({ name: rc.name, href: routes.category(rc.slug) }))} />
          )}
          <ListingFaq title={`${category.name} hakkında sık sorulanlar`} items={faqs} />
        </div>
      </div>
    </>
  );
}
