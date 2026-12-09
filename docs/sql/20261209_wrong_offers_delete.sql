-- Yanlış ürüne bağlanmış 10 mağaza fiyatını ve 30 geçmiş kaydını siler.
-- Yedekler: archive.wrong_offers_20261209, archive.wrong_offer_history_20261209 (migration 20261209100000_offer_blocklist).
-- Supabase → SQL Editor'da çalıştırın. Sonuç satırında left_offers = 0 olmalı.
delete from public.price_history h using archive.wrong_offers_20261209 w
 where h.product_id = w.product_id and h.vendor_id = w.vendor_id;
delete from public.product_prices pr using archive.wrong_offers_20261209 w
 where pr.id = w.id;
select (select count(*) from public.product_prices pr join archive.wrong_offers_20261209 w on w.id = pr.id) as left_offers;

-- Geri almak gerekirse:
-- insert into public.product_prices select id, product_id, vendor_id, price, original_price, shipping_info, product_url,
--   in_stock, updated_at, affiliate_url, last_updated_at from archive.wrong_offers_20261209;
-- insert into public.price_history select * from archive.wrong_offer_history_20261209;
