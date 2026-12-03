-- Sosyal medya içerik hattı: her gün gerçek fiyat verisinden bir carousel (sonra video) üretilir.
-- social_posts satırı sabittir: görseller ve video aynı veriden, paylaşım anındaki rakamlarla çıkar.

CREATE TABLE IF NOT EXISTS public.social_posts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_date   date NOT NULL,
  kind        text NOT NULL,                 -- fiyat-farki | fiyat-dususu | rehber
  title       text NOT NULL,
  slides      jsonb NOT NULL,                -- [{ type, ... }]
  caption     text NOT NULL,
  status      text NOT NULL DEFAULT 'draft', -- draft | published | skipped
  published   jsonb NOT NULL DEFAULT '{}'::jsonb, -- { instagram: {...}, tiktok: {...} }
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_date, kind)
);
ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
-- Okuma/yazma yalnız service role (politika yok = anon/authenticated erişemez).

-- Aynı ürünün mağazalar arasındaki fiyat farkı (son 3 günde doğrulanmış linkli fiyatlar).
-- %10-50 arası: daha küçüğü ilgi çekmez, daha büyüğü çoğunlukla yanlış eşleşme ya da farklı varyanttır.
-- Her kategoriden en fazla bir ürün (çeşitlilik).
CREATE OR REPLACE FUNCTION public.social_gap_picks(p_limit integer DEFAULT 5)
 RETURNS TABLE(slug text, title text, image_url text, min_price numeric, max_price numeric, store_count integer,
               cheapest_store text, dearest_store text, gap numeric, gap_pct integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH o AS (
    SELECT coalesce(p.canonical_id, p.id) AS root, pp.price, v.name AS store
    FROM product_prices pp
    JOIN products p ON p.id = pp.product_id
    JOIN vendors v ON v.id = pp.vendor_id
    WHERE coalesce(pp.product_url, '') <> '' AND pp.price > 0 AND pp.updated_at > now() - interval '3 days'
  ), a AS (
    SELECT root, min(price) AS mn, max(price) AS mx, count(DISTINCT store)::int AS n,
           (array_agg(store ORDER BY price))[1] AS cheap, (array_agg(store ORDER BY price DESC))[1] AS dear
    FROM o GROUP BY root HAVING count(DISTINCT store) >= 2
  ), c AS (
    SELECT DISTINCT ON (coalesce(r.category_id::text, r.id::text))
           r.slug, r.title, r.image_url, a.mn, a.mx, a.n, a.cheap, a.dear, a.mx - a.mn AS gap
    FROM a JOIN products r ON r.id = a.root
    WHERE r.slug IS NOT NULL AND a.mn >= 100 AND (a.mx - a.mn) / a.mx BETWEEN 0.10 AND 0.50
    ORDER BY coalesce(r.category_id::text, r.id::text), a.mx - a.mn DESC
  )
  SELECT slug, title, image_url, mn, mx, n, cheap, dear, gap, round(100 * gap / mx)::int
  FROM c ORDER BY gap DESC LIMIT least(greatest(p_limit, 1), 20);
$$;

-- Son 3 günde fiyatı düşen ürünler (önceki fiyat en az 20 saat geçerli kalmış): mağazanın şu anki (linkli) fiyatı, bir önceki kayda göre %10-50 düşük.
CREATE OR REPLACE FUNCTION public.social_drop_picks(p_limit integer DEFAULT 5)
 RETURNS TABLE(slug text, title text, image_url text, store text, old_price numeric, new_price numeric,
               drop numeric, drop_pct integer, old_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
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
      -- önceki fiyat en az 20 saat geçerli kalmış olmalı: aynı turda birkaç saniye arayla yazılan
      -- beden/renk varyantı fiyatları "düşüş" sayılmasın
      AND h.prev_at < h.recorded_at - interval '20 hours'
      AND pp.price = h.price AND coalesce(pp.product_url, '') <> '' AND r.slug IS NOT NULL
      AND h.price >= 100 AND (h.prev_price - h.price) / h.prev_price BETWEEN 0.10 AND 0.50
    ORDER BY coalesce(r.category_id::text, r.id::text), h.prev_price - h.price DESC
  )
  SELECT slug, title, image_url, store, prev_price, price, prev_price - price,
         round(100 * (prev_price - price) / prev_price)::int, prev_at
  FROM d ORDER BY (prev_price - price) / prev_price DESC LIMIT least(greatest(p_limit, 1), 20);
$$;

REVOKE ALL ON FUNCTION public.social_gap_picks(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.social_drop_picks(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.social_gap_picks(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.social_drop_picks(integer) TO service_role;
