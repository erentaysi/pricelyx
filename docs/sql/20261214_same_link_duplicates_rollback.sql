-- 20261214220000_join_same_link_duplicates.sql işlemini yedekten geri alır. Hiçbir şey silmez.
-- Dikkat: fiyat değerlerine dokunmaz (sonradan güncellenmiş olabilir); yalnız ürün bağını ve linki döndürür.
begin;
update public.products p set canonical_id=b.canonical_id from archive.dup_url_20261214_products_bak b where p.id=b.id;
update public.product_prices pp set product_id=b.product_id, product_url=b.product_url, affiliate_url=b.affiliate_url from archive.dup_url_20261214_prices_bak b where pp.id=b.id;
update public.price_history h set product_id=b.product_id from archive.dup_url_20261214_history_moved b where h.id=b.id;
update public.price_alerts a set product_id=b.product_id from archive.dup_url_20261214_alerts_bak b where a.id=b.id;
commit;
