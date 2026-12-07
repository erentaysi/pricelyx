import { notFound, permanentRedirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { extractIdFromSlug, appendAffiliateTag, generateSeoSlug } from '@/lib/utils';
import { routes } from '@/lib/routes';
import SearchForm from '@/app/components/SearchForm';
import Link from 'next/link';
import PriceHistoryChart from '@/app/components/PriceHistoryChart';
import dynamic from 'next/dynamic';
const PriceAlertModal = dynamic(() => import('@/app/components/PriceAlertModal'), { ssr: false });
import ReviewSummary from '@/app/components/ReviewSummary';
import PriceBadges from '@/app/components/PriceBadges';
import StoreListView from '@/app/components/StoreListView';
import OutboundLink from '@/app/components/OutboundLink';
import { buildOutboundLink } from '@/lib/affiliate';
import FavoriteButton from '@/app/components/FavoriteButton';
import AiCoachWidget from '@/app/components/AiCoachWidget';
import ScoreWidget from '@/app/components/ScoreWidget';
import ShareButton from '@/app/components/ShareButton';
import { isAccessoryTitle } from '@/lib/matching/product-matching';
import { 
  Star, 
  Truck, 
  Store, 
  LineChart, 
  Package, 
  ChevronRight,
  ShieldCheck,
  Zap,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { analyzePriceTrend } from '@/lib/analytics';
import { 
  priceDate, 
  isPriceStale, 
  isAmazonPrice,
  formatPriceDate, 
  getPriceTimeAgoText, 
  STALE_PRICE_THRESHOLD_DAYS 
} from '@/lib/price-utils';
import Image from 'next/image';
import { Metadata } from 'next';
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

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const { data: product } = await supabase
    .from('products')
    .select('id, title, canonical_id, categories(name), brands(name), image_url')
    .eq('slug', params.slug)
    .single();

  // Gövde akışa başlamadan 404 status'u verilsin (soft 404 önlemi, bkz. kategori/[slug]).
  if (!product) notFound();
  // Yönlendirme de gövde akmadan, metadata aşamasında yapılır ki gerçek 308 status'u dönsün.
  await redirectToCanonical(product.canonical_id);

  const categoryObj: any = Array.isArray(product.categories) ? product.categories[0] : product.categories;
  const categoryName = categoryObj?.name || 'Kategori';
  const brandObj: any = Array.isArray(product.brands) ? product.brands[0] : product.brands;
  const brandName = brandObj?.name || '';

  // Açıklama sayfadaki gerçek veriden: hangi mağazalar, en düşük güncel fiyat. (Eskiden her üründe "Trendyol, Amazon ve
  // Hepsiburada" yazıyordu; o mağazalarda olmayan ürünlerde yanlış bilgiydi.) Kopya (birleşmiş) ürünlerin fiyatları da sayılır.
  const { data: family } = await supabase.from('products').select('id').eq('canonical_id', product.id);
  const familyIds = [product.id, ...(family || []).map((f: any) => f.id)];
  const freshSince = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: offers } = await supabase
    .from('product_prices')
    .select('price, vendors(name)')
    .in('product_id', familyIds)
    .neq('product_url', '')
    .gte('updated_at', freshSince);
  const storeNames = Array.from(new Set((offers || []).map((o: any) => (Array.isArray(o.vendors) ? o.vendors[0]?.name : o.vendors?.name)).filter(Boolean))) as string[];
  const prices = (offers || []).map((o: any) => Number(o.price)).filter((p) => p > 0);
  const lowest = prices.length ? new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(Math.min(...prices))) : null;
  const named = brandName && !product.title.toLowerCase().startsWith(brandName.toLowerCase()) ? `${brandName} ${product.title}` : product.title;

  const title = `${product.title} Fiyatları | En Uygun Fiyat`;
  const description = lowest
    ? `${named}: ${storeNames.length > 1 ? `${storeNames.length} mağazada` : storeNames[0] || 'mağazada'} en düşük fiyat ${lowest} TL. ${storeNames.length > 1 ? `${storeNames.slice(0, 4).join(', ')} fiyatlarını karşılaştırın,` : 'Güncel fiyatı ve'} fiyat geçmişini inceleyin.`
    : `${named} fiyat geçmişi ve mağaza fiyatları. Ürünün güncel fiyatı geldiğinde burada karşılaştırabilirsiniz.`;
  const canonicalPath = routes.product(params.slug); // generateSeoMetadata SITE_URL ekler: tam URL verilirse çift domain oluşur

  return generateSeoMetadata({
    title,
    description,
    path: canonicalPath,
    imageUrl: product.image_url?.replace('http://', 'https://'),
  });
}

export default async function UrunDetay({ params }: { params: { slug: string } }) {
  const { data: product } = await supabase
    .from('products')
    .select(`
      *,
      asin,
      brands (name),
      categories (name)
    `)
    .eq('slug', params.slug)
    .single();

  if (!product) {
    notFound();
  }
  await redirectToCanonical(product.canonical_id);

  // AŞAMA 2: Canonical Aile Tespiti (Parent-Child birleştirmesi)
  let familyIds = [product.id];
  if (product.canonical_id) {
    // Bu ürün bir child ise, parent'ı ve diğer child'ları bul
    const { data: siblings } = await supabase.from('products').select('id').eq('canonical_id', product.canonical_id);
    familyIds.push(product.canonical_id);
    if (siblings) siblings.forEach((s: any) => familyIds.push(s.id));
  } else {
    // Bu ürün bir parent ise, child'ları bul
    const { data: children } = await supabase.from('products').select('id').eq('canonical_id', product.id);
    if (children) children.forEach((c: any) => familyIds.push(c.id));
  }
  familyIds = Array.from(new Set(familyIds)); // Tekilleştir

  // Tüm ailenin güncel fiyatlarını çek
  const { data: familyPrices, error: familyPricesError } = await supabase
    .from('product_prices')
    .select(`
      price, original_price, shipping_info, product_url, affiliate_url, product_id, in_stock, vendor_id, last_updated_at, updated_at,
      vendors (id, name, logo, color)
    `)
    .in('product_id', familyIds)
    // Mağaza linki olmayan fiyat doğrulanamaz ve satın alınamaz: gösterilmez, en ucuz/teklif hesabına girmez.
    // (scripts/mock-prices.js bu biçimde 772 uydurma fiyat üretmişti; bkz. supabase/migrations/20261202030000_archive_mock_prices.sql)
    .neq('product_url', '');

  if (familyPricesError) {
    console.error(`[UrunDetay] Fiyat sorgusu hatası (familyIds: ${JSON.stringify(familyIds)}):`, familyPricesError);
  }

  // Tüm ailenin geçmiş fiyatlarını çek
  const { data: familyHistoryRaw, error: familyHistoryError } = await supabase
    .from('price_history')
    .select('id, price, recorded_at, vendor_id, vendors(name)')
    .in('product_id', familyIds);
  // Geçmiş yalnızca bu ailede linkli fiyatı olan mağazalardan: uydurma fiyatların geçmiş kayıtları grafiğe girmez.
  const linkedVendorIds = new Set((familyPrices || []).map((p: any) => p.vendor_id));
  // Amazon fiyat geçmişi gösterilmez: ortaklık kuralı yalnız 24 saatten taze Amazon fiyatına izin veriyor.
  const familyHistory = (familyHistoryRaw || []).filter((h: any) => linkedVendorIds.has(h.vendor_id) && !isAmazonPrice(h));

  if (familyHistoryError) {
    console.error(`[UrunDetay] Fiyat geçmişi hatası (familyIds: ${JSON.stringify(familyIds)}):`, familyHistoryError);
  }

  if (!product) {
    notFound();
  }

  // Gerçek yorumları çek — sahte veri KULLANILMAZ
  const { data: realReviews } = await supabase
    .from('product_reviews')
    .select('id, user_name, rating, comment, created_at')
    .eq('product_id', product.id)
    .order('created_at', { ascending: false })
    .limit(20);

  const categoryObj: any = Array.isArray(product.categories) ? product.categories[0] : product.categories;
  const categoryName = categoryObj?.name;
  const brandObj: any = Array.isArray(product.brands) ? product.brands[0] : product.brands;
  const brandName = brandObj?.name;
  // Mağaza başlığında marka yoksa ("V8 Cyclone kablosuz süpürge") sayfa başlığında markayla gösterilir
  const displayTitle = brandName && !product.title.toLocaleLowerCase('tr').includes(brandName.toLocaleLowerCase('tr'))
    ? `${brandName} ${product.title}`
    : product.title;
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
  const freshPrices = validPrices.filter((p: any) => !p.isStale && p.price > 0);
  const lowestPrice = freshPrices.length > 0 ? Math.min(...freshPrices.map((p: any) => p.price)) : 0;
  const highestPrice = freshPrices.length > 0 ? Math.max(...freshPrices.map((p: any) => p.price)) : 0;
  const sortedPrices = [...validPrices].sort((a: any, b: any) => a.price - b.price);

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

  const offersSchema = offerList.length === 0
    ? undefined
    : offerList.length === 1
    ? offerList[0]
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

  // AI Coach yalnızca karşılaştırılacak veri varken çağrılır (en az 2 mağaza + 2 geçmiş kaydı); boş analizden dürüst.
  const aiCoachReady = new Set(rawPrices.map((p: any) => p.vendor_id)).size >= 2 && recentHistory.length >= 2;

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
      ...(categoryName ? [{ '@type': 'ListItem', position: 2, name: categoryName, item: routes.categoryCanonical(generateSeoSlug(categoryName)) }] : []),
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
          text: `${product.title} için en düşük fiyat şu an ${lowestPrice > 0 ? trPrice(lowestPrice) : 'bulunamadı'}. Tüm mağaza fiyatlarını Piinti üzerinden karşılaştırabilirsiniz.`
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

  return (
    <main className="min-h-screen pb-16 bg-gray-50">
      <script
        type="application/ld+json"
        // Product yalnız teklif ya da doğrulanmış puan varken verilir: ikisi de yoksa Google "offers, review veya
        // aggregateRating eksik" hatası sayıyor (Search Console Ürün snippet'leri uyarıları, Eylül-Aralık 2026).
        dangerouslySetInnerHTML={{ __html: JSON.stringify([...(productLd.offers || productLd.aggregateRating ? [productLd] : []), breadcrumbLd, faqLd]).replace(/</g, '\\u003c') }}
      />
      <div className="bg-white border-b border-slate-100 py-6 sticky top-0 z-40 shadow-sm backdrop-blur-md bg-white/90">
        <div className="max-w-7xl mx-auto px-6">
           <SearchForm />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 mt-12">
        {/* Breadcrumb */}
        <div className="text-xs font-bold text-slate-400 mb-8 flex items-center gap-2 uppercase tracking-widest">
           <Link href="/" className="hover:text-primary transition-colors">Ana Sayfa</Link>
           <ChevronRight className="w-3 h-3" />
           {categoryName && (
             <>
               <Link href={routes.category(generateSeoSlug(categoryName))} className="hover:text-primary transition-colors">{categoryName}</Link>
               <ChevronRight className="w-3 h-3" />
             </>
           )}
           <span className="text-slate-800">{product.title}</span>
        </div>

        <div className="flex flex-col lg:flex-row gap-12">
          {/* Visual Column */}
          <div className="w-full lg:w-1/3">
            <div className="bg-white shadow-2xl shadow-slate-200/50 border border-slate-100 aspect-square rounded-[2.5rem] flex items-center justify-center relative p-12 overflow-hidden transition-all duration-500 hover:shadow-primary/5 group">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-50 to-white opacity-50"></div>
               {/* "Trend" etiketi kaldırıldı: ürünlerin %86'sında işaretliydi, bilgi taşımıyordu. */}
               <div className="w-full h-full flex items-center justify-center relative z-10">
                 {(!product.image_url || !(product.image_url?.startsWith('http') || product.image_url?.includes('data:image'))) ? (
                    <div className="relative w-full h-full opacity-60 mix-blend-multiply transition-opacity duration-700 hover:opacity-100">
                      <Image src="/logo.jpg" alt="Görsel Bekleniyor" fill priority className="object-contain p-8" />
                    </div>
                 ) : (
                    <div className="relative w-full h-full">
                      <Image 
                        src={product.image_url.replace('http://', 'https://')} 
                        alt={`${product.title} - Piinti Fiyat Karşılaştırması`}
                        fill
                        priority
                        sizes="(max-width: 640px) 100vw, 400px"
                        className="object-contain group-hover:scale-105 transition-transform duration-700" 
                      />
                    </div>
                  )}
               </div>
               
               <div className="absolute top-6 right-6 flex flex-col gap-3 z-10">
                 <FavoriteButton productId={product.id} />
                 <ShareButton title={product.title} />
               </div>
            </div>
            


          </div>

          {/* Details Column */}
          <div className="w-full lg:w-2/3">
            {brandName && (
              <div className="mb-4 flex items-center gap-2">
                <span className="bg-primary/10 text-primary text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-tighter border border-primary/20">{brandName}</span>
              </div>
            )}

          <h1 className="text-4xl md:text-5xl font-black text-slate-900 mb-6 leading-tight tracking-tighter">
            {displayTitle} <span className="text-slate-400 font-medium">Fiyatları</span>
          </h1>
            
            {/* Puan yalnızca kaynağıyla gösterilir (bkz. lib/ratings.ts). Kaynağı doğrulanamayan puan,
                "doğrulanmış yorum" ve "%100 orijinal ürün" iddiaları kaldırıldı. */}
            {verifiedRating ? (
              <div className="flex flex-wrap items-center gap-6 mb-10 pb-10 border-b border-dashed border-slate-200">
                <div className="flex items-center gap-2 bg-amber-50 text-amber-700 px-4 py-2 rounded-2xl text-sm font-black border border-amber-100">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" /> {verifiedRating.rating.toFixed(1)}
                </div>
                <span className="text-slate-400 text-sm font-bold tracking-tight">{formatRatingSource(verifiedRating)}</span>
              </div>
            ) : (
              <div className="mb-10 pb-10 border-b border-dashed border-slate-200" />
            )}

            {/* Tüm Fiyatlar 30 Günden Eskiyse Uyarı Notu */}
            {allPricesStale && (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-3 text-amber-800 text-sm font-semibold">
                <span className="text-xl">⚠️</span>
                <span>Bu fiyatlar {minDaysDiff} gün önce güncellendi, mağazadaki güncel fiyat farklı olabilir.</span>
              </div>
            )}

            {/* Lowest Price Banner */}
            <div className="bg-slate-900 p-8 rounded-[2rem] mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between shadow-2xl shadow-slate-900/10 border border-slate-800 gap-8">
              <div>
                <p className="text-xs font-bold text-slate-500 mb-2 uppercase tracking-widest">En Rekabetçi Fiyat</p>
                <p className="text-5xl font-black text-white tracking-tighter">{lowestPrice > 0 ? trPrice(lowestPrice) : 'Fiyat Yok'}</p>
              </div>
              <div className="flex flex-col items-center gap-4 w-full sm:w-auto">
                {FeatureFlags.ENABLE_PRICE_ALERTS && (
                  <PriceAlertModal productId={product.id} productTitle={product.title} currentPrice={lowestPrice} />
                )}
                {bestStorePrice && bestStorePrice.product_url && bestStorePrice.product_url.startsWith('http') && (
                  <OutboundLink
                    href={buildOutboundLink(bestStorePrice.vendors?.name || '', bestStorePrice.product_url, { productAffiliateUrl: bestStorePrice.affiliate_url }).url}
                    productId={bestStorePrice.product_id || product.id}
                    vendorId={bestStorePrice.vendor_id || bestStorePrice.vendors?.id}
                    className="bg-white hover:bg-slate-100 text-slate-900 font-black h-14 px-10 rounded-2xl shadow-xl transition-all duration-300 hover:-translate-y-1 w-full sm:w-auto flex items-center justify-center gap-3 group"
                  >
                    Mağazaya İlerle <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </OutboundLink>
                )}
              </div>
            </div>

            {/* Dinamik Fiyat Rozetleri — price_history'den gerçek hesaplama */}
            <PriceBadges
              priceHistory={recentHistory}
              currentPrice={lowestPrice}
              windowDays={30}
            />

            {/* FİYAT GEÇMİŞİ */}
            <div className="bg-white p-8 rounded-[2rem] mb-10 border border-slate-100 shadow-xl shadow-slate-100/50 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-2 h-full bg-primary opacity-10"></div>
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-xl font-bold flex items-center gap-3 text-slate-900 leading-none mb-2">
                      <LineChart className="w-6 h-6 text-primary" /> Fiyat Geçmişi Analizi
                    </h3>
                    
                  </div>
                </div>
                

                
                <PriceHistoryChart historyData={chartHistory} productName={product.title} />
            </div>

            {/* AI PREDICTOR / BEKLENTİ ANALİZİ */}
            {(() => {
              const analytics = analyzePriceTrend(recentHistory, lowestPrice);

              if (analytics.trend === 'insufficient_data') {
                return (
                  <div className="bg-slate-900/5 border border-slate-200/80 p-6 rounded-[2rem] mb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-slate-600">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-slate-200/60 text-slate-500 flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-800 uppercase tracking-tight">Fiyat değerlendirmesi: {analytics.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{analytics.message}</p>
                      </div>
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest bg-slate-200 text-slate-600 px-4 py-2 rounded-xl text-center shrink-0">
                      Veri Toplanıyor
                    </span>
                  </div>
                );
              }

              return (
                <div className="bg-slate-900 p-8 rounded-[2rem] mb-10 border border-slate-800 shadow-2xl relative overflow-hidden group">
                  <div className={`absolute top-0 right-0 w-64 h-64 bg-${analytics.color}-500/20 rounded-full blur-[100px] -mr-32 -mt-32 transition-colors duration-1000`}></div>
                  
                  <div className="flex items-center gap-2 mb-6">
                    <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest text-slate-400">Fiyat geçmişine göre değerlendirme</span>
                  </div>

                  <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-6">
                      <div className={`w-20 h-20 bg-${analytics.color}-500 text-white rounded-3xl flex items-center justify-center shadow-xl shadow-${analytics.color}-500/20 border border-white/10 relative overflow-hidden`}>
                        <div className="absolute inset-0 bg-white/20 mix-blend-overlay"></div>
                        <LineChart className="w-9 h-9" />
                      </div>
                      <div>
                        <h3 className="text-white font-black text-2xl mb-1 tracking-tight">{analytics.title}</h3>
                        <p className="text-slate-400 text-sm font-medium leading-relaxed max-w-sm">
                          {analytics.message}
                        </p>
                      </div>
                    </div>
                    
                    <div className="w-full md:w-auto flex flex-col gap-3">
                      <div className="bg-white/5 backdrop-blur border border-white/10 p-4 rounded-2xl text-center md:text-left">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Öneri</p>
                        <p className={`text-lg font-black text-${analytics.color}-400 uppercase tracking-tighter`}>
                          {analytics.actionText}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            <StoreListView productId={product.id} prices={sortedPrices} />
          </div>
        </div>

        {/* ReviewSummary — gerçek veritabanı yorumları geçilir; yorum yoksa dürüst boş durum gösterilir */}
        <ReviewSummary productId={product.id} reviews={realReviews || []} />

        {/* Specs and Analytics Section */}
        <div className="mt-24 border-t border-slate-200 pt-24 grid md:grid-cols-2 gap-20">
             <section>
                <div className="flex items-center gap-4 mb-10">
                  <div className="w-12 h-12 bg-white shadow-xl rounded-2xl flex items-center justify-center text-primary border border-slate-100"><Package className="w-6 h-6" /></div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">Teknik Özellikler</h2>
                </div>
                <div className="space-y-2">
                  {product.specs && Object.keys(product.specs).length > 0 ? (
                    Object.entries(product.specs).map(([key, value]) => (
                      <div key={key} className="flex border-b border-slate-50 pb-4 pt-4 last:border-0 hover:bg-white hover:px-4 hover:shadow-lg hover:shadow-slate-100 transition-all duration-300 rounded-xl group">
                        <span className="w-1/3 text-slate-400 font-bold text-xs uppercase tracking-widest group-hover:text-primary transition-colors">{key}</span>
                        <span className="w-2/3 text-slate-800 font-bold">{typeof value === 'string' ? value : String(value)}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-slate-400 font-medium text-sm">Bu ürün için teknik özellik bilgisi henüz yok.</p>
                  )}
                </div>
             </section>
             
             <section className="bg-gradient-to-br from-slate-900 to-black rounded-[3rem] p-12 text-center text-white shadow-2xl relative overflow-hidden group">
                <div className="absolute inset-0 bg-primary opacity-5 mix-blend-overlay"></div>
                <div className="relative z-10">
                  <div className="w-20 h-20 bg-white/10 backdrop-blur rounded-[2rem] flex items-center justify-center text-primary border border-white/10 mx-auto mb-8 shadow-2xl group-hover:scale-110 transition-transform duration-500">
                    <ShieldCheck className="w-10 h-10" />
                  </div>
                  <h2 className="text-2xl font-bold mb-4 tracking-tight">Fiyatlar nasıl toplanır?</h2>
                  <p className="text-slate-300 text-sm leading-relaxed max-w-md mx-auto">
                    Fiyatlar mağaza sitelerinden düzenli aralıklarla toplanır. Her fiyatın yanında son güncellenme
                    zamanı gösterilir; satın almadan önce güncel fiyatı ve stok durumunu mağazada kontrol edin.
                  </p>
                </div>
             </section>
         </div>

         {/* SEO DYNAMIC CONTENT BLOCK */}
         <div className="mt-16 bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm text-sm text-slate-600 leading-loose">
            <h3 className="text-lg font-black text-slate-900 mb-4">{product.title} Hakkında Fiyat Bilgisi</h3>
            <p>
              Şu an Piinti veritabanında <strong>{product.title}</strong> için {lowestPrice > 0 && bestStorePrice ? <>en ucuz fiyat {bestStorePrice.vendors?.name} üzerinde <strong>{trPrice(lowestPrice)}</strong> olarak görüntülenmektedir.</> : "son 7 günde güncellenmiş fiyat bulunmuyor."}
              {highestPrice > lowestPrice && lowestPrice > 0 && <> Piyasada bu ürün <strong>{trPrice(highestPrice)}</strong> seviyesine kadar çıkabilmektedir.</>} 
              {product.price_history && product.price_history.length > 0 && <> Ayrıca, ürünün son 90 günlük <strong>fiyat geçmişi grafiğine</strong> baktığımızda piyasadaki anlık fiyat değişimlerini ve en uygun alım fırsatlarını gözlemleyebilirsiniz.</>}
              Kullanıcı yorumları, teknik özellikleri ve mağaza güvenilirlik puanlarını inceleyerek <em>{brandName}</em> marka bu modeli en güvenli ve en uygun fiyata satın alabilirsiniz.
            </p>
          </div>
        </div>

        {/* AI Coach + Score Widget (Side by Side on Desktop) */}
        <div className="mt-12 max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
           <div className="lg:col-span-2">
             {aiCoachReady ? (
               <AiCoachWidget productId={product.id} />
             ) : (
               <div className="bg-slate-50 rounded-3xl p-6 mb-8 border border-slate-100 text-sm font-medium text-slate-500">
                 AI Coach analizi için bu üründe henüz yeterli veri yok: en az 2 mağaza fiyatı ve fiyat geçmişi gerekiyor.
               </div>
             )}
           </div>
           <div>
             <ScoreWidget productId={product.id} />
           </div>
        </div>

        {/* INTERNAL LINKING (SEO) */}
        <div className="mt-12 mb-8 pt-8 border-t border-slate-200 max-w-7xl mx-auto px-6">
           <h3 className="text-xl font-black text-slate-900 mb-6 uppercase tracking-tight">Benzer {categoryName} Modelleri</h3>
           <div className="flex flex-wrap gap-3">
             <InternalLinks categoryId={product.category_id} brandId={product.brand_id} currentProductId={product.id} currentTitle={product.title} />
           </div>
        </div>
      </main>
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

  if (allLinks.length === 0) return <span className="text-sm text-slate-400 italic">Şu an benzer ürün bulunmamaktadır.</span>;

  return (
    <>
      {allLinks.map((item, idx) => (
        <Link 
          key={idx} 
          href={`/urunler/${item.slug}`}
          className="bg-white border border-slate-200 hover:border-primary text-slate-600 hover:text-primary px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-sm"
        >
          {item.title}
        </Link>
      ))}
    </>
  );
}
