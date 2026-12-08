-- social_gap_candidates canlı hesapta disk durumuna göre 1-25 sn sürüyor; PostgREST'in 8 sn sınırına
-- (authenticator statement_timeout) takılıp sabah gönderisini düşürüyordu. Fonksiyondaki SET statement_timeout
-- çalışan ifadeyi uzatmadığı için hesap veritabanının içinde pg_cron ile (sınırsız) yapılır, sonuç tabloya yazılır;
-- social_gap_candidates artık yalnızca bu tabloyu okur (milisaniyeler).
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE IF NOT EXISTS public.social_gap_cache (
  rn int PRIMARY KEY,
  slug text, title text, image_url text, category_id int,
  min_price numeric, max_price numeric, store_count int,
  cheapest_store text, dearest_store text, cheapest_url text, dearest_url text,
  gap numeric, gap_pct int,
  computed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.social_gap_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.social_gap_cache FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.refresh_social_gap_cache()
 RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  CREATE TEMP TABLE _gap ON COMMIT DROP AS
  WITH m AS MATERIALIZED (
    SELECT id FROM products WHERE store_count >= 2 AND canonical_id IS NULL AND slug IS NOT NULL
  ), fam AS (
    SELECT id AS root, id AS pid FROM m
    UNION ALL
    SELECT p.canonical_id, p.id FROM products p JOIN m ON p.canonical_id = m.id
  ), o AS (
    SELECT f.root, pp.price, v.name AS store, pp.product_url AS url
    FROM fam f
    JOIN product_prices pp ON pp.product_id = f.pid
    JOIN vendors v ON v.id = pp.vendor_id
    WHERE coalesce(pp.product_url, '') <> '' AND pp.price > 0 AND pp.updated_at > now() - interval '3 days'
  ), a AS (
    SELECT root, min(price) AS mn, max(price) AS mx, count(DISTINCT store)::int AS n,
           (array_agg(store ORDER BY price))[1] AS cheap, (array_agg(store ORDER BY price DESC))[1] AS dear,
           (array_agg(url ORDER BY price))[1] AS cheap_url, (array_agg(url ORDER BY price DESC))[1] AS dear_url
    FROM o GROUP BY root HAVING count(DISTINCT store) >= 2
  )
  SELECT row_number() OVER (ORDER BY a.mx - a.mn DESC)::int AS rn,
         r.slug::text, r.title::text, r.image_url::text, r.category_id::int, a.mn, a.mx, a.n,
         a.cheap::text, a.dear::text, a.cheap_url::text, a.dear_url::text,
         a.mx - a.mn AS gap, round(100 * (a.mx - a.mn) / a.mx)::int AS gap_pct
  FROM a JOIN products r ON r.id = a.root
  WHERE r.slug IS NOT NULL AND a.mn >= 100 AND (a.mx - a.mn) / a.mx BETWEEN 0.10 AND 0.50
  ORDER BY a.mx - a.mn DESC
  LIMIT 500;

  DELETE FROM social_gap_cache;
  INSERT INTO social_gap_cache (rn, slug, title, image_url, category_id, min_price, max_price, store_count,
                                cheapest_store, dearest_store, cheapest_url, dearest_url, gap, gap_pct)
  SELECT * FROM _gap;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.refresh_social_gap_cache() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.social_gap_candidates(p_limit integer DEFAULT 200)
 RETURNS TABLE(slug text, title text, image_url text, category_id integer, min_price numeric, max_price numeric,
               store_count integer, cheapest_store text, dearest_store text, cheapest_url text, dearest_url text,
               gap numeric, gap_pct integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT c.slug, c.title, c.image_url, c.category_id, c.min_price, c.max_price, c.store_count,
         c.cheapest_store, c.dearest_store, c.cheapest_url, c.dearest_url, c.gap, c.gap_pct
  FROM social_gap_cache c
  ORDER BY c.rn
  LIMIT least(greatest(p_limit, 1), 500);
$function$;

-- Sabah gönderisi 08:00 UTC'de üretilir; liste 07:40'ta ve gün içinde 6 saatte bir tazelenir.
SELECT cron.schedule('refresh-social-gap', '40 1,7,13,19 * * *', $$SELECT public.refresh_social_gap_cache()$$);
