-- /en-ucuz/sneaker 10 sn'de 500 veriyordu (16 Aralık 2026): sorgu tek başına 0,36 sn, SQL fonksiyonu olarak 8,6 sn.
-- Parametreli genel plan ILIKE eşleşmesini yanlış tahmin ediyor. EXECUTE ... USING her çağrıda değerlere göre plan kurar.
-- Gövde ve dönüş tipi aynı.
CREATE OR REPLACE FUNCTION public.topic_products(p_include text[], p_exclude text[], p_limit integer DEFAULT 30)
 RETURNS TABLE(slug text, title text, image_url text, min_price numeric, max_price numeric, store_count integer, cheapest_store text, last_update timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY EXECUTE $q$
  WITH cand AS (
    SELECT p.id, p.slug::text AS slug, p.title::text AS title, p.image_url::text AS image_url
    FROM products p
    WHERE p.canonical_id IS NULL AND p.slug IS NOT NULL AND p.best_price IS NOT NULL
      AND p.title ILIKE ALL ($1)
      AND NOT (p.title ILIKE ANY (coalesce($2, ARRAY[]::text[])))
  ), fam AS (
    SELECT c.id AS root, c.id AS pid FROM cand c
    UNION ALL
    SELECT c.id, f.id FROM cand c JOIN products f ON f.canonical_id = c.id
  ), offers AS (
    SELECT fam.root AS id, pp.price, v.name::text AS store, pp.updated_at
    FROM fam
    JOIN product_prices pp ON pp.product_id = fam.pid
    JOIN vendors v ON v.id = pp.vendor_id
    WHERE coalesce(pp.product_url, '') <> '' AND pp.price > 0 AND pp.updated_at > now() - interval '30 days'
  ), agg AS (
    SELECT o.id, min(o.price) AS min_price, max(o.price) AS max_price, count(DISTINCT o.store)::int AS store_count,
           (array_agg(o.store ORDER BY o.price))[1] AS cheapest_store, max(o.updated_at) AS last_update
    FROM offers o GROUP BY o.id
  )
  SELECT c.slug, c.title, c.image_url, a.min_price::numeric, a.max_price::numeric, a.store_count, a.cheapest_store, a.last_update
  FROM cand c JOIN agg a ON a.id = c.id
  ORDER BY a.store_count DESC, a.min_price ASC
  LIMIT least(greatest($3, 1), 100)
  $q$ USING p_include, p_exclude, p_limit;
END;
$function$;
