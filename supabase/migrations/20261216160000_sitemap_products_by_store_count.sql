-- Ürün site haritası sırası: çok mağazalı ürünler önce (16 Aralık 2026, yol haritası 10–11. gün).
-- Eskiden ürün id'sine göre (fiilen rastgele) sıralanıyordu; Google ilk parçaları daha sık okuyor, karşılaştırması
-- olan sayfalar (3+ mağaza) ilk parçalarda olsun. Yeni liste yanda kurulur, fonksiyonlar ona yönlendirilir:
-- harita hiç boş kalmaz. Eski sitemap_products_mv artık okunmuyor; silinmesi ayrı, onaylı bir adım.

CREATE MATERIALIZED VIEW IF NOT EXISTS public.sitemap_products_mv_new AS
  SELECT row_number() OVER (ORDER BY coalesce(p.store_count, 0) DESC, p.id)::int AS rn, p.slug, coalesce(p.updated_at, p.created_at) AS lastmod
  FROM products p
  WHERE p.canonical_id IS NULL AND p.slug IS NOT NULL
    AND (EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id AND coalesce(pp.product_url, '') <> '')
      OR EXISTS (SELECT 1 FROM products c JOIN product_prices pp ON pp.product_id = c.id
                 WHERE c.canonical_id = p.id AND coalesce(pp.product_url, '') <> ''));
CREATE UNIQUE INDEX IF NOT EXISTS sitemap_products_mv_new_rn ON public.sitemap_products_mv_new (rn);
REVOKE ALL ON public.sitemap_products_mv_new FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sitemap_products(p_offset integer, p_limit integer)
 RETURNS TABLE(slug text, lastmod timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT m.slug, m.lastmod FROM sitemap_products_mv_new m
  WHERE m.rn > greatest(p_offset, 0) AND m.rn <= greatest(p_offset, 0) + least(greatest(p_limit, 0), 10000)
  ORDER BY m.rn;
$function$;

CREATE OR REPLACE FUNCTION public.sitemap_products_count()
 RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT coalesce(max(rn), 0) FROM sitemap_products_mv_new;
$function$;

CREATE OR REPLACE FUNCTION public.refresh_sitemap_products()
 RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' SET statement_timeout TO '120s'
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.sitemap_products_mv_new;
  RETURN (SELECT coalesce(max(rn), 0) FROM public.sitemap_products_mv_new);
END;
$function$;
