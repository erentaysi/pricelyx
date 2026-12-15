-- Bizi engelleyen mağaza (403/429): fiyatı yenilenemez; 7 günden eski fiyatı "en ucuz" ve mağaza sayısı hesabına girmez.
-- 16 Aralık 2026: MediaMarkt 3 Aralık'tan, Eve Shop / Braun Shop / Monster Notebook 13–15 Aralık'tan beri 403 veriyor.
-- İşaret, mağaza tekrar okunabilince sync-xml tarafından kalkar (app/api/cron/sync-xml/route.ts). Hiçbir satır silinmez.
alter table public.vendors add column if not exists blocked_since timestamptz;
update public.vendors set blocked_since = now() where id in (5, 39, 58, 59) and blocked_since is null;

create or replace function public.refresh_product_offer(pid uuid)
returns void language sql security definer set search_path = public as $$
  update products p set
    best_price = s.best_price,
    best_vendor_id = s.best_vendor_id,
    store_count = coalesce(s.store_count, 0)
  from (select pid as id) x
  left join lateral (
    select min(pp.price) as best_price,
           (array_agg(pp.vendor_id order by pp.price asc))[1] as best_vendor_id,
           count(distinct pp.vendor_id)::int as store_count
    from product_prices pp
    left join vendors v on v.id = pp.vendor_id
    where pp.product_id = pid and pp.product_url <> '' and pp.price > 0
      and pp.last_updated_at > now() - interval '30 days'
      and (v.blocked_since is null or pp.last_updated_at > now() - interval '7 days')
  ) s on true
  where p.id = x.id
    and (p.best_price is distinct from s.best_price
      or p.best_vendor_id is distinct from s.best_vendor_id
      or p.store_count is distinct from coalesce(s.store_count, 0));
$$;

create or replace function public.refresh_all_product_offers()
returns integer language sql security definer set search_path = public as $$
  with s as (
    select pp.product_id,
           min(pp.price) as best_price,
           (array_agg(pp.vendor_id order by pp.price asc))[1] as best_vendor_id,
           count(distinct pp.vendor_id)::int as store_count
    from product_prices pp
    left join vendors v on v.id = pp.vendor_id
    where pp.product_url <> '' and pp.price > 0 and pp.last_updated_at > now() - interval '30 days'
      and (v.blocked_since is null or pp.last_updated_at > now() - interval '7 days')
    group by pp.product_id
  ), u as (
    update products p set
      best_price = s.best_price,
      best_vendor_id = s.best_vendor_id,
      store_count = coalesce(s.store_count, 0)
    from products p2 left join s on s.product_id = p2.id
    where p.id = p2.id
      and (p.best_price is distinct from s.best_price
        or p.best_vendor_id is distinct from s.best_vendor_id
        or p.store_count is distinct from coalesce(s.store_count, 0))
    returning 1
  )
  select count(*)::int from u;
$$;
