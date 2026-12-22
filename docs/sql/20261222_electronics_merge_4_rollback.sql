-- 20261222150000_electronics_merge_4.sql birleştirmesini geri alır. Hiçbir şey silmez.
begin;
-- 20261222160000_merge_keep_freshest_offer.sql'in yazdığı taze fiyatlardan önceki hâl
update public.product_prices k set price = o.price, original_price = o.original_price, shipping_info = o.shipping_info, product_url = o.product_url,
  affiliate_url = o.affiliate_url, in_stock = o.in_stock, seller_name = o.seller_name, updated_at = o.updated_at, last_updated_at = o.last_updated_at
from archive.mcm_fresh_20261222 f, jsonb_populate_record(null::public.product_prices, f.eski) o
where k.id = f.id and k.product_id in (select keep_id from archive.mcm4_20261222_map);
update public.products p set canonical_id = b.canonical_id from archive.mcm4_20261222_products_bak b where p.id = b.id;
update public.product_prices pp set product_id = b.product_id, product_url = b.product_url, affiliate_url = b.affiliate_url from archive.mcm4_20261222_prices_bak b where pp.id = b.id;
update public.price_history h set product_id = b.product_id from archive.mcm4_20261222_history_moved b where h.id = b.id;
select public.refresh_product_offer(id) from (select keep_id id from archive.mcm4_20261222_map union select dup_id from archive.mcm4_20261222_map) z;
commit;
