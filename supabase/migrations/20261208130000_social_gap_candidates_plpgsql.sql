-- social_gap_candidates sabah 08:00 UTC cron'unda (feed senkronlarıyla aynı anda) süre sınırına takılıyordu:
-- SECURITY DEFINER SQL fonksiyonu genel planla 4,5 sn, düz sorgu 1,2 sn. Telegram adaylarındaki gibi
-- plpgsql + EXECUTE ile her çağrıda gerçek değerle planlanıyor. Sonuç ve imza aynı.
CREATE OR REPLACE FUNCTION public.social_gap_candidates(p_limit integer DEFAULT 200)
 RETURNS TABLE(slug text, title text, image_url text, category_id integer, min_price numeric, max_price numeric,
               store_count integer, cheapest_store text, dearest_store text, cheapest_url text, dearest_url text,
               gap numeric, gap_pct integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY EXECUTE $q$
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
  SELECT r.slug::text, r.title::text, r.image_url::text, r.category_id::int, a.mn::numeric, a.mx::numeric, a.n,
         a.cheap::text, a.dear::text, a.cheap_url::text, a.dear_url::text,
         (a.mx - a.mn)::numeric, round(100 * (a.mx - a.mn) / a.mx)::int
  FROM a JOIN products r ON r.id = a.root
  WHERE r.slug IS NOT NULL AND a.mn >= 100 AND (a.mx - a.mn) / a.mx BETWEEN 0.10 AND 0.50
  ORDER BY a.mx - a.mn DESC
  LIMIT least(greatest($1, 1), 500)
  $q$ USING p_limit;
END;
$function$;
