/**
 * Piinti Feature Flags
 * 
 * Yeni özellikleri canlıda test etmek veya acil durumlarda kapatmak için
 * .env dosyası üzerinden yönetilen Feature Flag altyapısı.
 */

export const FeatureFlags = {
  // AI özellikleri (.env'de ENABLE_AI_COACH=true olarak tanımlanmalı)
  ENABLE_AI_COACH: process.env.NEXT_PUBLIC_ENABLE_AI_COACH !== 'false',
  
  // Fiyat alarmı: e-postalar Resend ile gider (lib/alerts/notification-providers.ts, canlıda Aralık 2026'dan beri açık).
  // Kapalıyken alarm butonu, "e-posta ile haber veririz" SSS metni, ana sayfa kartı ve alarm kurma API'si kapalıdır.
  // Açmak için tek ayar: NEXT_PUBLIC_ENABLE_PRICE_ALERTS=true (build sırasında okunur, sonra yeniden deploy).
  ENABLE_PRICE_ALERTS: process.env.NEXT_PUBLIC_ENABLE_PRICE_ALERTS === 'true',

  // UI/UX Testleri
  ENABLE_NEW_PRODUCT_LAYOUT: process.env.NEXT_PUBLIC_ENABLE_NEW_PRODUCT_LAYOUT === 'true',
};

// Frontend'de kullanımı:
// if (FeatureFlags.ENABLE_AI_COACH) { <AiCoachWidget /> }
