-- "Aynı ürün, farklı fiyat" adayları, en ucuz ve en pahalı mağaza linkleriyle birlikte.
-- Hatalı eşleşmeleri (farklı model aynı ürüne bağlanmış) uygulama tarafı model koduyla eler
-- (lib/social/listing-match.ts); bu yüzden çok sayıda aday döner, kategori çeşitliliği orada sağlanır.
CREATE OR REPLACE FUNCTION public.social_gap_candidates(p_limit integer DEFAULT 200)
RETURNS TABLE(slug text, title text, image_url text, category_id integer, min_price numeric, max_price numeric,
              store_count integer, cheapest_store text, dearest_store text, cheapest_url text, dearest_url text,
              gap numeric, gap_pct integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH o AS (
    SELECT coalesce(p.canonical_id, p.id) AS root, pp.price, v.name AS store, pp.product_url AS url
    FROM product_prices pp
    JOIN products p ON p.id = pp.product_id
    JOIN vendors v ON v.id = pp.vendor_id
    WHERE coalesce(pp.product_url, '') <> '' AND pp.price > 0 AND pp.updated_at > now() - interval '3 days'
  ), a AS (
    SELECT root, min(price) AS mn, max(price) AS mx, count(DISTINCT store)::int AS n,
           (array_agg(store ORDER BY price))[1] AS cheap, (array_agg(store ORDER BY price DESC))[1] AS dear,
           (array_agg(url ORDER BY price))[1] AS cheap_url, (array_agg(url ORDER BY price DESC))[1] AS dear_url
    FROM o GROUP BY root HAVING count(DISTINCT store) >= 2
  )
  SELECT r.slug, r.title, r.image_url, r.category_id, a.mn, a.mx, a.n, a.cheap, a.dear, a.cheap_url, a.dear_url,
         a.mx - a.mn, round(100 * (a.mx - a.mn) / a.mx)::int
  FROM a JOIN products r ON r.id = a.root
  WHERE r.slug IS NOT NULL AND a.mn >= 100 AND (a.mx - a.mn) / a.mx BETWEEN 0.10 AND 0.50
  ORDER BY a.mx - a.mn DESC
  LIMIT least(greatest(p_limit, 1), 500);
$$;
REVOKE ALL ON FUNCTION public.social_gap_candidates(integer) FROM public, anon, authenticated;
