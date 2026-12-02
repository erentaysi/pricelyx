-- Uydurma/test fiyatlarını canlı tablolardan çıkarır, YEDEKLEYEREK. (Onay bekliyor; Supabase SQL Editor'de tek seferde çalıştırılır.)
--
-- 1) "LG Türkiye" mağazasının 59 fiyatı: 7-15 Temmuz 2026'da toplu yazılmış, sonra hiç güncellenmemiş.
--    Aynı yuvarlak fiyat ilgisiz ürünlerde tekrar ediyor (ör. 13.999 ₺: "My LG" hesap sayfası, soundbar, 19" monitör;
--    49.999 ₺: 2012 model 3D TV ile 86" TV; 5.499 ₺: 2012 model Optimus 4X HD telefon). Gerçek fiyat değil.
-- 2) testmagazasi.com linkli test fiyatları (13 mağaza adına 3'er satır: bebek bezi, bebek arabası).
-- 3) Ürün olmayan "My LG – Ürünlerinizi, hizmetlerinizi ve üyeliğinizi yönetin" kaydı.
--
-- Geri alma: INSERT INTO product_prices SELECT * FROM archive_fake_prices_20261202; (geçmiş ve ürün için aynı şekilde)
BEGIN;

CREATE TABLE archive_fake_prices_20261202 AS
SELECT * FROM public.product_prices
WHERE vendor_id = (SELECT id FROM public.vendors WHERE name = 'LG Türkiye')
   OR product_url LIKE 'https://testmagazasi.com/%';

CREATE TABLE archive_fake_history_20261202 AS
SELECT h.* FROM public.price_history h
JOIN archive_fake_prices_20261202 a ON a.product_id = h.product_id AND a.vendor_id = h.vendor_id;

CREATE TABLE archive_fake_products_20261202 AS
SELECT * FROM public.products WHERE title LIKE 'My LG – Ürünlerinizi%';

DELETE FROM public.price_history h USING archive_fake_prices_20261202 a
WHERE h.product_id = a.product_id AND h.vendor_id = a.vendor_id;

DELETE FROM public.product_prices p USING archive_fake_prices_20261202 a WHERE p.id = a.id;

DELETE FROM public.products p USING archive_fake_products_20261202 a WHERE p.id = a.id;

ALTER TABLE archive_fake_prices_20261202 ENABLE ROW LEVEL SECURITY;
ALTER TABLE archive_fake_history_20261202 ENABLE ROW LEVEL SECURITY;
ALTER TABLE archive_fake_products_20261202 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON archive_fake_prices_20261202, archive_fake_history_20261202, archive_fake_products_20261202 FROM anon, authenticated;

-- Beklenen: 98 fiyat (59 LG + 39 test), 1 ürün
SELECT (SELECT count(*) FROM archive_fake_prices_20261202) AS fiyat,
       (SELECT count(*) FROM archive_fake_history_20261202) AS gecmis,
       (SELECT count(*) FROM archive_fake_products_20261202) AS urun;

COMMIT;
