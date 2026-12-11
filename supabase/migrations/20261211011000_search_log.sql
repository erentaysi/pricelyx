-- Aranan kelimeler (kişisel veri yok: yalnız normalize edilmiş arama metni, sonuç sayısı ve zaman).
CREATE TABLE IF NOT EXISTS public.search_log (
  id bigserial PRIMARY KEY,
  q text NOT NULL,
  results integer NOT NULL,
  fuzzy boolean NOT NULL DEFAULT false,
  barcode boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS search_log_created_idx ON public.search_log (created_at DESC);
ALTER TABLE public.search_log ENABLE ROW LEVEL SECURITY;
