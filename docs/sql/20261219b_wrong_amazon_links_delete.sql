-- 19 Aralık 2026 (2): başka ürüne giden 5 Amazon linkini yedekler, engeller ve siler.
-- Supabase → SQL Editor'da bir kez çalıştırın. Sonuçta kalan_fiyat = 0, yedek = 5, engel = 5 olmalı.
begin;

create table archive.wrong_offers_20261219b as
  select pr.* from public.product_prices pr where pr.id in (
    '682e3056-a79b-4a55-ae93-20a48a21ccae', -- iPhone 14 Plus 512 Sarı ← iPhone 14 128 Gece yarısı
    'd2602288-5878-4c23-80f4-1d11d503350b', -- iPhone 15 512 Mavi ← iPhone 15 256 Mavi
    '22f733ef-8db3-44db-bab2-7f21edb9966b', -- iPhone 16 Plus 256 Beyaz ← iPhone 16 128 Laciverttaş
    '0bf678a8-c7f5-499e-baf2-1680c7f0486d', -- iPhone 16 Pro Max 1 TB Siyah ← 256 Natürel
    'efc30b6c-5611-4b28-ae1e-6ca93fa7490d'  -- Xiaomi 3,5 L fritöz ← 6,5 L
  );
alter table archive.wrong_offers_20261219b enable row level security;

create table archive.wrong_offer_history_20261219b as
  select h.* from public.price_history h
  join archive.wrong_offers_20261219b w on w.product_id = h.product_id and w.vendor_id = h.vendor_id;
alter table archive.wrong_offer_history_20261219b enable row level security;

do $$ begin
  if (select count(*) from archive.wrong_offers_20261219b) <> 5 then
    raise exception 'Beklenen 5 fiyat bulunamadı, hiçbir şey değişmedi';
  end if;
end $$;

insert into public.offer_blocklist (vendor_id, product_url, product_id, reason)
  select vendor_id, product_url, product_id, 'farklı ürün (19 Aralık 2026 Amazon link denetimi)'
  from archive.wrong_offers_20261219b
on conflict do nothing;

-- Geçmiş silinmez, yalnız yanlış üründen ayrılır.
update public.price_history h set product_id = null
  from archive.wrong_offer_history_20261219b w where h.id = w.id;

delete from public.product_prices pr
  using archive.wrong_offers_20261219b w where pr.id = w.id;

select public.refresh_all_product_offers();

commit;

select
  (select count(*) from public.product_prices pr join archive.wrong_offers_20261219b w on w.id = pr.id) as kalan_fiyat,
  (select count(*) from archive.wrong_offers_20261219b) as yedek,
  (select count(*) from public.offer_blocklist b join archive.wrong_offers_20261219b w
     on w.vendor_id = b.vendor_id and w.product_url = b.product_url and w.product_id = b.product_id) as engel;
