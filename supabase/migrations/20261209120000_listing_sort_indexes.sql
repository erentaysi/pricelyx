-- Kategori ve marka sayfası sorgusunun sıralamasıyla birebir aynı indeksler (store_count DESC, best_price ASC NULLS LAST,
-- created_at DESC). Eski indeksler yalnız store_count'a göre sıralıydı: Postgres binlerce satırı okuyup yeniden sıralıyordu
-- (ev-yasam ~670 ms, soğuk önbellekte anon rolünün 3 sn sınırını aşıp 500 veriyordu; 9 Aralık 2026).
CREATE INDEX IF NOT EXISTS products_category_sort_idx
  ON public.products (category_id, store_count DESC, best_price ASC NULLS LAST, created_at DESC)
  WHERE canonical_id IS NULL;
CREATE INDEX IF NOT EXISTS products_brand_sort_idx
  ON public.products (brand_id, store_count DESC, best_price ASC NULLS LAST, created_at DESC)
  WHERE canonical_id IS NULL;
