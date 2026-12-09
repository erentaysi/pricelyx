-- Model kodu birleştirmesini (supabase/migrations/20261209140000_model_code_merge.sql) geri alır.
-- Hiçbir şey silmez: ürünlerin canonical_id'sini, fiyatların ürününü/linkini ve taşınan fiyat geçmişini yedekteki hâline döndürür.
begin;
update public.products p set canonical_id = b.canonical_id
  from archive.mcm_20261209_products_bak b where p.id = b.id;
update public.product_prices pp set product_id = b.product_id, product_url = b.product_url, affiliate_url = b.affiliate_url
  from archive.mcm_20261209_prices_bak b where pp.id = b.id;
update public.price_history h set product_id = b.product_id
  from archive.mcm_20261209_history_moved b where h.id = b.id;
commit;
