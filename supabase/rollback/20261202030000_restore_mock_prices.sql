-- 20261202030000_archive_mock_prices.sql'i geri alır (uydurma fiyatları geri koyar). Yalnızca gerekirse.
BEGIN;
INSERT INTO public.product_prices SELECT * FROM archive_mock_prices_20261202
  ON CONFLICT (id) DO NOTHING;
INSERT INTO public.price_history SELECT * FROM archive_mock_history_20261202
  ON CONFLICT (id) DO NOTHING;
COMMIT;
