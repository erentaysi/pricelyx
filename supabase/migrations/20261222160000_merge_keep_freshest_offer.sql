-- 22 Aralık birleştirmelerinde (mcm3, mcm4) asıl kartta aynı mağazanın eski satırı varsa kopyadaki daha taze fiyat boşa çıkıyordu: taze olan yazılır (16 satır).
-- Eski hâlleri: archive.mcm_fresh_20261222.eski (jsonb). Geri alma, birleştirme geri almasından önce: docs/sql/20261222_electronics_merge_4_rollback.sql başı.
create table archive.mcm_fresh_20261222 as
select distinct on (k.id) k.id, to_jsonb(k) as eski, x.price, x.original_price, x.shipping_info, x.product_url, x.affiliate_url, x.in_stock, x.seller_name, x.updated_at, x.last_updated_at
from (select m.keep_id, b.* from archive.mcm3_20261222_prices_bak b join archive.mcm3_20261222_map m on m.dup_id = b.product_id
      union all select m.keep_id, b.* from archive.mcm4_20261222_prices_bak b join archive.mcm4_20261222_map m on m.dup_id = b.product_id) x
join public.product_prices k on k.product_id = x.keep_id and k.vendor_id = x.vendor_id and k.id <> x.id
where x.product_url <> '' and x.last_updated_at > k.last_updated_at
order by k.id, x.last_updated_at desc;
alter table archive.mcm_fresh_20261222 enable row level security;
update public.product_prices k set price = f.price, original_price = f.original_price, shipping_info = f.shipping_info, product_url = f.product_url,
  affiliate_url = f.affiliate_url, in_stock = f.in_stock, seller_name = f.seller_name, updated_at = f.updated_at, last_updated_at = f.last_updated_at
from archive.mcm_fresh_20261222 f where k.id = f.id;
