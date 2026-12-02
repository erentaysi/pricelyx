-- Kopya ürün birleştirme (2 Aralık 2026). Listeler merge_20261202_map / _del / _move tablolarında hazır.
-- Önce yedek alır, sonra 1206 kopyayı ana ürüne bağlar. Tek işlem: hata olursa hiçbir şey değişmez.
-- Geri alma: supabase/manual/20261202_merge_rollback.sql
BEGIN;
CREATE TABLE public.merge_20261202_products_bak AS
  SELECT id, canonical_id, barcode FROM products
  WHERE id IN (SELECT dup_id FROM merge_20261202_map UNION SELECT keep_id FROM merge_20261202_map)
     OR canonical_id IN (SELECT dup_id FROM merge_20261202_map);
CREATE TABLE public.merge_20261202_prices_bak AS
  SELECT * FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261202_map UNION SELECT keep_id FROM merge_20261202_map);
CREATE TABLE public.merge_20261202_history_moved AS
  SELECT id, product_id FROM price_history WHERE product_id IN (SELECT dup_id FROM merge_20261202_map);
ALTER TABLE public.merge_20261202_products_bak ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merge_20261202_prices_bak ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.merge_20261202_history_moved ENABLE ROW LEVEL SECURITY;

-- Aynı mağazanın iki fiyatından eski olanı (yedekte duruyor)
DELETE FROM product_prices WHERE id IN (SELECT id FROM merge_20261202_del);
-- Kopyanın fiyatları ve fiyat geçmişi ana ürüne
UPDATE product_prices pp SET product_id = m.keep_id
  FROM merge_20261202_map m WHERE pp.product_id = m.dup_id AND pp.id IN (SELECT id FROM merge_20261202_move);
UPDATE price_history ph SET product_id = m.keep_id
  FROM merge_20261202_map m WHERE ph.product_id = m.dup_id;
UPDATE products k SET barcode = d.barcode
  FROM merge_20261202_map m JOIN products d ON d.id = m.dup_id
  WHERE k.id = m.keep_id AND k.barcode IS NULL AND d.barcode IS NOT NULL;
UPDATE products p SET canonical_id = m.keep_id
  FROM merge_20261202_map m WHERE p.canonical_id = m.dup_id;
UPDATE products p SET canonical_id = m.keep_id
  FROM merge_20261202_map m WHERE p.id = m.dup_id;
COMMIT;

-- Kontrol: ilk sayı 0 olmalı
SELECT (SELECT count(*) FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261202_map) AND product_url <> '') AS kopyada_kalan_linkli_fiyat,
       (SELECT count(*) FROM merge_20261202_prices_bak) AS yedeklenen_fiyat;
