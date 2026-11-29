-- ÖNERİ: Eski kodun ürettiği sahte puan/yorum ve sahte "indirim" (original_price) verisini temizler.
-- OTOMATİK ÇALIŞTIRILMAZ. Supabase SQL Editor'da önce 1. bölümü (yalnız SELECT) çalıştırıp sayıları kontrol edin,
-- sonra 2-3. bölümleri tek seferde çalıştırın. Geri almak için 4. bölüm.
--
-- Sahte veri kaynakları (kaldırıldı):
--   scripts/product-matcher.js : rating = 4.8, reviews_count = rastgele 100..599, original_price = floor(price * 1.08)
--   app/api/ingest/route.ts    : kaynak vermezse rating = 4.5, reviews_count = 150
-- Not: n8n blog akışı "original_price > price" olan ürünlerden indirim yazısı üretiyor; sahte original_price
-- sahte indirim haberine dönüşüyordu.

-- 1) ÖNİZLEME (salt okunur)
SELECT 'products 4.8/rastgele' AS kume, count(*) FROM products WHERE rating = 4.8 AND reviews_count BETWEEN 100 AND 599
UNION ALL
SELECT 'products 4.5/150', count(*) FROM products WHERE rating = 4.5 AND reviews_count = 150
UNION ALL
SELECT 'product_prices sahte original_price', count(*)
FROM product_prices pp
LEFT JOIN LATERAL (
  SELECT ph.price FROM price_history ph
  WHERE ph.product_id = pp.product_id AND ph.vendor_id = pp.vendor_id
  ORDER BY ph.recorded_at ASC LIMIT 1
) first_price ON true
WHERE pp.original_price IS NOT NULL
  AND (pp.original_price = floor(pp.price * 1.08) OR pp.original_price = floor(first_price.price * 1.08));

-- 2) YEDEK + 3) TEMİZLİK (tek işlem)
BEGIN;

CREATE TABLE backup_fake_cleanup_20261129_products AS
SELECT id, rating, reviews_count FROM products
WHERE (rating = 4.8 AND reviews_count BETWEEN 100 AND 599)
   OR (rating = 4.5 AND reviews_count = 150);

CREATE TABLE backup_fake_cleanup_20261129_prices AS
SELECT pp.id, pp.original_price
FROM product_prices pp
LEFT JOIN LATERAL (
  SELECT ph.price FROM price_history ph
  WHERE ph.product_id = pp.product_id AND ph.vendor_id = pp.vendor_id
  ORDER BY ph.recorded_at ASC LIMIT 1
) first_price ON true
WHERE pp.original_price IS NOT NULL
  AND (pp.original_price = floor(pp.price * 1.08) OR pp.original_price = floor(first_price.price * 1.08));

UPDATE products p SET rating = 0, reviews_count = 0
FROM backup_fake_cleanup_20261129_products b WHERE p.id = b.id;

UPDATE product_prices pp SET original_price = NULL
FROM backup_fake_cleanup_20261129_prices b WHERE pp.id = b.id;

COMMIT;

-- Yedek tablolar RLS'siz kalmasın (public şemada istemciden okunabilir olmasın):
ALTER TABLE backup_fake_cleanup_20261129_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE backup_fake_cleanup_20261129_prices ENABLE ROW LEVEL SECURITY;

-- 4) GERİ ALMA (gerekirse)
-- UPDATE products p SET rating = b.rating, reviews_count = b.reviews_count
--   FROM backup_fake_cleanup_20261129_products b WHERE p.id = b.id;
-- UPDATE product_prices pp SET original_price = b.original_price
--   FROM backup_fake_cleanup_20261129_prices b WHERE pp.id = b.id;
