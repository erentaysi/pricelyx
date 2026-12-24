-- Arama sayfası: eşleşmeleri tek geçişte sıralayıp sayar (24 Aralık 2026, canlıda "search_products" adımıyla uygulandı).
-- Eskiden aynı eşleşme önce sırasız, sonra sıralı, sonra sayım için yeniden hesaplanıyordu. Yalnız okur.
-- Geri alma: drop function public.search_products(text[], text[], integer[], integer[], numeric, numeric, integer, text, integer, integer);
-- (Fonksiyon yoksa app/urunler/page.tsx kendiliğinden eski yola döner.)
create function public.search_products(
  p_regex text[] default '{}', p_like text[] default '{}', p_cats integer[] default null, p_brands integer[] default null,
  p_min numeric default null, p_max numeric default null, p_min_stores integer default null,
  p_sort text default 'recommended', p_limit integer default 24, p_offset integer default 0)
returns table (id uuid, total bigint)
language plpgsql stable set search_path to 'public' as $function$
declare
  w text := '';
  k text;
begin
  if coalesce(cardinality(p_regex), 0) + coalesce(cardinality(p_like), 0) not between 1 and 6 then return; end if;
  -- Kelimeler sorguya sabit olarak yazılır (%L ile güvenli): dizi parametresiyle trigram dizini kullanılamıyor.
  foreach k in array coalesce(p_regex, '{}') loop w := w || format(' and p.search_norm ~* %L', k); end loop;
  foreach k in array coalesce(p_like, '{}') loop w := w || format(' and p.search_norm ilike %L', k); end loop;
  if p_cats is not null then w := w || ' and p.category_id = any($1)'; end if;
  if p_brands is not null then w := w || ' and p.brand_id = any($2)'; end if;
  if p_min is not null then w := w || ' and p.best_price >= $3'; end if;
  if p_max is not null then w := w || ' and p.best_price <= $4'; end if;
  if p_min_stores is not null then w := w || ' and p.store_count >= $5'; end if;
  if p_sort in ('price_asc', 'price_desc') then w := w || ' and p.best_price is not null'; end if;
  return query execute 'select p.id, count(*) over () from products p where p.canonical_id is null' || w || ' order by '
    || case p_sort when 'price_asc' then 'p.best_price' when 'price_desc' then 'p.best_price desc'
         else 'p.store_count desc nulls last, p.best_price nulls last, p.created_at desc' end
    || ', p.id limit $6 offset $7'
  using p_cats, p_brands, p_min, p_max, p_min_stores, least(greatest(p_limit, 1), 60), greatest(p_offset, 0);
end;
$function$;
revoke all on function public.search_products(text[], text[], integer[], integer[], numeric, numeric, integer, text, integer, integer) from public;
grant execute on function public.search_products(text[], text[], integer[], integer[], numeric, numeric, integer, text, integer, integer) to anon, authenticated, service_role;
