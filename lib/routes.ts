/**
 * Centralized Route Helpers for Piinti Programmatic SEO
 * Gelicekte URL yapısı (Örn: /urunler -> /kategori/marka/urun) değişirse sadece bu dosya düzenlenecek.
 */

// Tek canonical adres: hosting'de diğer alan adı (www / www'suz) buna 301 yönlendirilmeli.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.piinti.com').replace(/\/$/, '');
const BASE_URL = SITE_URL;

/**
 * Sunucunun kendini (ya da Apify'ın bizi) çağıracağı adres. Vercel production'da isteğin geldiği adres
 * korumalı bir *.vercel.app deployment linki olabilir (dışarıdan 401); bu yüzden orada herkese açık alan adı kullanılır.
 */
export function selfOrigin(request: Request): string {
  return process.env.VERCEL_ENV === 'production' ? SITE_URL : new URL(request.url).origin;
}

export const routes = {
  home: () => '/',
  homeCanonical: () => `${BASE_URL}/`,
  
  // Ürün Detay
  product: (slug: string) => `/urunler/${slug}`,
  productCanonical: (slug: string) => `${BASE_URL}/urunler/${slug}`,
  
  // Kategori (Programmatic)
  category: (slug: string) => `/kategori/${slug}`,
  categoryCanonical: (slug: string) => `${BASE_URL}/kategori/${slug}`,

  // Kategorinin 2. ve sonraki sayfaları (1. sayfa kategorinin kendi adresi)
  categoryPage: (slug: string, page: number) => page <= 1 ? `/kategori/${slug}` : `/kategori/${slug}/sayfa/${page}`,
  categoryPageCanonical: (slug: string, page: number) => `${BASE_URL}${routes.categoryPage(slug, page)}`,

  // Marka (Programmatic)
  brand: (slug: string) => `/marka/${slug}`,
  brandCanonical: (slug: string) => `${BASE_URL}/marka/${slug}`,

  // Kategori + Marka Kesişimi (Programmatic)
  categoryBrand: (catSlug: string, brandSlug: string) => `/kategori/${catSlug}/${brandSlug}`,
  categoryBrandCanonical: (catSlug: string, brandSlug: string) => `${BASE_URL}/kategori/${catSlug}/${brandSlug}`,

  // Karşılaştırma Motoru (Programmatic)
  compare: (slug1: string, slug2: string) => `/karsilastir/${slug1}-vs-${slug2}`,
  compareCanonical: (slug1: string, slug2: string) => `${BASE_URL}/karsilastir/${slug1}-vs-${slug2}`,

  // Arama / Liste Ana Sayfası
  listing: () => `/urunler`,
  listingCanonical: () => `${BASE_URL}/urunler`,
  
  // Yardımcı SEO Metinleri (İleride DB veya AI'a bağlanacak)
  seoContent: {
    getCategoryDescription: (catName: string) => `En ucuz ${catName} modellerini inceleyin, farklı mağazaların ${catName} fiyatlarını karşılaştırın ve indirimleri kaçırmayın. ${catName} kategorisinde en iyi fiyat/performans ürünlerini keşfedin.`,
    getBrandDescription: (brandName: string) => `${brandName} ürünlerinin farklı mağazalardaki fiyatları ve fiyat geçmişi Piinti'de. ${brandName} indirimlerini ve kampanyalarını karşılaştırın.`,
    getCategoryBrandDescription: (catName: string, brandName: string) => `En iyi ${brandName} ${catName} modelleri ve güncel fiyatları. ${brandName} marka ${catName} arayışınızda mağaza fiyatlarını karşılaştırarak en ucuz seçeneği bulun.`
  }
};
