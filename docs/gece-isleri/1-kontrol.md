# 1. Salt okunur kontrol (2026-12-01 gece)

Hepsi SELECT ile okundu, hiçbir şey değiştirilmedi.

## security_hardening migration: UYGULANMIŞ
- Politikalar beklenenle aynı: price_alerts (owner select/update/delete), product_prices yalnız SELECT,
  vendors SELECT + vendors_owner_update, affiliate_campaigns yalnız SELECT, clicks RLS açık ve politikasız.
- price_alerts.is_triggered ve updated_at kolonları var.
- authenticated kullanıcı vendors'ta yalnızca xml_feed_url, logo, color güncelleyebiliyor.
- Not: anon/authenticated rollerinde vendors için TRUNCATE yetkisi duruyor (Supabase varsayılanı).
  PostgREST TRUNCATE açmadığı için API'den kullanılamaz; yine de kapatılabilir:
  `REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;`

## vendors.affiliate_url
- vendors tablosunda affiliate_url kolonu YOK. product_prices.affiliate_url var ama 8.054 satırın hiçbiri dolu değil.
- Mağaza düzeyindeki linkler kodda (lib/affiliate.ts) ve affiliate_campaigns tablosunda.
- affiliate_campaigns'taki 20 kampanyanın hepsi tracking_link olarak mağaza ana sayfasını gösteriyor
  (https://amazon.com.tr gibi), promo kodları (PRIME50, FEST25...) örnek veri gibi görünüyor.
  Gerçek değilse güven sorunu: yayından kaldırılmalı ya da gerçek kampanyalarla değiştirilmeli.

## Bozuk product_url: 772 / 8.054
- Hepsi boş metin (''). http olmayan, boşluklu, "undefined" içeren ya da yalnızca alan adı olan yok.
- Mağaza bazında: n11 95, MediaMarkt 92, Çiçeksepeti 92, Vatan 86, Hepsiburada 84, Teknosa 83, Pazarama 83, PttAVM 82, Trendyol 75.
  Bu mağazaların neredeyse tüm satırları (ör. MediaMarkt 95'in 92'si) linksiz: "Mağazaya git" butonu çalışmıyor.

## Kopya / test mağaza kayıtları
- Aynı isim: "n11" (id 4, 98 fiyat) ve "N11" (id 12, 3 fiyat), ikisi de approved.
- Muhtemel test kayıtları (her biri 3 fiyat, approved): Teknomarket (17), teknomarket2 (18), tecnomarkt (19), testmagazası (22), Kanz (21).

## ÖNEMLİ: tüm mağazaların xml_feed_url'i test adresi
- 20 mağazanın hepsinde xml_feed_url = http://localhost:3000/test_feed.xml.
- Günlük XML cron'u (feat/magaza-kaynaklari) açılırsa her gece 20 mağaza için hata ve 20 Discord uyarısı üretir
  (SSRF koruması localhost'u reddeder). Cron'u açmadan önce bu linkler temizlenmeli:
  `UPDATE vendors SET xml_feed_url = NULL WHERE xml_feed_url LIKE 'http://localhost%';`
