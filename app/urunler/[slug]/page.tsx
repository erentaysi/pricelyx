import { notFound, permanentRedirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { extractIdFromSlug, appendAffiliateTag, generateSeoSlug } from '@/lib/utils';
import { routes } from '@/lib/routes';
import Link from 'next/link';
import PriceHistoryChart from '@/app/components/PriceHistoryChart';
import dynamic from 'next/dynamic';
const PriceAlertModal = dynamic(() => import('@/app/components/PriceAlertModal'), { ssr: false });
import ProductRow from '@/app/components/ProductRow';
import ReviewSummary from '@/app/components/ReviewSummary';
import PriceBadges from '@/app/components/PriceBadges';
import StoreListView from '@/app/components/StoreListView';
import ReportPriceButton from '@/app/components/ReportPriceButton';
import OutboundLink from '@/app/components/OutboundLink';
import { buildOutboundLink } from '@/lib/affiliate';
import FavoriteButton from '@/app/components/FavoriteButton';
import { priceSummary } from '@/lib/price-summary';
import ScoreWidget from '@/app/components/ScoreWidget';
import ShareButton from '@/app/components/ShareButton';
import CompareToggle from '@/app/components/CompareToggle';
import { brandSlug } from '@/lib/brands';
import { isAccessoryTitle } from '@/lib/matching/product-matching';
import { specsFromTitle, mergeSpecs } from '@/lib/specs';
import { variantOf, searchWords, buildVariantOptions } from '@/lib/variants';
import { applySearchTokens } from '@/lib/search';
import { Star, LineChart, Package, ChevronRight, ShieldCheck, ArrowRight, Sparkles, AlertTriangle } from 'lucide-react';
import { analyzePriceTrend } from '@/lib/analytics';
import { 
  priceDate, 
  isPriceStale, 
  isAmazonPrice,
  latestPerListing,
  buyableOffers,
  allSoldOut,
  formatPriceDate, 
  getPriceTimeAgoText, 
  STALE_PRICE_THRESHOLD_DAYS 
} from '@/lib/price-utils';
import Image from 'next/image';
import { Metadata } from 'next';
import { cache } from 'react';
import { withTimeoutRetry } from '@/lib/db-retry';
import { nameWithBrand, productTitle, productDescription } from '@/lib/product-seo';
import { generateSeoMetadata, generateProductSchema } from '@/lib/seo';
import { FeatureFlags } from '@/lib/feature-flags';
import { getVerifiedRating, formatRatingSource } from '@/lib/ratings';

// 12 saat: mağaza feed'leri günde iki kez (06:00, 18:00) gelir; saatlik yenileme aynı fiyatı 12 kez yeniden yazıyor,
// Vercel ISR yazma/CPU ücretini şişiriyordu. /api/ingest fiyatı değişen ürünü yine anında yeniler.
export const revalidate = 43200;
export const maxDuration = 30; // DB takılırsa 5 dk (ücretli) beklemek yerine 30 sn'de vazgeç: ISR eski sayfayı sunar
// generateStaticParams olmadan Next 14 bu dinamik rotayı her istekte render eder (revalidate yok sayılır).
// Boş liste: sayfa ilk istekte üretilir, sonra ISR ile önbellekten servis edilir.
export async function generateStaticParams() {
  return [];
}

// Kopya (birleştirilmiş) ürün: kalıcı olarak ana ürünün sayfasına gönder.
// Next permanentRedirect 308 döner; arama motorları 308'i 301 ile aynı şekilde işler.
async function redirectToCanonical(canonicalId: string | null | undefined) {
  if (!canonicalId) return;
  const { data: parent } = await supabase.from('products').select('slug').eq('id', canonicalId).maybeSingle();
  if (parent?.slug) permanentRedirect(routes.product(parent.slug));
}

// Metadata ve sayfa aynı veriyi kullanır (istek başına tek okuma); fiyat, geçmiş ve yorum aynı anda okunur.
// Veritabanı hatası 404 ya da "fiyat yok" demek değildir: fırlatılır ki ISR önceki sağlam sayfayı göstermeye devam etsin.
const getProductPageData = cache(async (slug: string) => {
  const { data: product, error } = await withTimeoutRetry(() => supabase
    .from('products')
    .select(`
      *,
      asin,
      brands (name),
      categories (name, slug)
    `)
    .eq('slug', slug)
    .maybeSingle());
  if (error) throw new Error(`[urun] Ürün okunamadı (${slug}): ${error.message}`);
  if (!product || product.canonical_id) return { product, familyPrices: [], familyHistoryRaw: [], realReviews: [] };

  // Birleştirilmiş kopyaların fiyatları da bu sayfada gösterilir
  const { data: children, error: childrenError } = await withTimeoutRetry(() => supabase.from('products').select('id').eq('canonical_id', product.id));
  if (childrenError) throw new Error(`[urun] Kopyalar okunamadı (${slug}): ${childrenError.message}`);
  const familyIds = [product.id, ...(children || []).map((c: any) => c.id)];

  const [prices, history, reviews] = await Promise.all([
    withTimeoutRetry(() => supabase
      .from('product_prices')
      .select(`
        price, original_price, shipping_info, seller_name, product_url, affiliate_url, product_id, in_stock, vendor_id, last_updated_at, updated_at,
        vendors (id, name, logo, color, blocked_since)
      `)
      .in('product_id', familyIds)
      // Mağaza linki olmayan fiyat doğrulanamaz ve satın alınamaz: gösterilmez, en ucuz/teklif hesabına girmez.
      // (scripts/mock-prices.js bu biçimde 772 uydurma fiyat üretmişti; bkz. supabase/migrations/20261202030000_archive_mock_prices.sql)
      .neq('product_url', '')),
    supabase
      .from('price_history')
      .select('id, price, recorded_at, vendor_id, vendors(name)')
      .in('product_id', familyIds),
    // Gerçek yorumlar — sahte veri KULLANILMAZ
    supabase
      .from('product_reviews')
      .select('id, user_name, rating, comment, created_at')
      .eq('product_id', product.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);
  if (prices.error) throw new Error(`[urun] Fiyatlar okunamadı (${slug}): ${prices.error.message}`);
  if (history.error) console.error(`[UrunDetay] Fiyat geçmişi hatası (${slug}):`, history.error);

  return { product, familyPrices: latestPerListing(prices.data || []), familyHistoryRaw: history.data || [], realReviews: reviews.data };
});

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { product, familyPrices } = await getProductPageData(params.slug);

  // Gövde akışa başlamadan 404 status'u verilsin (soft 404 önlemi, bkz. kategori/[slug]).
  if (!product) notFound();
  // Yönlendirme de gövde akmadan, metadata aşamasında yapılır ki gerçek 308 status'u dönsün.
  await redirectToCanonical(product.canonical_id);

  // Başlık ve açıklama sayfadaki gerçek veriden: hangi mağazalar, en düşük güncel fiyat (lib/product-seo.ts).
  const brandObj: any = Array.isArray(product.brands) ? product.brands[0] : product.brands;
  const name = nameWithBrand(product.title, brandObj?.name);
  const fresh = buyableOffers(familyPrices.filter((p: any) => !isPriceStale(p) && Number(p.price) > 0));
  const storeNames = Array.from(new Set(fresh.map((p: any) => (Array.isArray(p.vendors) ? p.vendors[0]?.name : p.vendors?.name)).filter(Boolean))) as string[];
  const lowest = fresh.length ? Math.min(...fresh.map((p: any) => Number(p.price))) : 0;

  return generateSeoMetadata({
    title: productTitle(name, lowest, storeNames.length),
    description: productDescription(name, storeNames, lowest),
    path: routes.product(params.slug), // generateSeoMetadata SITE_URL ekler: tam URL verilirse çift domain oluşur
    imageUrl: product.image_url?.replace('http://', 'https://'),
  });
}

export default async function UrunDetay({ params }: { params: { slug: string } }) {
  const { product, familyPrices, familyHistoryRaw, realReviews } = await getProductPageData(params.slug);

  if (!product) {
    notFound();
  }
  await redirectToCanonical(product.canonical_id);

  // Geçmiş yalnızca bu ailede linkli fiyatı olan mağazalardan: uydurma fiyatların geçmiş kayıtları grafiğe girmez.
  const linkedVendorIds = new Set(familyPrices.map((p: any) => p.vendor_id));
  // Amazon fiyat geçmişi gösterilmez: ortaklık kuralı yalnız 24 saatten taze Amazon fiyatına izin veriyor.
  const familyHistory = familyHistoryRaw.filter((h: any) => linkedVendorIds.has(h.vendor_id) && !isAmazonPrice(h));

  const categoryObj: any = Array.isArray(product.categories) ? product.categories[0] : product.categories;
  const categoryName = categoryObj?.name;
  const brandObj: any = Array.isArray(product.brands) ? product.brands[0] : product.brands;
  const brandName = brandObj?.name;
  const brandHref: string | null = brandName ? routes.brand(brandSlug(brandName)) : null;
  const categorySlug: string | null = categoryObj?.slug || (categoryName ? generateSeoSlug(categoryName) : null);
  // Mağaza başlığında marka yoksa ("V8 Cyclone kablosuz süpürge") sayfa başlığında markayla gösterilir
  const displayTitle = nameWithBrand(product.title, brandName);
  // Kaynağı doğrulanmış puan yoksa (bugün hiçbir üründe yok) puan hiçbir yerde gösterilmez
  const verifiedRating = getVerifiedRating(product);
  
  const rawPrices = familyPrices || [];

  const validPrices = rawPrices.map((p: any) => {
    const isStale = isPriceStale(p, STALE_PRICE_THRESHOLD_DAYS);
    const date = priceDate(p);
    const { timeAgoText, daysDiff, hoursDiff } = getPriceTimeAgoText(p);
    const formattedDate = formatPriceDate(p);

    return { 
      ...p, 
      hoursDiff, 
      daysDiff, 
      timeAgoText, 
      formattedDate,
      isStale,
      priceDate: date
    };
  });

  const allPricesStale = validPrices.length > 0 && validPrices.every((p: any) => p.isStale);
  const minDaysDiff = validPrices.length > 0 ? Math.min(...validPrices.map((p: any) => p.daysDiff)) : 0;

  // 30 günden taze fiyatlar (fallback yok: taze yoksa lowestPrice = 0)
  // Stokta olmayan mağaza "en ucuz" sayılmaz (hiçbiri stokta değilse hepsi hesaba girer)
  const freshPrices = buyableOffers(validPrices.filter((p: any) => !p.isStale && p.price > 0));
  const lowestPrice = freshPrices.length > 0 ? Math.min(...freshPrices.map((p: any) => p.price)) : 0;
  // Amazon'un fiyatı gösterilemiyorsa (24 saatten eski ya da bilinmiyor) Amazon daha ucuz olabilir:
  // bu durumda sayfanın hiçbir yerinde kesin "en ucuz" denmez.
  const amazonPriceHidden = validPrices.some((p: any) => isAmazonPrice(p) && (p.isStale || !(Number(p.price) > 0)));
  // Güncel fiyatı olan mağazaların hiçbirinde stok yok: sayfanın hiçbir yerinde "en ucuz" ya da "hemen al" denmez
  const soldOut = allSoldOut(freshPrices);
  const soldOutText = amazonPriceHidden ? 'Fiyatını bildiğimiz mağazalarda şu an stokta yok' : 'Takip ettiğimiz mağazalarda şu an stokta yok';
  const highestPrice = freshPrices.length > 0 ? Math.max(...freshPrices.map((p: any) => p.price)) : 0;
  // Stokta olmayanlar listenin sonunda
  const sortedPrices = [...validPrices].sort((a: any, b: any) => Number(a.in_stock === false) - Number(b.in_stock === false) || a.price - b.price);

  // En ucuz vurgusu ve ana mağaza linki sadece taze satırlar arasından seçilsin
  const bestStorePrice = freshPrices.length > 0
    ? [...freshPrices].sort((a: any, b: any) => a.price - b.price)[0]
    : null;

  function trPrice(price: number) {
    return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(price)) + ' ₺';
  }

  const priceValidUntil = new Date();
  priceValidUntil.setDate(priceValidUntil.getDate() + 7); // 1 haftalık geçerlilik
  
  // JSON-LD teklifleri: yalnızca 30 günden taze fiyatlar (sayfada eski fiyatlar "güncel değil" diye soluk gösteriliyor;
  // Google'a doğrulanamayan fiyat vermemek için bilinçli olarak dışarıda). Mağaza başına tek teklif (en ucuz).
  const freshByVendor = new Map<string, any>();
  for (const sp of freshPrices) {
    const key = String(sp.vendor_id || sp.vendors?.id || sp.vendors?.name || sp.product_url);
    const prev = freshByVendor.get(key);
    if (!prev || Number(sp.price) < Number(prev.price)) freshByVendor.set(key, sp);
  }
  const offerList = Array.from(freshByVendor.values()).map((sp: any) => ({
    '@type': 'Offer',
    price: Number(sp.price),
    priceCurrency: 'TRY',
    priceValidUntil: priceValidUntil.toISOString().split('T')[0],
    itemCondition: 'https://schema.org/NewCondition',
    ...(sp.in_stock === true
      ? { availability: 'https://schema.org/InStock' }
      : sp.in_stock === false
      ? { availability: 'https://schema.org/OutOfStock' }
      : {}),
    url: sp.product_url && String(sp.product_url).startsWith('http') ? sp.product_url : routes.productCanonical(params.slug),
    seller: { '@type': 'Organization', name: sp.vendors?.name || 'Bilinmeyen Satıcı' },
  }));

  // Tek mağaza da olsa AggregateOffer: karşılaştırma sitesiyiz, satıcı değil. Tek Offer basınca Google sayfayı
  // "Satıcı girişi" sayıp kargo/iade politikası istiyordu (Search Console, 16 Aralık 2026).
  const offersSchema = offerList.length === 0
    ? undefined
    : {
        '@type': 'AggregateOffer',
        url: routes.productCanonical(params.slug),
        priceCurrency: 'TRY',
        lowPrice: Math.min(...offerList.map((o) => o.price)),
        highPrice: Math.max(...offerList.map((o) => o.price)),
        offerCount: offerList.length,
        offers: offerList,
      };

  const productLd: any = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title || 'Ürün',
    image: product.image_url ? [product.image_url.replace('http://', 'https://')] : undefined,
    description: (product.title || 'Ürün') + ' modeli en ucuz fiyat seçenekleriyle Piinti\'de! Tüm mağazaların fiyatlarını tek ekranda karşılaştırın.',
    sku: product.id.toString(),
    brand: {
      '@type': 'Brand',
      name: brandName || 'Diğer',
    },
    ...(offersSchema ? { offers: offersSchema } : {}),
    // Yalnızca kaynağı doğrulanmış puan yapısal veriye girer (bkz. lib/ratings.ts)
    aggregateRating: verifiedRating ? {
      '@type': 'AggregateRating',
      ratingValue: verifiedRating.rating,
      reviewCount: verifiedRating.reviewsCount
    } : undefined
  };

  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const recentHistory = (familyHistory || [])
    .filter((h: any) => new Date(h.recorded_at) >= ninetyDaysAgo)
    .sort((a: any, b: any) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime())
    .map((h: any) => ({
      date: h.recorded_at,
      recorded_at: h.recorded_at,
      price: h.price,
      vendor: h.vendors?.name || 'Bilinmeyen Mağaza'
    }));

  // Fiyat özeti: yalnız bu sayfadaki fiyatlardan hesaplanır (lib/price-summary.ts), en az 2 mağaza varsa gösterilir.
  const summaryLines = priceSummary(
    Array.from(freshByVendor.values()).map((sp: any) => ({
      vendorId: sp.vendor_id,
      vendor: sp.vendors?.name || 'Mağaza',
      price: Number(sp.price),
      inStock: sp.in_stock ?? null,
      updatedAt: sp.priceDate || null,
    })),
    familyHistory.map((h: any) => ({ vendorId: h.vendor_id, price: Number(h.price), at: new Date(h.recorded_at) })),
  );

  // Grafik için tüm geçmiş: pencereden önceki son kayıt, pencerenin başındaki fiyatı belirler (grafik kendisi keser).
  const chartHistory = (familyHistory || []).map((h: any) => ({
    recorded_at: h.recorded_at,
    price: h.price,
    vendor: h.vendors?.name || null,
  }));

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: routes.homeCanonical() },
      ...(categoryName ? [{ '@type': 'ListItem', position: 2, name: categoryName, item: routes.categoryCanonical(categorySlug || generateSeoSlug(categoryName)) }] : []),
      { '@type': 'ListItem', position: categoryName ? 3 : 2, name: product.title, item: routes.productCanonical(params.slug) }
    ]
  };

  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `${product.title} en ucuz nerede?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: soldOut ? `${product.title}: ${soldOutText.toLocaleLowerCase('tr')}. Son görülen en düşük fiyat ${trPrice(lowestPrice)}.` : `${product.title} için ${amazonPriceHidden ? 'fiyatı bilinen mağazalar arasında ' : ''}en düşük fiyat şu an ${lowestPrice > 0 ? trPrice(lowestPrice) : 'bulunamadı'}. Tüm mağaza fiyatlarını Piinti üzerinden karşılaştırabilirsiniz.`
        }
      },
      {
        '@type': 'Question',
        name: `${product.title} fiyatı düştü mü?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Son 90 günlük fiyat geçmişini grafiklerimizden inceleyebilir, ${product.title} fiyatının düşüp düşmediğini öğrenebilirsiniz.`
        }
      },
      // E-posta gönderimi kurulana kadar "e-posta ile haber veririz" denmez.
      ...(FeatureFlags.ENABLE_PRICE_ALERTS ? [{
        '@type': 'Question',
        name: `${product.title} için fiyat alarmı nasıl kurulur?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Fiyat alarmı butonuna tıklayarak ${product.title} ürününün belirlediğiniz fiyata düştüğünde size e-posta ile haber vermesini sağlayabilirsiniz.`
        }
      }] : []),
    ]
  };

  const analytics = soldOut
    ? { trend: 'insufficient_data', title: 'Şu an stokta yok', message: 'Ürün yeniden stoğa girdiğinde fiyat değerlendirmesi yapılır.', color: 'slate', actionText: '' }
    : analyzePriceTrend(recentHistory, lowestPrice);
  const trendTone: Record<string, string> = {
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    rose: 'border-rose-200 bg-rose-50 text-rose-800',
    indigo: 'border-blue-200 bg-blue-50 text-blue-800',
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
  };
  const freshStoreCount = freshByVendor.size;
  // Teknik özellikler: mağazadan okunan kayıtlı değerler + ürün adında açıkça yazanlar (lib/specs.js). Tahmin yok.
  const titleSpecs = specsFromTitle(product.title, { accessory: isAccessoryTitle(product.title) });
  const storedSpecs = product.specs && typeof product.specs === 'object' && !Array.isArray(product.specs) ? product.specs : {};
  const specs = Object.entries(mergeSpecs(storedSpecs, titleSpecs));
  const specsFromName = Object.keys(storedSpecs).length === 0;
  const hasImage = product.image_url && (product.image_url.startsWith('http') || product.image_url.includes('data:image'));
  const bestLink = bestStorePrice && bestStorePrice.product_url && String(bestStorePrice.product_url).startsWith('http') ? bestStorePrice : null;

  return (
    <main className="min-h-screen pb-12 bg-slate-50">
      <script
        type="application/ld+json"
        // Product yalnız teklif ya da doğrulanmış puan varken verilir: ikisi de yoksa Google "offers, review veya
        // aggregateRating eksik" hatası sayıyor (Search Console Ürün snippet'leri uyarıları, Eylül-Aralık 2026).
        dangerouslySetInnerHTML={{ __html: JSON.stringify([...(productLd.offers || productLd.aggregateRating ? [productLd] : []), breadcrumbLd, faqLd]).replace(/</g, '\\u003c') }}
      />

      <div className="container mx-auto px-4 pt-3 md:pt-4">
        {/* Breadcrumb */}
        <nav aria-label="Sayfa yolu" className="-my-2 flex items-center gap-1 text-[13px] text-slate-500 overflow-hidden whitespace-nowrap">
          <Link href="/" className="shrink-0 inline-flex items-center hover:text-primary">Ana Sayfa</Link>
          {categoryName && (
            <>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <Link prefetch={false} href={routes.category(categorySlug || generateSeoSlug(categoryName))} className="shrink-0 inline-flex items-center hover:text-primary">{categoryName}</Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 text-slate-700 truncate">{product.title}</span>
        </nav>

        {/* Üst bölüm: görsel + başlık + en ucuz fiyat */}
        <section className="mt-3 bg-white border border-slate-200 rounded-xl p-4 md:p-6 grid gap-5 md:gap-8 md:grid-cols-[minmax(0,320px)_1fr] lg:grid-cols-[minmax(0,380px)_1fr]">
          <div className="relative aspect-square w-full max-w-[240px] sm:max-w-[320px] md:max-w-[380px] mx-auto">
            <Image
              src={hasImage ? product.image_url.replace('http://', 'https://') : '/brand/piinti-logo.png'}
              alt={product.title}
              fill
              priority
              sizes="(max-width: 768px) 90vw, 380px"
              className="object-contain"
            />
            <div className="absolute top-0 right-0 flex flex-col gap-2">
              <FavoriteButton productId={product.id} />
              <ShareButton title={product.title} />
              <CompareToggle id={product.id} title={product.title} image={product.image_url} />
            </div>
          </div>

          <div className="min-w-0 flex flex-col">
            {brandName && (brandHref ? (
              <Link prefetch={false} href={brandHref} className="self-start inline-flex items-center text-sm font-semibold text-primary hover:underline">
                {brandName}
              </Link>
            ) : (
              <span className="text-sm font-semibold text-slate-600">{brandName}</span>
            ))}
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-snug">
              {displayTitle} <span className="font-normal text-slate-500">fiyatları</span>
            </h1>

            {/* Puan yalnızca kaynağıyla gösterilir (bkz. lib/ratings.ts) */}
            {verifiedRating && (
              <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-semibold">{verifiedRating.rating.toFixed(1)}</span>
                <span className="text-slate-500">{formatRatingSource(verifiedRating)}</span>
              </div>
            )}

            <VariantPicker product={product} />

            {allPricesStale && (
              <p className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                Bu fiyatlar {minDaysDiff} gün önce güncellendi, mağazadaki güncel fiyat farklı olabilir.
              </p>
            )}

            <div className="mt-4 md:mt-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
              {soldOut && bestStorePrice ? (
                <>
                  <p className="text-lg font-semibold text-rose-700">{soldOutText}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Son görülen {freshStoreCount > 1 ? 'en düşük ' : ''}fiyat: <span className="font-semibold text-slate-800">{trPrice(lowestPrice)}</span>
                    {bestStorePrice.vendors?.name && <> · {bestStorePrice.vendors.name}</>}
                    {bestStorePrice.timeAgoText && <> · {bestStorePrice.timeAgoText}</>}
                  </p>
                  {amazonPriceHidden && <p className="mt-1 text-xs text-slate-600">Bu ürün Amazon&apos;da da var. Stok ve fiyat için Amazon&apos;a da bakın.</p>}
                </>
              ) : lowestPrice > 0 && bestStorePrice ? (
                <>
                  <p className="text-[13px] text-slate-600">
                    {freshStoreCount > 1 ? `${amazonPriceHidden ? 'Fiyatı bilinen ' : ''}${freshStoreCount} mağaza içinde en ucuz` : 'Güncel fiyat'}
                    {bestStorePrice.vendors?.name && <> · <span className="font-semibold text-slate-800">{bestStorePrice.vendors.name}</span></>}
                  </p>
                  <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
                    <span className="text-3xl font-bold text-slate-900">{trPrice(lowestPrice)}</span>
                    {highestPrice > lowestPrice && (
                      <span className="pb-1 text-sm text-slate-500">en pahalısı {trPrice(highestPrice)}</span>
                    )}
                  </div>
                  {bestStorePrice.timeAgoText && <p className="mt-1 text-xs text-slate-500">Güncellendi: {bestStorePrice.timeAgoText}</p>}
                  {amazonPriceHidden && <p className="mt-1 text-xs text-slate-600">Bu ürün Amazon&apos;da da var ve orada daha ucuz olabilir. Almadan önce Amazon fiyatına da bakın.</p>}
                </>
              ) : (
                <>
                  <p className="text-[13px] text-slate-600">Güncel fiyat</p>
                  <p className="mt-1 text-lg font-semibold text-slate-700">Son 30 günde güncellenmiş fiyat yok</p>
                </>
              )}

              <div className="mt-4 flex flex-col sm:flex-row gap-2">
                {bestLink && (
                  <OutboundLink
                    href={buildOutboundLink(bestLink.vendors?.name || '', bestLink.product_url, { productAffiliateUrl: bestLink.affiliate_url }).url}
                    productId={bestLink.product_id || product.id}
                    vendorId={bestLink.vendor_id || bestLink.vendors?.id}
                    className={`inline-flex items-center justify-center gap-1.5 h-12 px-6 rounded-lg font-semibold whitespace-nowrap transition-colors ${soldOut ? 'border border-slate-300 bg-white text-slate-800 hover:border-primary hover:text-primary' : 'bg-accent hover:bg-accent-dark text-white'}`}
                  >
                    {soldOut ? 'Mağazada kontrol et' : freshStoreCount > 1 && !amazonPriceHidden ? 'En ucuz mağazaya git' : 'Mağazaya git'} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </OutboundLink>
                )}
                {rawPrices.length > 1 && (
                  <a href="#fiyatlar" className="inline-flex items-center justify-center h-12 px-6 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold whitespace-nowrap hover:border-primary hover:text-primary transition-colors">
                    Tüm fiyatları gör
                  </a>
                )}
              </div>
              {FeatureFlags.ENABLE_PRICE_ALERTS && lowestPrice > 0 && (
                <div className="mt-3">
                  <PriceAlertModal productId={product.id} productTitle={product.title} currentPrice={lowestPrice} />
                </div>
              )}
            </div>

            <div className="mt-3">
              {!soldOut && <PriceBadges priceHistory={recentHistory} currentPrice={lowestPrice} windowDays={30} />}
            </div>
          </div>
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-3 items-start">
          <div className="lg:col-span-2 space-y-4 min-w-0">
            <StoreListView productId={product.id} productTitle={product.title} prices={sortedPrices} />
            <ReportPriceButton
              productId={product.id}
              offers={Array.from(new Map(sortedPrices.map((sp: any) => [String(sp.vendor_id || sp.vendors?.id || sp.vendors?.name), sp])).values())
                .map((sp: any) => ({ vendorId: sp.vendor_id || sp.vendors?.id || null, name: sp.vendors?.name || 'Mağaza', price: Number(sp.price) > 0 && !(sp.isStale && isAmazonPrice(sp)) ? Number(sp.price) : null }))}
            />

            {/* Fiyat geçmişi */}
            <section aria-labelledby="gecmis-baslik" className="bg-white border border-slate-200 rounded-xl p-4 md:p-5">
              <h2 id="gecmis-baslik" className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2 mb-3">
                <LineChart className="w-5 h-5 text-primary" aria-hidden="true" /> Fiyat geçmişi
              </h2>
              <PriceHistoryChart historyData={chartHistory} productName={product.title} />
            </section>

            {summaryLines.length > 0 && (
              <section aria-labelledby="ozet-baslik" className="bg-white border border-slate-200 rounded-xl p-4 md:p-5">
                <h2 id="ozet-baslik" className="text-base md:text-lg font-bold text-slate-900 mb-2">Fiyat özeti</h2>
                <ul className="space-y-1.5 text-sm leading-relaxed text-slate-700">
                  {summaryLines.map((line) => <li key={line}>{line}</li>)}
                </ul>
              </section>
            )}

            {/* Teknik özellikler */}
            {specs.length > 0 && (
              <section aria-labelledby="ozellik-baslik" className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <h2 id="ozellik-baslik" className="px-4 md:px-5 py-3.5 border-b border-slate-200 text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary" aria-hidden="true" /> Teknik özellikler
                </h2>
                <dl className="divide-y divide-slate-100 text-sm">
                  {specs.map(([key, value]) => (
                    <div key={key} className="grid grid-cols-[40%_1fr] gap-3 px-4 md:px-5 py-2.5">
                      <dt className="text-slate-500">{key}</dt>
                      <dd className="text-slate-900 font-medium break-words">{typeof value === 'string' ? value : String(value)}</dd>
                    </div>
                  ))}
                </dl>
                <p className="px-4 md:px-5 py-2.5 border-t border-slate-100 text-xs text-slate-500">
                  {specsFromName ? 'Kaynak: ürün adı. Satın almadan önce mağaza sayfasından kontrol et.' : 'Kaynak: mağaza bilgileri ve ürün adı. Satın almadan önce mağaza sayfasından kontrol et.'}
                </p>
              </section>
            )}

            {/* Yalnız gerçek kullanıcı yorumu varsa gösterilir (bugün çok az üründe var) */}
            {realReviews && realReviews.length > 0 && <ReviewSummary productId={product.id} reviews={realReviews} />}
          </div>

          <aside className="space-y-4 min-w-0">
            {/* Fiyat geçmişine göre değerlendirme */}
            <section className={`rounded-xl border p-4 ${trendTone[analytics.color] || trendTone.slate}`}>
              <p className="text-xs font-semibold uppercase tracking-wide opacity-80 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Fiyat değerlendirmesi
              </p>
              <p className="mt-1.5 text-base font-bold">{analytics.title}</p>
              <p className="mt-1 text-sm leading-relaxed opacity-90">{analytics.message}</p>
              {analytics.trend !== 'insufficient_data' && analytics.actionText && (
                <p className="mt-2 text-sm font-semibold">Öneri: {analytics.actionText}</p>
              )}
            </section>

            <ScoreWidget productId={product.id} hideBestPriceBadge={amazonPriceHidden || soldOut} />

            <section className="bg-white border border-slate-200 rounded-xl p-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" /> Fiyatlar nasıl toplanır?
              </h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                Fiyatlar mağaza sitelerinden düzenli aralıklarla toplanır. Her fiyatın yanında son güncellenme zamanı yazar;
                satın almadan önce güncel fiyatı ve stoğu mağazada kontrol edin.
              </p>
            </section>
          </aside>
        </div>
      </div>

      <SimilarProducts categoryId={product.category_id} currentProductId={product.id} currentTitle={product.title} categoryName={categoryName} categorySlug={categorySlug} />

      <div className="container mx-auto px-4 space-y-4">
        <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">Benzer {categoryName || ''} modelleri</h2>
          <div className="flex flex-wrap gap-2">
            <InternalLinks categoryId={product.category_id} brandId={product.brand_id} currentProductId={product.id} currentTitle={product.title} />
          </div>
        </section>

        {/* SEO metni: yalnız sayfadaki gerçek veriden */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 text-sm text-slate-600 leading-relaxed">
          <h2 className="text-base font-bold text-slate-900 mb-2">{product.title} fiyat bilgisi</h2>
          <p>
            Piinti&apos;de <strong>{product.title}</strong> için {soldOut && bestStorePrice ? <>{soldOutText.toLocaleLowerCase('tr')}. Son görülen en düşük fiyat {bestStorePrice.vendors?.name} mağazasında <strong>{trPrice(lowestPrice)}</strong>.</> : lowestPrice > 0 && bestStorePrice ? <>en düşük fiyat şu an {bestStorePrice.vendors?.name} mağazasında <strong>{trPrice(lowestPrice)}</strong>.</> : 'son 30 günde güncellenmiş fiyat bulunmuyor.'}
            {!soldOut && highestPrice > lowestPrice && lowestPrice > 0 && <> Aynı ürünün en pahalı fiyatı <strong>{trPrice(highestPrice)}</strong>.</>}
            {' '}Fiyat geçmişi grafiğinden ürünün son aylardaki fiyat değişimini inceleyebilirsiniz.
          </p>
        </section>
      </div>
    </main>
  );
}

/**
 * Aynı ürünün renk/ölçü seçenekleri (lib/variants.js). Aynı marka ve kategoride, adı yalnız renk ya da
 * ölçüyle farklı olan ürünler. Tek indeksli sorgu; sayfa 12 saat önbellekte kaldığı için yük getirmez.
 */
async function VariantPicker({ product }: { product: any }) {
  if (product.brand_id == null || product.category_id == null) return null;
  const me = variantOf(product.title);
  const words = searchWords(me.key);
  if (!me.label || (words.length < 2 && !me.code)) return null;
  const base = () => supabase.from('products').select('id, slug, title, best_price, store_count')
    .eq('brand_id', product.brand_id).eq('category_id', product.category_id)
    .is('canonical_id', null).not('best_price', 'is', null).not('slug', 'is', null);
  // Adı aynı olanlar + (başka mağazaların farklı yazdığı) aynı model kodlu olanlar.
  const [byName, byCode] = await Promise.all([
    words.length >= 2 ? applySearchTokens(base(), words).limit(40) : Promise.resolve({ data: [], error: null }),
    me.code ? applySearchTokens(base(), [me.code]).limit(40) : Promise.resolve({ data: [], error: null }),
  ]);
  const data = [...(byName.data || []), ...(byCode.data || [])];
  if (!data.length) return null;
  const options = buildVariantOptions(
    { id: product.id, slug: product.slug, title: product.title, best_price: product.best_price, store_count: product.store_count },
    data,
  );
  if (options.length < 2) return null;
  const tl = (n: any) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Number(n));
  return (
    <nav aria-label="Seçenekler" className="mt-4">
      <p className="text-sm font-semibold text-slate-800">Seçenekler <span className="font-normal text-slate-500">({options.length})</span></p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <li key={o.id}>
            {o.current ? (
              <span aria-current="true" className="flex min-h-11 flex-col justify-center rounded-lg border-2 border-primary bg-primary/5 px-3 py-1.5 text-sm">
                <span className="font-semibold text-slate-900">{o.label}</span>
                {o.best_price != null && <span className="text-xs text-slate-600">{tl(o.best_price)} TL</span>}
              </span>
            ) : (
              <Link prefetch={false} href={routes.product(o.slug as string)} className="flex min-h-11 flex-col justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm hover:border-primary transition-colors">
                <span className="font-medium text-slate-800">{o.label}</span>
                <span className="text-xs text-slate-600">{tl(o.best_price)} TL{(o.store_count || 0) > 1 ? ` · ${o.store_count} mağaza` : ''}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

const CARD_FIELDS = `id, title, slug, image_url, category_id, store_count,
  brands (name),
  product_prices!inner (price, original_price, vendor_id, last_updated_at, updated_at, vendors(id, name, blocked_since))`;

/** Aynı kategoride, birden çok mağazada fiyatı olan ürünler: kartlı sıra. Aksesuarlar ana ürünün yanında gösterilmez. */
async function SimilarProducts({ categoryId, currentProductId, currentTitle, categoryName, categorySlug }: { categoryId: number | null; currentProductId: string; currentTitle: string; categoryName?: string; categorySlug?: string | null }) {
  if (categoryId == null) return null;
  const { data } = await supabase.from('products').select(CARD_FIELDS)
    .eq('category_id', categoryId).is('canonical_id', null).neq('id', currentProductId)
    .not('image_url', 'is', null).neq('product_prices.product_url', '')
    .order('store_count', { ascending: false }).limit(12);
  const products = (data || []).filter((p: any) => isAccessoryTitle(currentTitle) || !isAccessoryTitle(p.title)).slice(0, 10);
  return (
    <ProductRow
      title={categoryName ? `${categoryName} kategorisinde karşılaştırılanlar` : 'Benzer ürünler'}
      href={categorySlug ? routes.category(categorySlug) : undefined}
      products={products}
    />
  );
}


async function InternalLinks({ categoryId, brandId, currentProductId, currentTitle }: { categoryId: number | null, brandId: number | null, currentProductId: string, currentTitle: string }) {
  // Kategorisi ya da markası olmayan üründe o sorgu hiç atılmaz: eq(..., null) PostgREST'e "eq.null" gider ve 400 döner.
  const related = (column: 'category_id' | 'brand_id', value: number | null, limit: number) =>
    value == null
      ? Promise.resolve({ data: [] as { title: string; slug: string }[] })
      : supabase
          .from('products')
          .select('title, slug')
          .eq(column, value)
          .order('store_count', { ascending: false })
          .neq('id', currentProductId)
          .is('canonical_id', null)
          .not('slug', 'is', null)
          .limit(limit);

  const [{ data: related10 }, { data: brandRelated }] = await Promise.all([
    related('category_id', categoryId, 25),
    related('brand_id', brandId, 10),
  ]);

  // Ana ürün sayfasında kılıf, yedek filtre gibi aksesuarlar "benzer model" sayılmaz
  const allLinks = [...(related10 || []), ...(brandRelated || [])]
    .filter((v,i,a)=>a.findIndex(t=>(t.slug === v.slug))===i)
    .filter((v) => isAccessoryTitle(currentTitle) || !isAccessoryTitle(v.title))
    .slice(0, 15);

  if (allLinks.length === 0) return <span className="text-sm text-slate-500">Şu an benzer ürün yok.</span>;

  return (
    <>
      {allLinks.map((item, idx) => (
        <Link 
          key={idx} 
          prefetch={false} href={`/urunler/${item.slug}`}
          className="inline-flex items-center bg-white border border-slate-200 hover:border-primary text-slate-700 hover:text-primary px-3 py-1.5 rounded-lg text-[13px] transition-colors"
        >
          {item.title}
        </Link>
      ))}
    </>
  );
}
