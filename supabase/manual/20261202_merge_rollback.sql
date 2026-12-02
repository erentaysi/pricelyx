-- 20261202_merge_run.sql'i geri alır (yedek tablolar duruyorsa).
-- Not: birleştirmeden sonra bu ürünlere yeni gelen fiyatlar geri almada kaybolur.
BEGIN;
DELETE FROM product_prices WHERE product_id IN (SELECT dup_id FROM merge_20261202_map UNION SELECT keep_id FROM merge_20261202_map);
INSERT INTO product_prices SELECT * FROM merge_20261202_prices_bak;
UPDATE price_history ph SET product_id = h.product_id FROM merge_20261202_history_moved h WHERE ph.id = h.id;
UPDATE products p SET canonical_id = b.canonical_id, barcode = b.barcode FROM merge_20261202_products_bak b WHERE p.id = b.id;
COMMIT;
