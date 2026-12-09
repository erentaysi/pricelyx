-- telegram_deal_candidates 7 sn sürüyordu (9 Aralık 2026; 28 bin taze teklifin tüm fiyat geçmişi pencere fonksiyonundan
-- geçiyordu) ve 8 sn sınırına takılıp saatlik turları düşürüyordu. Önce ucuz bir ön eleme: geçmişi 14 günden eski olmayan
-- ya da bugünkü fiyatı geçmişteki EN YÜKSEK fiyatın %15 altında bile olmayan teklif zaten aday olamaz (ortalama hiçbir
-- zaman en yüksek fiyatı geçmez). Pencere hesabı yalnız kalan birkaç yüz teklif için yapılır. Sonuç aynıdır.
CREATE OR REPLACE FUNCTION public.telegram_deal_candidates(
  p_min_drop_pct numeric, p_max_drop_pct numeric, p_min_history_days integer, p_fresh_hours integer,
  p_min_price numeric, p_cooldown_days integer, p_limit integer DEFAULT 20)
 RETURNS TABLE(product_id uuid, slug text, title text, image_url text, vendor_id integer, store text,
               price numeric, avg30 numeric, drop_pct integer, history_days integer)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY EXECUTE $q$
  WITH offers AS MATERIALIZED (
    SELECT pp.product_id, pp.vendor_id, pp.price
    FROM product_prices pp
    WHERE pp.price >= $5 AND pp.in_stock IS NOT FALSE
      AND coalesce(pp.product_url, '') LIKE 'http%'
      AND coalesce(pp.last_updated_at, pp.updated_at) > now() - make_interval(hours => $4)
  ),
  agg AS MATERIALIZED (
    SELECT h.product_id, h.vendor_id, min(h.recorded_at) AS first_at, max(h.price) AS max_price
    FROM price_history h GROUP BY 1, 2
  ),
  pairs AS MATERIALIZED (
    SELECT o.product_id, o.vendor_id
    FROM offers o JOIN agg a ON a.product_id = o.product_id AND a.vendor_id = o.vendor_id
    WHERE a.first_at <= now() - make_interval(days => $3)
      AND o.price <= a.max_price * (1 - $1 / 100)
  ),
  h AS (
    SELECT h.product_id, h.vendor_id, h.price, h.recorded_at,
      coalesce(lead(h.recorded_at) OVER (PARTITION BY h.product_id, h.vendor_id ORDER BY h.recorded_at), now()) AS next_at
    FROM price_history h
    JOIN pairs x ON x.product_id = h.product_id AND x.vendor_id = h.vendor_id
  ),
  stats AS (
    SELECT product_id, vendor_id, min(recorded_at) AS first_at,
      sum(price * greatest(0, extract(epoch FROM next_at - greatest(recorded_at, now() - interval '30 days'))))
        / nullif(sum(greatest(0, extract(epoch FROM next_at - greatest(recorded_at, now() - interval '30 days')))), 0) AS avg30
    FROM h GROUP BY 1, 2
  ),
  c AS (
    SELECT coalesce(p.canonical_id, p.id) AS root, o.vendor_id, o.price, s.avg30,
      round(100 * (1 - o.price / s.avg30))::int AS pct,
      floor(extract(epoch FROM now() - s.first_at) / 86400)::int AS hdays
    FROM offers o
    JOIN stats s ON s.product_id = o.product_id AND s.vendor_id = o.vendor_id
    JOIN products p ON p.id = o.product_id
    WHERE s.first_at <= now() - make_interval(days => $3)
      AND s.avg30 > 0
      AND o.price <= s.avg30 * (1 - $1 / 100)
      AND o.price >= s.avg30 * (1 - $2 / 100)
  ),
  best AS (
    SELECT DISTINCT ON (root) * FROM c ORDER BY root, pct DESC
  )
  SELECT r.id, r.slug::text, r.title::text, r.image_url::text, b.vendor_id, v.name::text, b.price::numeric, round(b.avg30, 2)::numeric, b.pct, b.hdays
  FROM best b
  JOIN products r ON r.id = b.root
  JOIN vendors v ON v.id = b.vendor_id
  WHERE coalesce(r.slug, '') <> '' AND coalesce(r.title, '') <> ''
    AND NOT EXISTS (SELECT 1 FROM telegram_posts t WHERE t.product_id = r.id
                    AND t.posted_at > now() - make_interval(days => $6))
  ORDER BY b.pct DESC, b.price DESC
  LIMIT $7
  $q$ USING p_min_drop_pct, p_max_drop_pct, p_min_history_days, p_fresh_hours, p_min_price, p_cooldown_days, p_limit;
END;
$function$;
