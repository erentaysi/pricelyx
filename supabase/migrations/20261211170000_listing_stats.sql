-- Kategori ve marka sayfaları için gerçek veriden özet ve SSS (yol haritası 3.4, 11 Aralık 2026).
-- Ağır toplama sayfa açılışında değil, gece bir kez yapılır (Free plan CPU'su yavaş: tek geçiş ~20 sn).
-- Satır silinmez; her gece güncellenir. Sayfa 3 günden eski satırı göstermez.

CREATE TABLE IF NOT EXISTS public.listing_stats (
  kind text NOT NULL CHECK (kind IN ('category', 'brand')),
  ref_id integer NOT NULL,
  n integer NOT NULL,                 -- fiyatı olan ürün
  multi integer NOT NULL,             -- 2+ mağazada fiyatı olan ürün
  min_price numeric,
  median_price numeric,
  median_gap numeric,                 -- 2+ mağazalı üründe (en pahalı - en ucuz) / en ucuz, ortanca
  gap_n integer NOT NULL DEFAULT 0,   -- o ortancanın dayandığı ürün sayısı
  vendors integer NOT NULL DEFAULT 0, -- en az bir güncel fiyatı olan mağaza
  top_vendors jsonb NOT NULL DEFAULT '[]', -- 2+ mağazalı üründe en ucuz fiyatın en sık çıktığı mağazalar [{name, n}]
  top_related jsonb NOT NULL DEFAULT '[]', -- kategoride: markalar [{id,name,n}], markada: kategoriler [{id,name,slug,n}]
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, ref_id)
);
ALTER TABLE public.listing_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY listing_stats_read ON public.listing_stats FOR SELECT TO anon, authenticated USING (true);
GRANT SELECT ON public.listing_stats TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.piinti_refresh_listing_stats()
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' SET statement_timeout TO '180s'
AS $$
DECLARE
  rows_done integer;
BEGIN
  CREATE TEMP TABLE _base ON COMMIT DROP AS
    SELECT id, category_id, brand_id, best_price, store_count, best_vendor_id
    FROM products WHERE canonical_id IS NULL AND best_price > 0;

  CREATE TEMP TABLE _fresh ON COMMIT DROP AS
    SELECT coalesce(p.canonical_id, p.id) AS root, pp.vendor_id, pp.price
    FROM product_prices pp JOIN products p ON p.id = pp.product_id
    WHERE pp.price > 0 AND pp.last_updated_at > now() - interval '30 days' AND coalesce(pp.product_url, '') <> '';

  CREATE TEMP TABLE _gap ON COMMIT DROP AS
    SELECT root, (max(price) - min(price)) / min(price) AS g
    FROM _fresh GROUP BY root HAVING count(DISTINCT vendor_id) >= 2;

  INSERT INTO listing_stats (kind, ref_id, n, multi, min_price, median_price, median_gap, gap_n, updated_at)
  SELECT CASE WHEN grouping(b.category_id) = 0 THEN 'category' ELSE 'brand' END,
         coalesce(b.category_id, b.brand_id),
         count(*), count(*) FILTER (WHERE b.store_count >= 2),
         min(b.best_price),
         round(percentile_cont(0.5) WITHIN GROUP (ORDER BY b.best_price)::numeric, 2),
         round(percentile_cont(0.5) WITHIN GROUP (ORDER BY g.g)::numeric, 4),
         count(g.g), now()
  FROM _base b LEFT JOIN _gap g ON g.root = b.id
  WHERE b.category_id IS NOT NULL OR b.brand_id IS NOT NULL
  GROUP BY GROUPING SETS ((b.category_id), (b.brand_id))
  HAVING (grouping(b.category_id) = 0 AND b.category_id IS NOT NULL)
      OR (grouping(b.brand_id) = 0 AND b.brand_id IS NOT NULL)
  ON CONFLICT (kind, ref_id) DO UPDATE SET
    n = EXCLUDED.n, multi = EXCLUDED.multi, min_price = EXCLUDED.min_price, median_price = EXCLUDED.median_price,
    median_gap = EXCLUDED.median_gap, gap_n = EXCLUDED.gap_n, updated_at = EXCLUDED.updated_at,
    vendors = 0, top_vendors = '[]', top_related = '[]'; -- aşağıda yeniden doldurulur
  GET DIAGNOSTICS rows_done = ROW_COUNT;

  -- En ucuz fiyatın en sık çıktığı mağazalar: yalnız 2+ mağazalı ürünlerde (tek mağazalı üründe 'en ucuz' anlamsız)
  UPDATE listing_stats s SET top_vendors = v.top
  FROM (
    SELECT kind, ref_id,
           coalesce(jsonb_agg(jsonb_build_object('name', name, 'n', c) ORDER BY c DESC) FILTER (WHERE rk <= 3), '[]') AS top
    FROM (
      SELECT x.kind, x.ref_id, vd.name, x.c,
             row_number() OVER (PARTITION BY x.kind, x.ref_id ORDER BY x.c DESC) AS rk
      FROM (
        SELECT 'category' AS kind, category_id AS ref_id, best_vendor_id, count(*) AS c
        FROM _base WHERE category_id IS NOT NULL AND best_vendor_id IS NOT NULL AND store_count >= 2 GROUP BY category_id, best_vendor_id
        UNION ALL
        SELECT 'brand', brand_id, best_vendor_id, count(*)
        FROM _base WHERE brand_id IS NOT NULL AND best_vendor_id IS NOT NULL AND store_count >= 2 GROUP BY brand_id, best_vendor_id
      ) x JOIN vendors vd ON vd.id = x.best_vendor_id
    ) r GROUP BY kind, ref_id
  ) v WHERE s.kind = v.kind AND s.ref_id = v.ref_id;

  UPDATE listing_stats s SET vendors = v.vendors
  FROM (
    SELECT 'category' AS kind, b.category_id AS ref_id, count(DISTINCT f.vendor_id) AS vendors
    FROM _base b JOIN _fresh f ON f.root = b.id WHERE b.category_id IS NOT NULL GROUP BY b.category_id
    UNION ALL
    SELECT 'brand', b.brand_id, count(DISTINCT f.vendor_id)
    FROM _base b JOIN _fresh f ON f.root = b.id WHERE b.brand_id IS NOT NULL GROUP BY b.brand_id
  ) v WHERE s.kind = v.kind AND s.ref_id = v.ref_id;

  -- Kategoride en çok ürünü olan markalar, markada en çok ürünü olan kategoriler
  UPDATE listing_stats s SET top_related = t.top
  FROM (
    SELECT category_id AS ref_id,
           jsonb_agg(jsonb_build_object('id', brand_id, 'name', name, 'n', c) ORDER BY c DESC) AS top
    FROM (
      SELECT b.category_id, b.brand_id, br.name, count(*) AS c,
             row_number() OVER (PARTITION BY b.category_id ORDER BY count(*) DESC) AS rk
      FROM _base b JOIN brands br ON br.id = b.brand_id
      WHERE b.category_id IS NOT NULL GROUP BY b.category_id, b.brand_id, br.name
    ) z WHERE rk <= 6 GROUP BY category_id
  ) t WHERE s.kind = 'category' AND s.ref_id = t.ref_id;

  UPDATE listing_stats s SET top_related = t.top
  FROM (
    SELECT brand_id AS ref_id,
           jsonb_agg(jsonb_build_object('id', category_id, 'name', name, 'slug', slug, 'n', c) ORDER BY c DESC) AS top
    FROM (
      SELECT b.brand_id, b.category_id, c.name, c.slug, count(*) AS c,
             row_number() OVER (PARTITION BY b.brand_id ORDER BY count(*) DESC) AS rk
      FROM _base b JOIN categories c ON c.id = b.category_id
      WHERE b.brand_id IS NOT NULL GROUP BY b.brand_id, b.category_id, c.name, c.slug
    ) z WHERE rk <= 6 GROUP BY brand_id
  ) t WHERE s.kind = 'brand' AND s.ref_id = t.ref_id;

  RETURN rows_done;
END;
$$;
REVOKE ALL ON FUNCTION public.piinti_refresh_listing_stats() FROM PUBLIC, anon, authenticated;

-- Her gece 02:20 UTC (05:20 TR), trafik en düşükken.
SELECT cron.schedule('refresh-listing-stats', '20 2 * * *', $$SELECT public.piinti_refresh_listing_stats()$$);
