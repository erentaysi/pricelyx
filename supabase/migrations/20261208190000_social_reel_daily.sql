-- Günlük "fiyatı düşenler" Reels'i:
-- 1) social_drop_picks canlı hesapta 40 günlük price_history'yi tarıyor (3+ sn, büyüdükçe PostgREST'in 8 sn sınırına
--    yaklaşır). social_gap_candidates gibi pg_cron ile önceden hesaplanıp tabloya yazılır; fonksiyon tabloyu okur.
-- 2) social_posts.telegram_message_id: günün Reels videosu @piinti kanalına bir kez gönderilsin diye.
CREATE TABLE IF NOT EXISTS public.social_drop_cache (
  rn int PRIMARY KEY,
  slug text, title text, image_url text, store text,
  old_price numeric, new_price numeric, drop numeric, drop_pct int, old_at timestamptz,
  computed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.social_drop_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.social_drop_cache FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.refresh_social_drop_cache()
 RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE n int;
BEGIN
  CREATE TEMP TABLE _drop ON COMMIT DROP AS
  WITH h AS (
    SELECT product_id, vendor_id, price, recorded_at,
           lag(price) OVER w AS prev_price, lag(recorded_at) OVER w AS prev_at,
           row_number() OVER (PARTITION BY product_id, vendor_id ORDER BY recorded_at DESC) AS rn
    FROM price_history WHERE recorded_at > now() - interval '40 days'
    WINDOW w AS (PARTITION BY product_id, vendor_id ORDER BY recorded_at)
  ), d AS (
    SELECT DISTINCT ON (coalesce(r.category_id::text, r.id::text))
           r.slug, r.title, r.image_url, v.name AS store, h.prev_price, h.price, h.prev_at
    FROM h
    JOIN products p ON p.id = h.product_id
    JOIN products r ON r.id = coalesce(p.canonical_id, p.id)
    JOIN product_prices pp ON pp.product_id = h.product_id AND pp.vendor_id = h.vendor_id
    JOIN vendors v ON v.id = h.vendor_id
    WHERE h.rn = 1 AND h.recorded_at > now() - interval '3 days' AND h.prev_price IS NOT NULL
      AND h.prev_at < h.recorded_at - interval '20 hours'
      AND pp.price = h.price AND coalesce(pp.product_url, '') <> '' AND r.slug IS NOT NULL
      AND h.price >= 100 AND (h.prev_price - h.price) / h.prev_price BETWEEN 0.10 AND 0.50
    ORDER BY coalesce(r.category_id::text, r.id::text), h.prev_price - h.price DESC
  )
  SELECT row_number() OVER (ORDER BY (prev_price - price) / prev_price DESC)::int AS rn,
         slug::text, title::text, image_url::text, store::text, prev_price, price, prev_price - price AS drop,
         round(100 * (prev_price - price) / prev_price)::int AS drop_pct, prev_at
  FROM d ORDER BY (prev_price - price) / prev_price DESC LIMIT 20;

  DELETE FROM social_drop_cache;
  INSERT INTO social_drop_cache (rn, slug, title, image_url, store, old_price, new_price, drop, drop_pct, old_at)
  SELECT * FROM _drop;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.refresh_social_drop_cache() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.social_drop_picks(p_limit integer DEFAULT 5)
 RETURNS TABLE(slug text, title text, image_url text, store text, old_price numeric, new_price numeric,
               drop numeric, drop_pct integer, old_at timestamp with time zone)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT c.slug, c.title, c.image_url, c.store, c.old_price, c.new_price, c.drop, c.drop_pct, c.old_at
  FROM social_drop_cache c ORDER BY c.rn LIMIT least(greatest(p_limit, 1), 20);
$function$;

ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS telegram_message_id bigint;

-- Sabah gönderisi 08:00 UTC; liste 07:40'ta ve 6 saatte bir tazelenir (refresh-social-gap ile aynı saatler).
SELECT cron.schedule('refresh-social-drop', '42 1,7,13,19 * * *', $$SELECT public.refresh_social_drop_cache()$$);
