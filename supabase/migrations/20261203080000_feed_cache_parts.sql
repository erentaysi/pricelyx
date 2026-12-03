-- Büyük feed önbelleği parça parça: tek jsonb satırı 8 sn sorgu sınırına takılıyordu (Sporthink).
CREATE TABLE IF NOT EXISTS public.feed_cache_parts (
  vendor_id bigint NOT NULL,
  part integer NOT NULL,
  items jsonb NOT NULL,
  PRIMARY KEY (vendor_id, part)
);
ALTER TABLE public.feed_cache_parts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feed_cache_parts FROM anon, authenticated;
ALTER TABLE public.feed_cache ADD COLUMN IF NOT EXISTS parts integer;
