-- scripts/mock-prices.js'in ürettiği uydurma mağaza fiyatlarını canlı tablolardan çıkarır, YEDEKLEYEREK.
-- Kalıp (772/772 satırda birebir): product_url boş, shipping_info 'Ücretsiz Kargo', original_price = round(price * 1.1).
-- Fiyatlar başka bir mağazanın fiyatından rastgele -%10..+%15 oynatılmıştı; geçmiş kayıtları Haziran 2026'da 4 saatte toplu yazılmıştı.
-- 2026-12-02'de uygulandı: 772 fiyat + 1.531 geçmiş kaydı. Geri alma: supabase/rollback/20261202030000_restore_mock_prices.sql
BEGIN;

CREATE TABLE archive_mock_prices_20261202 AS
SELECT * FROM public.product_prices
WHERE coalesce(product_url, '') = '' AND shipping_info = 'Ücretsiz Kargo' AND original_price = round(price * 1.1);

CREATE TABLE archive_mock_history_20261202 AS
SELECT h.* FROM public.price_history h
JOIN archive_mock_prices_20261202 a ON a.product_id = h.product_id AND a.vendor_id = h.vendor_id;

DELETE FROM public.price_history h USING archive_mock_prices_20261202 a
WHERE h.product_id = a.product_id AND h.vendor_id = a.vendor_id;

DELETE FROM public.product_prices p USING archive_mock_prices_20261202 a WHERE p.id = a.id;

-- Yedekler istemciden okunamasın
ALTER TABLE archive_mock_prices_20261202 ENABLE ROW LEVEL SECURITY;
ALTER TABLE archive_mock_history_20261202 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON archive_mock_prices_20261202, archive_mock_history_20261202 FROM anon, authenticated;

COMMIT;
