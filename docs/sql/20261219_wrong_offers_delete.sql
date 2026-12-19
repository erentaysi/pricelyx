-- 19 Aralık 2026: başka ürüne ait 6 mağaza fiyatını yedekler, engeller ve siler.
-- Supabase → SQL Editor'da bir kez çalıştırın. Sonuçta kalan_fiyat = 0, yedek = 6, engel = 6 olmalı.
begin;

create table archive.wrong_offers_20261219 as
  select pr.* from public.product_prices pr where pr.id in (
    '7051c419-1904-45bd-963c-be6f679680d5', -- Le Male Elixir 125 ml ← Rossmann 3'lü set
    '48f145b7-db77-4ffe-beeb-7725a497fa36', -- Boss Bottled Absolu ← Gratis Bottled Elixir
    '2b69fcc4-558d-4d2c-910e-4e9e27a10d3a', -- CK Euphoria ← Gratis My Euphoria
    'b911ef95-850f-44f8-a59a-9306cb142fe6', -- Versace Eros EDP ← Gratis Eros Flame
    'c4a3021b-852b-44e0-949a-7c382f327048', -- Versus Blue Jeans ← Gratis Red Jeans
    '6db7a392-695d-471d-a02a-3548f63a5856'  -- Huawei Watch GT 5 ← Turkcell Watch GT 7
  );
alter table archive.wrong_offers_20261219 enable row level security;

create table archive.wrong_offer_history_20261219 as
  select h.* from public.price_history h
  join archive.wrong_offers_20261219 w on w.product_id = h.product_id and w.vendor_id = h.vendor_id;
alter table archive.wrong_offer_history_20261219 enable row level security;

do $$ begin
  if (select count(*) from archive.wrong_offers_20261219) <> 6 then
    raise exception 'Beklenen 6 fiyat bulunamadı, hiçbir şey değişmedi';
  end if;
end $$;

insert into public.offer_blocklist (vendor_id, product_url, product_id, reason)
  select vendor_id, product_url, product_id, 'farklı ürün (19 Aralık 2026 görsel denetimi)'
  from archive.wrong_offers_20261219
on conflict do nothing;

-- Geçmiş silinmez, yalnız yanlış üründen ayrılır.
update public.price_history h set product_id = null
  from archive.wrong_offer_history_20261219 w where h.id = w.id;

delete from public.product_prices pr
  using archive.wrong_offers_20261219 w where pr.id = w.id;

select public.refresh_all_product_offers();

commit;

select
  (select count(*) from public.product_prices pr join archive.wrong_offers_20261219 w on w.id = pr.id) as kalan_fiyat,
  (select count(*) from archive.wrong_offers_20261219) as yedek,
  (select count(*) from public.offer_blocklist b join archive.wrong_offers_20261219 w
     on w.vendor_id = b.vendor_id and w.product_url = b.product_url and w.product_id = b.product_id) as engel;
