-- Mağaza kaynak tipi (XML / Shopify) ve büyük feed'ler için kaldığı yerden devam sırası.
-- Yalnızca kolon ekler; mevcut veriye dokunmaz. Tekrar çalıştırılabilir.

ALTER TABLE public.vendors
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'xml',
  ADD COLUMN IF NOT EXISTS store_url   text,
  ADD COLUMN IF NOT EXISTS sync_offset integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'vendors_source_type_check') THEN
    ALTER TABLE public.vendors
      ADD CONSTRAINT vendors_source_type_check CHECK (source_type IN ('xml', 'shopify'));
  END IF;
END $$;

-- Satıcılar kendi kaynak tipini/adresini değiştiremez; bunlar yalnızca admin (service role) tarafından yazılır.
-- (20261129 güvenlik migration'ındaki GRANT UPDATE (xml_feed_url, logo, color) aynen kalır.)
