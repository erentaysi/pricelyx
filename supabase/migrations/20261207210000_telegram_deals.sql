-- Telegram indirim kanalı (@piinti): gerçek fiyat düşüşü adayları + paylaşım kaydı.
-- Eşik değerleri kodda tek yerde: lib/telegram/config.js (bu fonksiyona parametre olarak gelir).

CREATE TABLE IF NOT EXISTS public.telegram_posts (
  id bigserial PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE, -- ana ürün (sayfası paylaşılan)
  vendor_id integer REFERENCES public.vendors(id) ON DELETE SET NULL,
  price numeric NOT NULL,
  avg30 numeric NOT NULL,
  drop_pct integer NOT NULL,
  message_id bigint,
  posted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_posts_posted_at_idx ON public.telegram_posts (posted_at DESC);
CREATE INDEX IF NOT EXISTS telegram_posts_product_idx ON public.telegram_posts (product_id, posted_at DESC);
ALTER TABLE public.telegram_posts ENABLE ROW LEVEL SECURITY; -- yalnız service role

/**
 * Adaylar: her mağaza fiyatı için son 30 günün ZAMAN AĞIRLIKLI ortalaması (price_history yalnız değişimde yazılır;
 * her fiyat geçerli kaldığı süre kadar sayılır). Ürün başına en büyük düşüşlü tek mağaza döner, oran büyükten küçüğe.
 */
CREATE OR REPLACE FUNCTION public.telegram_deal_candidates(
  p_min_drop_pct numeric, p_max_drop_pct numeric, p_min_history_days integer, p_fresh_hours integer,
  p_min_price numeric, p_cooldown_days integer, p_limit integer DEFAULT 20)
 RETURNS TABLE(product_id uuid, slug text, title text, image_url text, vendor_id integer, store text,
               price numeric, avg30 numeric, drop_pct integer, history_days integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH win AS (SELECT now() - interval '30 days' AS t0),
  offers AS (
    SELECT pp.product_id, pp.vendor_id, pp.price
    FROM product_prices pp
    WHERE pp.price >= p_min_price AND pp.in_stock IS NOT FALSE
      AND coalesce(pp.product_url, '') LIKE 'http%'
      AND coalesce(pp.last_updated_at, pp.updated_at) > now() - make_interval(hours => p_fresh_hours)
  ),
  hist AS ( -- pencere içindeki kayıtlar + pencereden önceki son kayıt (pencere başına kırpılır)
    SELECT h.product_id, h.vendor_id, h.price, greatest(h.recorded_at, (SELECT t0 FROM win)) AS t
    FROM price_history h JOIN offers o USING (product_id, vendor_id)
    WHERE h.recorded_at >= (SELECT t0 FROM win)
    UNION ALL
    (SELECT DISTINCT ON (h.product_id, h.vendor_id) h.product_id, h.vendor_id, h.price, (SELECT t0 FROM win)
     FROM price_history h JOIN offers o USING (product_id, vendor_id)
     WHERE h.recorded_at < (SELECT t0 FROM win)
     ORDER BY h.product_id, h.vendor_id, h.recorded_at DESC)
  ),
  seg AS (
    SELECT product_id, vendor_id, price,
      extract(epoch FROM coalesce(lead(t) OVER (PARTITION BY product_id, vendor_id ORDER BY t), now()) - t) AS dur
    FROM hist
  ),
  avgp AS (
    SELECT product_id, vendor_id, sum(price * dur) / nullif(sum(dur), 0) AS avg30
    FROM seg GROUP BY 1, 2
  ),
  firsts AS (
    SELECT h.product_id, h.vendor_id, min(h.recorded_at) AS first_at
    FROM price_history h JOIN offers o USING (product_id, vendor_id) GROUP BY 1, 2
  ),
  c AS (
    SELECT coalesce(p.canonical_id, p.id) AS root, o.vendor_id, o.price, a.avg30,
      round(100 * (1 - o.price / a.avg30))::int AS pct,
      floor(extract(epoch FROM now() - f.first_at) / 86400)::int AS hdays
    FROM offers o
    JOIN avgp a USING (product_id, vendor_id)
    JOIN firsts f USING (product_id, vendor_id)
    JOIN products p ON p.id = o.product_id
    WHERE f.first_at <= now() - make_interval(days => p_min_history_days)
      AND a.avg30 > 0
      AND o.price <= a.avg30 * (1 - p_min_drop_pct / 100)
      AND o.price >= a.avg30 * (1 - p_max_drop_pct / 100)
  ),
  best AS (
    SELECT DISTINCT ON (root) * FROM c ORDER BY root, pct DESC
  )
  SELECT r.id, r.slug, r.title, r.image_url, b.vendor_id, v.name, b.price, round(b.avg30, 2), b.pct, b.hdays
  FROM best b
  JOIN products r ON r.id = b.root
  JOIN vendors v ON v.id = b.vendor_id
  WHERE coalesce(r.slug, '') <> '' AND coalesce(r.title, '') <> ''
    AND NOT EXISTS (SELECT 1 FROM telegram_posts t WHERE t.product_id = r.id
                    AND t.posted_at > now() - make_interval(days => p_cooldown_days))
  ORDER BY b.pct DESC, b.price DESC
  LIMIT p_limit;
$function$;

REVOKE ALL ON FUNCTION public.telegram_deal_candidates(numeric, numeric, integer, integer, numeric, integer, integer) FROM PUBLIC, anon, authenticated;
