require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const { parsePrice, upsertPriceAndHistory } = require('../lib/matching/price-writer');
const matching = require('../lib/matching/product-matching');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gocwltgntiiklxwljdin.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

// =====================================================
// AKILLI ÜRÜN EŞLEŞTİRME MOTORU (Piinti Product Matcher)
// =====================================================

// Eşleştirme mantığı artık ortak modülde: lib/matching/product-matching.js
// (barkod → marka + model kodu → normalize başlık; eşleşme canonical ANA ürüne gider).
// Bu dosya 11 büyük mağaza scraper'ının (scripts/scraper-*.js) giriş noktası olarak kalır.
const { normalizeTitle, matchOrCreateProduct } = matching;

/** Geriye dönük: scripts/merge-duplicates.js kullanıyor. Normalize başlıklar arası Jaccard. */
function similarityScore(title1, title2) {
  const words1 = new Set(title1.split(' ').filter(w => w.length >= 2));
  const words2 = new Set(title2.split(' ').filter(w => w.length >= 2));
  if (words1.size === 0 || words2.size === 0) return 0;
  const intersection = [...words1].filter(w => words2.has(w)).length;
  return intersection / new Set([...words1, ...words2]).size;
}

/**
 * Ürün başlığından marka adını çıkarır.
 */
function extractBrand(title) {
  const t = title.trim();
  // İlk kelimeyi marka olarak al (çoğu durumda doğru)
  const firstWord = t.split(/\s+/)[0];
  // Bazı yaygın iki kelimelik markalar
  const twoWordBrands = ['Samsung Galaxy', 'LG Electronics', 'De\'Longhi'];
  for (const brand of twoWordBrands) {
    if (t.toLowerCase().startsWith(brand.toLowerCase())) return brand;
  }
  return firstWord;
}

/**
 * Ürün başlığından kategori slug'ını belirler.
 */
function detectCategory(title) {
  const t = normalizeTitle(title);
  
  // Kitap/Kılavuz her şeyden önce kontrol edilmeli
  if (t.includes('kitap') || t.includes('roman') || t.includes('nuls') || t.includes('manuel') || t.includes('guide') || t.includes('dergi') || t.split(' ').includes('book'))
    return 'kitap-hobi';

  if ((t.includes('telefon') || t.includes('iphone') || t.includes('galaxy s') || t.includes('galaxy a') || t.includes('poco') || t.includes('pixel')) && !t.includes('kilif') && !t.includes('kablo')) 
    return 'akilli-telefon';
  if (t.includes('playstation') || t.includes('xbox') || t.includes('nintendo') || t.includes('konsol') || t.includes('dualsense') || t.includes('gamepad') || t.includes('joy con'))
    return 'oyun-konsollari';
  if (t.includes('kosu') || t.includes('fitness') || t.includes('halter') || t.includes('yoga') || t.includes('spor') || t.includes('bisiklet') || t.includes('dambil') || t.includes('pilates'))
    return 'spor-outdoor';
  if (t.includes('supurge') || t.includes('airfryer') || t.includes('dyson') || t.includes('robot') || t.includes('kahve makine') || t.includes('cay makine') || t.includes('mikser') || t.includes('utu') || t.includes('blender') || t.includes('kahve'))
    return 'ev-yasam';
  if (t.includes('laptop') || t.includes('bilgisayar') || t.includes('macbook') || t.includes('notebook') || t.includes('monitor') || t.includes('mouse') || t.includes('klavye'))
    return 'bilgisayar-laptop';
  if (t.includes('parfum') || t.includes('tiras') || t.includes('epilasyon') || t.includes('kurutma') || t.includes('sac duzlestirici') || t.includes('kozmetik'))
    return 'kozmetik';
    
  return 'elektronik'; // default
}

/**
 * Ana fonksiyon: Bir scraper ürününü veritabanıyla eşleştirip kaydeder.
 * Eğer ürün zaten varsa, o ürüne yeni mağaza fiyatını ekler.
 * Yoksa yeni ürün oluşturup fiyat ekler.
 */
async function matchAndSaveProduct({ title, price: rawPrice, originalPrice, image, url, vendorId, shippingInfo, brand, barcode }) {
  const price = parsePrice(rawPrice);
  if (!title || price === null) return null;
  
  // Başlığı temizle
  let cleanTitle = title.replace(/(Prime Üyelerine Özel|Fırsat|Günün Fırsatı|Bedava Kargo|Ücretsiz Kargo|Kargo Bedava|Hızlı Teslimat|Fırsat Ürünü|Yarın Kapında|Teslimat Bilgisi|Hızlı Teslimat|Amazon'un Seçimi)/gi, '').trim();
  if (cleanTitle.length < 5) return null;
  
  // Kategoriler ve markalar cache'i
  if (!matchAndSaveProduct._cache) {
    const { data: cats } = await supabase.from('categories').select('id, slug');
    const { data: brands } = await supabase.from('brands').select('id, name');
    matchAndSaveProduct._cache = { categories: cats || [], brands: brands || [] };
  }
  const { categories, brands } = matchAndSaveProduct._cache;
  
  const brandName = brand || extractBrand(cleanTitle);
  const catObj = categories.find(c => c.slug === detectCategory(cleanTitle));

  let productId;
  try {
    const res = await matchOrCreateProduct(supabase, {
      title: cleanTitle,
      brand: brandName,
      barcode: barcode || null,
      categoryId: catObj?.id || null,
      imageUrl: image || null,
      url: url || null,
    }, { brandsCache: brands });
    productId = res.productId;
  } catch (err) {
    console.error(`[Ürün eklenemedi] ${cleanTitle}: ${err.message}`);
    return null;
  }

  // Tek yazma noktası: canonical ana ürün + price_history (değişim / 7 gün heartbeat).
  // Eskiden güncellemede price_history yazılmıyordu ve original_price = price*1.08 uyduruluyordu.
  const res = await upsertPriceAndHistory(supabase, productId, vendorId, price, url, true, {
    originalPrice,
    shippingInfo: shippingInfo || null,
    canonicalResolved: true,
  });
  if (!res.success) {
    console.error(`[Fiyat yazılamadı] ${cleanTitle}: ${res.error}`);
    return null;
  }
  return res.productId;
}

/**
 * Vendor'u bul veya oluştur.
 */
async function getOrCreateVendor(name, logo, color) {
  const { data: existing } = await supabase.from('vendors').select('id').eq('name', name).single();
  if (existing) return existing.id;
  
  const { data: newV } = await supabase.from('vendors').insert({ name, logo, color }).select().single();
  return newV?.id || null;
}

// Cache'i temizle (her scraper çalıştığında)
function clearCache() {
  matchAndSaveProduct._cache = null;
}

module.exports = {
  normalizeTitle,
  similarityScore,
  matchAndSaveProduct,
  getOrCreateVendor,
  extractBrand,
  detectCategory,
  clearCache,
  supabase
};
