-- Ürün başına teklif özeti: listelerde fiyata / mağaza sayısına göre sıralama ve kartlarda "N mağaza · en ucuz X".
-- Yalnızca linkli ve son 30 günde güncellenmiş fiyatlar sayılır (lib/price-utils.ts STALE_PRICE_THRESHOLD_DAYS ile aynı).
-- Fiyat satırı değişince tetikleyici o ürünü günceller; bayatlama için sync-xml cron'u her gece refresh_all_product_offers() çağırır.
-- Yalnızca kolon/fonksiyon ekler; veri silmez. Tekrar çalıştırılabilir.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS best_price numeric,
  ADD COLUMN IF NOT EXISTS best_vendor_id integer,
  ADD COLUMN IF NOT EXISTS store_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.refresh_product_offer(pid uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE products p SET
    best_price = s.best_price,
    best_vendor_id = s.best_vendor_id,
    store_count = COALESCE(s.store_count, 0)
  FROM (SELECT pid AS id) x
  LEFT JOIN LATERAL (
    SELECT min(pp.price) AS best_price,
           (array_agg(pp.vendor_id ORDER BY pp.price ASC))[1] AS best_vendor_id,
           count(DISTINCT pp.vendor_id)::int AS store_count
    FROM product_prices pp
    WHERE pp.product_id = pid AND pp.product_url <> '' AND pp.price > 0
      AND pp.last_updated_at > now() - interval '30 days'
  ) s ON true
  WHERE p.id = x.id
    AND (p.best_price IS DISTINCT FROM s.best_price
      OR p.best_vendor_id IS DISTINCT FROM s.best_vendor_id
      OR p.store_count IS DISTINCT FROM COALESCE(s.store_count, 0));
$$;

CREATE OR REPLACE FUNCTION public.refresh_all_product_offers()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH s AS (
    SELECT pp.product_id,
           min(pp.price) AS best_price,
           (array_agg(pp.vendor_id ORDER BY pp.price ASC))[1] AS best_vendor_id,
           count(DISTINCT pp.vendor_id)::int AS store_count
    FROM product_prices pp
    WHERE pp.product_url <> '' AND pp.price > 0 AND pp.last_updated_at > now() - interval '30 days'
    GROUP BY pp.product_id
  ), u AS (
    UPDATE products p SET
      best_price = s.best_price,
      best_vendor_id = s.best_vendor_id,
      store_count = COALESCE(s.store_count, 0)
    FROM products p2 LEFT JOIN s ON s.product_id = p2.id
    WHERE p.id = p2.id
      AND (p.best_price IS DISTINCT FROM s.best_price
        OR p.best_vendor_id IS DISTINCT FROM s.best_vendor_id
        OR p.store_count IS DISTINCT FROM COALESCE(s.store_count, 0))
    RETURNING 1
  )
  SELECT count(*)::int FROM u;
$$;

CREATE OR REPLACE FUNCTION public.trg_product_prices_offer()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN PERFORM refresh_product_offer(NEW.product_id); END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') AND (TG_OP = 'DELETE' OR OLD.product_id IS DISTINCT FROM NEW.product_id) THEN
    PERFORM refresh_product_offer(OLD.product_id);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE TRIGGER product_prices_offer
  AFTER INSERT OR UPDATE OR DELETE ON public.product_prices
  FOR EACH ROW EXECUTE FUNCTION public.trg_product_prices_offer();

-- Yalnızca sunucu (service role) çağırır
REVOKE EXECUTE ON FUNCTION public.refresh_product_offer(uuid) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.refresh_all_product_offers() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.trg_product_prices_offer() FROM anon, authenticated, public;

CREATE INDEX IF NOT EXISTS products_listing_offer_idx
  ON public.products (store_count DESC, best_price ASC) WHERE canonical_id IS NULL;
CREATE INDEX IF NOT EXISTS products_best_price_idx
  ON public.products (best_price) WHERE canonical_id IS NULL AND best_price IS NOT NULL;

-- İlk doldurma ayrıca çalıştırıldı: SELECT public.refresh_all_product_offers();
