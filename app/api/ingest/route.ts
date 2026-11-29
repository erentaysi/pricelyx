import { NextResponse } from 'next/server';
import { supabaseAdmin as supabase } from '@/lib/supabase';
import { generateProductSlug } from '@/lib/utils';
import { revalidatePath } from 'next/cache';
import { parsePrice, upsertPriceAndHistory } from '@/lib/matching/price-writer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Kaynağın (ör. Apify Amazon) verdiği gerçek puan ve yorum sayısı; yoksa alan hiç yazılmaz (DB varsayılanı 0).
function realRating(item: any): { rating?: number; reviews_count?: number } {
  const out: { rating?: number; reviews_count?: number } = {};
  const rating = Number(item.rating ?? item.stars);
  const reviews = Number(item.reviewsCount ?? item.ratingsTotal);
  if (Number.isFinite(rating) && rating > 0 && rating <= 5) out.rating = Math.round(rating * 10) / 10;
  if (Number.isInteger(reviews) && reviews > 0) out.reviews_count = reviews;
  return out;
}

export async function POST(request: Request) {
  try {
    // Güvenlik Koruması
    const authHeader = request.headers.get('authorization');
    const secretKey = process.env.INGEST_SECRET_KEY;
    
    if (!secretKey || authHeader !== `Bearer ${secretKey}`) {
      return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 401 });
    }

    const rawData = await request.json();
    // Eğer n8n her ürünü tek tek gönderiyorsa (obje formatı), onu listeye dönüştürerek kurtaralım:
    let productsArray = [];
    if (Array.isArray(rawData)) {
      productsArray = rawData;
    } else if (rawData && (rawData.data || rawData.items)) {
      productsArray = rawData.data || rawData.items;
    } else if (rawData && typeof rawData === 'object' && Object.keys(rawData).length > 0) {
      productsArray = [rawData]; // Tekil objeyi diziye al
    }

    if (!productsArray || productsArray.length === 0) {
      return NextResponse.json({ error: 'Geçersiz data formatı veya boş liste.' }, { status: 400 });
    }

    if (productsArray.length > 100) {
      return NextResponse.json({ error: 'Payload çok büyük. Vercel timeout riskine karşı batch başına maksimum 100 ürün gönderin.' }, { status: 413 });
    }

    // 1. Kategori Bulucu (Amazon datası çok karışık olduğu için başlığa bakarak otomatik kategori atar)
    const guessCategory = (title: string) => {
      const t = title.toLowerCase();
      if (t.includes('iphone') || t.includes('galaxy') || t.includes('telefon') || t.includes('poco') || t.includes('redmi')) return 'akilli-telefon';
      if (t.includes('macbook') || t.includes('laptop') || t.includes('vivobook') || t.includes('ideapad') || t.includes('bilgisayar')) return 'bilgisayar-laptop';
      if (t.includes('playstation') || t.includes('kulaklık') || t.includes('airpods') || t.includes('watch') || t.includes('kamera')) return 'elektronik';
      if (t.includes('süpürge') || t.includes('dyson') || t.includes('airfryer') || t.includes('philips') || t.includes('makine')) return 'ev-yasam';
      return 'elektronik'; // Varsayılan Kategori
    };

    // 2. Mevcut Marka, Kategori ve Satıcıları Ön belleğe Al (Hız İçin)
    const { data: categories } = await supabase.from('categories').select('id, slug');
    const { data: brands } = await supabase.from('brands').select('id, name');
    const { data: vendors } = await supabase.from('vendors').select('id, name');
    
    let processedCount = 0;
    let insertedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let historyCount = 0;
    // Bu batch'te fiyatı yazılan ürünlerin slug'ları: yalnızca bu sayfalar geçersiz kılınır.
    const touchedSlugs = new Set<string>();

    // 4. Diziyi Teker Teker İşle
    for (const item of productsArray) {
      try {
        // Apify Amazon verisi yapılandırmasını güvene al
        const title = item.title || item.name;
        if (!title) {
          skippedCount++;
          continue;
        }

        let extractedBrand = item.brand || 'Bilinmiyor';
        const rawPrice = item.price?.value !== undefined ? item.price.value : (item.priceAmount ?? item.price);
        // TR biçimi ("1.299,90") dahil doğru parse; 0/NaN/aşırı değer → ürünü atla (ürün de açılmaz)
        const extractedPrice = parsePrice(rawPrice);
        const rawOriginalPrice = item.originalPrice?.value !== undefined ? item.originalPrice.value : item.originalPrice;
        if (extractedPrice === null) {
          console.error(`[Ingest Trace] SKIPPED: geçersiz fiyat ${JSON.stringify(rawPrice)} | Ürün: ${title}`);
          skippedCount++;
          continue;
        }
        let imgUrl = item.image || item.imageUrl || item.thumbnailImage || item.thumbnail || '📦';
        let url = item.url || item.link || '#';

        // Markayı DB'den bul veya Ekle
        let brandObj = brands?.find(b => b.name.toLowerCase() === extractedBrand.toLowerCase());
        if (!brandObj) {
          const { data: newBrand, error: brandErr } = await supabase.from('brands').insert({ name: extractedBrand }).select().single();
          if (brandErr) console.error(`[Ingest Error] Marka eklenemedi (${extractedBrand}):`, brandErr.message);
          if (newBrand) {
            brands?.push(newBrand);
            brandObj = newBrand;
          }
        }

        // Kategoriyi tahmin et ve ID'sini bul
        const predictedSlug = guessCategory(title);
        let catObj = categories?.find(c => c.slug === predictedSlug);
        
        const cleanTitle = title.trim();
        // Ürünü Kontrol Et (daha önce eklenmiş mi?)
        const { data: existingProducts, error: existErr } = await supabase.from('products')
          .select('id, slug')
          .ilike('title', cleanTitle)
          .limit(1);
          
        if (existErr) console.error(`[Ingest Error] Ürün arama hatası (${cleanTitle}):`, existErr.message);
          
        let finalProductId = existingProducts && existingProducts.length > 0 ? existingProducts[0].id : null;
        let finalSlug: string | null = existingProducts && existingProducts.length > 0 ? existingProducts[0].slug : null;
        console.log(`[Ingest Trace] Ürün: ${cleanTitle} | Var Mı: ${finalProductId ? 'EVET (' + finalProductId + ')' : 'HAYIR'}`);

        if (!finalProductId) {
          // Yeni Ürün Ekle
          const { data: newProd, error: insertErr } = await supabase.from('products').insert({
            title: cleanTitle,
            brand_id: brandObj?.id,
            category_id: catObj?.id,
            image_url: imgUrl,
            // Puan/yorum yalnızca kaynak gerçekten veriyorsa yazılır; uydurma varsayılan YOK (tüketici mevzuatı).
            ...realRating(item),
            is_trend: item.isTrend === true
          }).select().single();
          
          if (insertErr) {
            console.error(`[Ingest Error] Ürün INSERT edilemedi (${cleanTitle}):`, insertErr.message, insertErr.details);
          } else {
            console.log(`[Ingest Trace] Yeni Ürün başarıyla eklendi: ID ${newProd?.id}`);
          }

          if (newProd) {
            finalProductId = newProd.id;
            const generatedSlug = generateProductSlug(cleanTitle, newProd.id);
            const { error: updateErr } = await supabase.from('products').update({ slug: generatedSlug }).eq('id', newProd.id);
            if (!updateErr) finalSlug = generatedSlug;
            if (updateErr) console.error(`[Ingest Error] Slug güncellenemedi (${cleanTitle}):`, updateErr.message);
          }
        }

        // 3. Satıcıyı Belirle (URL üzerinden otomatik tahmin)
        let vendorName = item.vendor || 'Bilinmiyor';
        if (vendorName === 'Bilinmiyor' && url && url !== '#') {
          try {
            const urlString = url.startsWith('http') ? url : `https://${url}`;
            const urlObj = new URL(urlString);
            let domain = urlObj.hostname.replace('www.', '');
            
            const tlds = ['.com.tr', '.co.uk', '.net.tr', '.org.tr', '.edu.tr', '.com', '.net', '.org', '.io', '.co'];
            for (const tld of tlds) {
              if (domain.endsWith(tld)) {
                domain = domain.substring(0, domain.length - tld.length);
                break;
              }
            }
            
            const parts = domain.split('.');
            vendorName = parts[parts.length - 1];
            // İlk harfi büyüt
            vendorName = vendorName.charAt(0).toUpperCase() + vendorName.slice(1);
          } catch (e) {
            // URL parse edilemezse fallback
          }
        }

        let vendorObj = vendors?.find(v => v.name.toLowerCase() === vendorName.toLowerCase());
        if (!vendorObj) {
          const { data: newVendor } = await supabase.from('vendors').insert({ name: vendorName }).select().single();
          if (newVendor) {
            vendors?.push(newVendor);
            vendorObj = newVendor;
          }
        }

        const activeVendorId = vendorObj?.id;

        // Fiyat + geçmiş: tek yazma noktası (canonical ana ürün, değişim/7 gün heartbeat, fiyat doğrulama)
        if (finalProductId && activeVendorId) {
          const res = await upsertPriceAndHistory(supabase, finalProductId, activeVendorId, extractedPrice, url, true, {
            originalPrice: rawOriginalPrice,
            shippingInfo: item.delivery || null,
          });
          if (!res.success) {
            console.error(`[Ingest Error] Fiyat yazılamadı (${cleanTitle}):`, res.error);
            skippedCount++;
            continue;
          }
          if (res.isNew) insertedCount++;
          else updatedCount++;
          if (res.historyInserted) historyCount++;
          processedCount++;
          if (finalSlug) touchedSlugs.add(finalSlug);
        } else {
          console.error(`[Ingest Trace] SKIPPED: finalProductId=${finalProductId}, activeVendorId=${activeVendorId} | Ürün: ${cleanTitle}`);
          skippedCount++;
        }
      } catch (itemErr) {
        console.error('Batch içinde tekil ürün işleme hatası:', itemErr);
        // Hatayı yut ve diğer ürüne devam et (Tüm batch çökmesin!)
        skippedCount++;
        continue;
      }
    }

    // Önbellek yenileme (Vercel Active CPU için hedefli):
    // Eskiden her batch'te TÜM ürün/kategori sayfaları ve ana sayfa geçersiz kılınıyordu; bir scrape turunda
    // onlarca batch olduğu için ISR fiilen hiç çalışmıyor, botlar her sayfayı yeniden render ettiriyordu.
    // - Her batch: yalnızca bu batch'te fiyatı yazılan ürün sayfaları (render etmez, sadece eskimiş işaretler).
    // - Tur sonu: n8n turun SON batch isteğine ?revalidate=all eklerse (POST /api/ingest?revalidate=all)
    //   ana sayfa, kategori ve marka sayfaları bir kez yenilenir. Boş gövdeli istek 400 döner; son batch'le gönder.
    //   Göndermezse bu sayfalar zaten en geç 1 saatte (revalidate = 3600) kendiliğinden yenilenir.
    touchedSlugs.forEach((slug) => revalidatePath(`/urunler/${slug}`));
    const revalidateAll = new URL(request.url).searchParams.get('revalidate') === 'all';
    if (revalidateAll) {
      revalidatePath('/kategori/[slug]', 'page');
      revalidatePath('/marka/[slug]', 'page');
      revalidatePath('/', 'page');
    }

    return NextResponse.json({ 
      success: true, 
      message: `${processedCount} adet ürün Apify üzerinden başarıyla işlendi!`,
      stats: {
        received: productsArray.length,
        inserted: insertedCount,
        updated: updatedCount,
        skipped: skippedCount,
        historyRows: historyCount,
        revalidatedProductPages: touchedSlugs.size,
        revalidatedListings: revalidateAll
      }
    });

  } catch (error: any) {
    console.error('Ingest API Error:', error);
    return NextResponse.json({ success: false, error: 'Sunucu hatası oluştu.' }, { status: 500 });
  }
}
