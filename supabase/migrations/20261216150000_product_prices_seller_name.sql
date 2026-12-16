-- Pazaryeri satıcısı (16 Aralık 2026, yol haritası 7–9. gün): "Hepsiburada · Satıcı: Teknostore".
-- Apify tazelemesi yazar (Hepsiburada merchant.name, Trendyol seller.primary.name). Varsayılansız boş sütun:
-- tablo yeniden yazılmaz, anında biter (11 Aralık ağır DDL dersi).
alter table public.product_prices add column if not exists seller_name text;
