-- Ürün sayfasındaki "benzer ürünler" (InternalLinks) ve marka/kategori listeleri brand_id / category_id ile süzüp
-- store_count'a göre sıralıyor; bu sütunlarda indeks yoktu, her istek 71 bin satırlık indeksi baştan tarıyordu
-- (pg_stat_statements: ~200 bin çağrı). Google'ın ürün taraması bu sorguları saatte binlerce kez çalıştırıyor.
CREATE INDEX IF NOT EXISTS products_brand_listing_idx
  ON public.products (brand_id, store_count DESC) WHERE canonical_id IS NULL;
CREATE INDEX IF NOT EXISTS products_category_listing_idx
  ON public.products (category_id, store_count DESC) WHERE canonical_id IS NULL;
