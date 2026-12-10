-- "Yanlış fiyat bildir" (yol haritası 6.2, 11 Aralık 2026). Ziyaretçi bildirir, admin panelinde görülür.
-- Kişisel veri tutulmaz (IP, e-posta yok). Yazma yalnız /api/price-report üzerinden (service role); anon erişimi yok.
CREATE TABLE IF NOT EXISTS public.price_reports (
  id bigserial PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  vendor_id integer REFERENCES public.vendors(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (reason IN ('price', 'wrong_product', 'out_of_stock', 'broken_link', 'other')),
  shown_price numeric,
  note text CHECK (char_length(note) <= 300),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS price_reports_open_idx ON public.price_reports (created_at DESC) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS price_reports_product_idx ON public.price_reports (product_id, created_at DESC);
ALTER TABLE public.price_reports ENABLE ROW LEVEL SECURITY;
