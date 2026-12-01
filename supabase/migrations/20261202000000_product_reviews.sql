-- Kendi kullanıcı yorumları için tablo. Canlıda hiç kurulmamıştı: ürün sayfası her açılışta bu tabloyu
-- sorgulayıp 404 alıyordu (Supabase "Success Rate" düşüşünün ana sebebi).
-- Yalnızca ekler; veri yazmaz. Okuma herkese açık, yazma yalnızca sunucu (service role) ile.
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name   varchar(255),
  rating      smallint CHECK (rating BETWEEN 1 AND 5),
  comment     text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_reviews_product_id_idx ON public.product_reviews (product_id, created_at DESC);

ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_reviews' AND policyname = 'reviews_public_read') THEN
    CREATE POLICY reviews_public_read ON public.product_reviews FOR SELECT USING (true);
  END IF;
END $$;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.product_reviews FROM anon, authenticated;
