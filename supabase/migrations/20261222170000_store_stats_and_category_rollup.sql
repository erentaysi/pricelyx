-- Mağaza sayfaları için gece özeti (store_stats) ve ana kategori özetine alt kategorilerin katılması (22 Aralık 2026).
-- Geri alma: select cron.unschedule('refresh-store-stats'); fonksiyonlar ve store_stats kaldırılır; listing_stats ertesi gece eski hâline döner.
create table public.store_stats (
  vendor_id integer primary key references public.vendors(id) on delete cascade,
  n integer not null,                         -- son 30 günde fiyatı görünen ürün
  multi integer not null,                     -- bunların başka mağazada da satılanı
  cheapest integer not null,                  -- bunların en ucuzu bu mağazada olanı (fiyat eşitse sayılır)
  categories jsonb not null default '[]',     -- [{name, slug, n}] ana kategoriler, çoktan aza
  updated_at timestamptz not null default now()
);
alter table public.store_stats enable row level security;
create policy store_stats_read on public.store_stats for select to anon, authenticated using (true);
revoke insert, update, delete, truncate, references, trigger on public.store_stats from anon, authenticated;

create function public.piinti_refresh_store_stats() returns integer
language plpgsql security definer set search_path to 'public' set statement_timeout to '180s' as $function$
declare rows_done integer;
begin
  create temp table _so on commit drop as
    select pp.vendor_id, r.id as root, r.category_id, min(pp.price) as price
    from product_prices pp
    join products p on p.id = pp.product_id
    join products r on r.id = coalesce(p.canonical_id, p.id)
    where pp.price > 0 and coalesce(pp.product_url, '') <> '' and pp.last_updated_at > now() - interval '30 days'
    group by 1, 2, 3;
  create temp table _sm on commit drop as
    select o.root, count(distinct o.vendor_id) as stores, min(o.price) as best
    from _so o join vendors v on v.id = o.vendor_id where v.blocked_since is null group by o.root;

  insert into store_stats (vendor_id, n, multi, cheapest, categories, updated_at)
  select o.vendor_id, count(*), count(*) filter (where m.stores >= 2), count(*) filter (where m.stores >= 2 and o.price <= m.best), '[]', now()
  from _so o join vendors v on v.id = o.vendor_id and v.blocked_since is null join _sm m on m.root = o.root
  group by o.vendor_id
  on conflict (vendor_id) do update set n = excluded.n, multi = excluded.multi, cheapest = excluded.cheapest, categories = '[]', updated_at = excluded.updated_at;
  get diagnostics rows_done = row_count;
  -- Fiyatı kalmayan ya da bizi engelleyen mağaza: 0 ürün, sitede listelenmez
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

create function public.piinti_rollup_category_stats() returns integer
language plpgsql security definer set search_path to 'public' set statement_timeout to '180s' as $function$
declare rows_done integer;
begin
  create temp table _tree on commit drop as
    with recursive t as (
      select id as root, id from categories where parent_id is null and exists (select 1 from categories k where k.parent_id = categories.id)
      union all select t.root, c.id from t join categories c on c.parent_id = t.id
    ) select * from t;
  create temp table _rb on commit drop as
    select t.root, p.id, p.brand_id, p.best_price, p.store_count, p.best_vendor_id
    from products p join _tree t on t.id = p.category_id where p.canonical_id is null and p.best_price > 0;
  create temp table _rf on commit drop as
    select b.root, b.id, pp.vendor_id, pp.price
    from _rb b join lateral (select b.id union all select c.id from products c where c.canonical_id = b.id) p on true join product_prices pp on pp.product_id = p.id
    where pp.price > 0 and coalesce(pp.product_url, '') <> '' and pp.last_updated_at > now() - interval '30 days';
  create temp table _rg on commit drop as
    select root, id, (max(price) - min(price)) / min(price) as g from _rf group by 1, 2 having count(distinct vendor_id) >= 2;

  insert into listing_stats (kind, ref_id, n, multi, min_price, median_price, median_gap, gap_n, vendors, top_vendors, top_related, updated_at)
  select 'category', b.root, count(*), count(*) filter (where b.store_count >= 2), min(b.best_price),
         round(percentile_cont(0.5) within group (order by b.best_price)::numeric, 2),
         round(percentile_cont(0.5) within group (order by g.g)::numeric, 4), count(g.g),
         (select count(distinct vendor_id) from _rf f where f.root = b.root),
         coalesce((select jsonb_agg(jsonb_build_object('name', name, 'n', c) order by c desc) from (
           select v.name, count(*) as c from _rb x join vendors v on v.id = x.best_vendor_id where x.root = b.root and x.store_count >= 2 group by v.name order by c desc limit 3) q), '[]'),
         coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'n', c) order by c desc) from (
           select br.id, br.name, count(*) as c from _rb x join brands br on br.id = x.brand_id where x.root = b.root group by br.id, br.name order by c desc limit 6) q), '[]'),
         now()
  from _rb b left join _rg g on g.root = b.root and g.id = b.id
  group by b.root
  on conflict (kind, ref_id) do update set n = excluded.n, multi = excluded.multi, min_price = excluded.min_price, median_price = excluded.median_price,
    median_gap = excluded.median_gap, gap_n = excluded.gap_n, vendors = excluded.vendors, top_vendors = excluded.top_vendors, top_related = excluded.top_related, updated_at = excluded.updated_at;
  get diagnostics rows_done = row_count;
  return rows_done;
end;
$function$;

revoke all on function public.piinti_refresh_store_stats(), public.piinti_rollup_category_stats() from public, anon, authenticated;
grant execute on function public.piinti_refresh_store_stats(), public.piinti_rollup_category_stats() to service_role;
-- refresh-listing-stats 02:20'de biter; ardından
select cron.schedule('refresh-store-stats', '27 2 * * *', 'select public.piinti_refresh_store_stats(); select public.piinti_rollup_category_stats();');
