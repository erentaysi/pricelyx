-- Mağaza sayfası yalnız o mağazanın kendi ilanlarını gösterir (22 Aralık 2026, Cimri/Akakçe mağaza sayfaları gibi).
-- Bu dosya canlıda uygulanan "store_products" adımının aynısıdır; dizin ayrıca CONCURRENTLY kuruldu.
-- Geri alma: store_products fonksiyonu ve product_prices_vendor_idx kaldırılır; özet fonksiyonu 20261222170000 dosyasındaki hâline döner.
create index concurrently if not exists product_prices_vendor_idx on public.product_prices (vendor_id, last_updated_at);

create function public.store_products(p_vendor integer, p_cat text default null, p_tokens text[] default '{}', p_sort text default 'recommended', p_limit integer default 48, p_offset integer default 0)
returns table (id uuid, offer_product_id uuid, title text, slug text, image_url text, brand text, price numeric, product_url text, affiliate_url text, seller_name text, shipping_info text, last_updated_at timestamptz, total bigint)
language sql stable set search_path to 'public' as $function$
  with offers as (
    select distinct on (coalesce(p.canonical_id, p.id)) coalesce(p.canonical_id, p.id) as root, pp.product_id, pp.price, pp.product_url, pp.affiliate_url, pp.seller_name, pp.shipping_info, pp.last_updated_at
    from product_prices pp join products p on p.id = pp.product_id join vendors v on v.id = pp.vendor_id
    where pp.vendor_id = p_vendor and v.blocked_since is null and pp.price > 0 and pp.product_url like 'http%'
      and pp.in_stock is distinct from false
      and pp.last_updated_at > now() - case when v.name ilike '%amazon%' then interval '1 day' else interval '30 days' end
    order by coalesce(p.canonical_id, p.id), pp.price
  )
  select r.id, o.product_id, r.title::text, r.slug::text, r.image_url::text, b.name::text, o.price, o.product_url, o.affiliate_url, o.seller_name, o.shipping_info::text, o.last_updated_at, count(*) over ()
  from offers o join products r on r.id = o.root left join brands b on b.id = r.brand_id
  where (p_cat is null or r.category_id in (select c.id from categories c left join categories t on t.id = c.parent_id where c.slug = p_cat or t.slug = p_cat))
    and not exists (select 1 from unnest(p_tokens) k where r.search_norm not like '%' || k || '%')
  order by case when p_sort = 'price_asc' then o.price end asc, case when p_sort = 'price_desc' then o.price end desc,
    case when p_sort = 'recommended' then r.store_count end desc nulls last, r.created_at desc, r.id
  limit least(greatest(p_limit, 1), 60) offset greatest(p_offset, 0);
$function$;
revoke all on function public.store_products(integer, text, text[], text, integer, integer) from public;
grant execute on function public.store_products(integer, text, text[], text, integer, integer) to anon, authenticated, service_role;

create or replace function public.piinti_refresh_store_stats() returns integer
language plpgsql security definer set search_path to 'public' set statement_timeout to '180s' as $function$
declare rows_done integer;
begin
  create temp table _so on commit drop as
    select pp.vendor_id, r.id as root, r.category_id, min(pp.price) as price
    from product_prices pp
    join vendors v on v.id = pp.vendor_id and v.blocked_since is null
    join products p on p.id = pp.product_id
    join products r on r.id = coalesce(p.canonical_id, p.id)
    where pp.price > 0 and pp.product_url like 'http%' and pp.in_stock is distinct from false
      and pp.last_updated_at > now() - case when v.name ilike '%amazon%' then interval '1 day' else interval '30 days' end
    group by 1, 2, 3;
  create temp table _sm on commit drop as
    select root, count(distinct vendor_id) as stores, min(price) as best from _so group by root;

  insert into store_stats (vendor_id, n, multi, cheapest, categories, updated_at)
  select o.vendor_id, count(*), count(*) filter (where m.stores >= 2), count(*) filter (where m.stores >= 2 and o.price <= m.best), '[]', now()
  from _so o join _sm m on m.root = o.root
  group by o.vendor_id
  on conflict (vendor_id) do update set n = excluded.n, multi = excluded.multi, cheapest = excluded.cheapest, categories = '[]', updated_at = excluded.updated_at;
  get diagnostics rows_done = row_count;
  update store_stats set n = 0, multi = 0, cheapest = 0 where updated_at < now();

  update store_stats s set categories = c.cats
  from (
    select vendor_id, jsonb_agg(jsonb_build_object('name', name, 'slug', slug, 'n', n) order by n desc) as cats
    from (
      select o.vendor_id, t.name, t.slug, count(*) as n
      from _so o join categories c on c.id = o.category_id join categories t on t.id = coalesce(c.parent_id, c.id)
      where t.slug is not null and t.name <> 'Piinti Market' group by 1, 2, 3
    ) x group by vendor_id
  ) c where c.vendor_id = s.vendor_id;
  return rows_done;
end;
$function$;
