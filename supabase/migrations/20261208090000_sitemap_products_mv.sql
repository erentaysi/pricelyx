-- Ürün site haritası: parçalar her istekte OFFSET ile baştan taranıyordu. Veritabanı yoğunken (gece senkronu,
-- disk IO sınırı) bir parça 11 sn sürüp 503 dönüyordu; Google 4 Aralık'ta site haritasını bu yüzden okuyamadı.
-- Liste artık günde bir hazırlanır (materialized view, sıra numaralı); her parça sıra numarasıyla doğrudan okunur.

CREATE MATERIALIZED VIEW IF NOT EXISTS public.sitemap_products_mv AS
  SELECT row_number() OVER (ORDER BY p.id)::int AS rn, p.slug, coalesce(p.updated_at, p.created_at) AS lastmod
  FROM products p
  WHERE p.canonical_id IS NULL AND p.slug IS NOT NULL
    AND (EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id AND coalesce(pp.product_url, '') <> '')
      OR EXISTS (SELECT 1 FROM products c JOIN product_prices pp ON pp.product_id = c.id
                 WHERE c.canonical_id = p.id AND coalesce(pp.product_url, '') <> ''));
CREATE UNIQUE INDEX IF NOT EXISTS sitemap_products_mv_rn ON public.sitemap_products_mv (rn);
REVOKE ALL ON public.sitemap_products_mv FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sitemap_products(p_offset integer, p_limit integer)
 RETURNS TABLE(slug text, lastmod timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT m.slug, m.lastmod FROM sitemap_products_mv m
  WHERE m.rn > greatest(p_offset, 0) AND m.rn <= greatest(p_offset, 0) + least(greatest(p_limit, 0), 10000)
  ORDER BY m.rn;
$function$;

CREATE OR REPLACE FUNCTION public.sitemap_products_count()
 RETURNS integer
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT coalesce(max(rn), 0) FROM sitemap_products_mv;
$function$;

-- Günlük yenileme (/api/cron/refresh-sitemap). Yenileme sırasında eski liste okunmaya devam eder.
CREATE OR REPLACE FUNCTION public.refresh_sitemap_products()
 RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' SET statement_timeout TO '120s'
AS $function$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.sitemap_products_mv;
  RETURN (SELECT coalesce(max(rn), 0) FROM public.sitemap_products_mv);
END;
$function$;
REVOKE ALL ON FUNCTION public.refresh_sitemap_products() FROM PUBLIC, anon, authenticated;
