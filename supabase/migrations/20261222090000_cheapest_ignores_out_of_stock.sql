-- Stokta olmayan teklif "en ucuz" sayılmaz; hiçbiri stokta değilse hepsi hesaba girer. Stoğu bilinmeyen (null) teklif girer.
-- lib/price-utils.ts buyableOffers ile aynı kural. store_count değişmez (fiyatı güncel olan bütün mağazalar).
CREATE OR REPLACE FUNCTION public.refresh_product_offer(pid uuid)
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  update products p set
    best_price = s.best_price,
    best_vendor_id = s.best_vendor_id,
    store_count = coalesce(s.store_count, 0)
  from (select pid as id) x
  left join lateral (
    select coalesce(min(pp.price) filter (where pp.in_stock is not false), min(pp.price)) as best_price,
           (array_agg(pp.vendor_id order by (pp.in_stock is false), pp.price asc))[1] as best_vendor_id,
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
$function$;

CREATE OR REPLACE FUNCTION public.refresh_all_product_offers()
 RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  with s as (
    select pp.product_id,
           coalesce(min(pp.price) filter (where pp.in_stock is not false), min(pp.price)) as best_price,
           (array_agg(pp.vendor_id order by (pp.in_stock is false), pp.price asc))[1] as best_vendor_id,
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
$function$;
