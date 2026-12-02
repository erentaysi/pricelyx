-- Sitemap + JSON-LD kaynaklı mağazalar (lib/feeds/jsonld.js): mağazanın Google için yayınladığı açık ürün bilgisi.
ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_source_type_check;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_source_type_check CHECK (source_type IN ('xml', 'shopify', 'sitemap'));
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS sitemap_filter text;

-- MediaMarkt (mevcut mağaza kaydı): yalnızca ürün detay sitemap'leri
UPDATE public.vendors SET source_type = 'sitemap', store_url = 'https://www.mediamarkt.com.tr/sitemaps/sitemap-index.xml',
  sitemap_filter = 'productdetailspages', sync_offset = 0
WHERE name = 'MediaMarkt';

-- Gratis (yeni): ürün sitemap'i doğrudan
INSERT INTO public.vendors (name, status, source_type, store_url, sync_offset)
SELECT 'Gratis', 'approved', 'sitemap', 'https://www.gratis.com/sitemap/Product-tr-TRY.xml', 0
WHERE NOT EXISTS (SELECT 1 FROM public.vendors WHERE name = 'Gratis');

-- Sitemap sırası: link listesi haftada bir indirilir, her gece sıradan okunur (her turda 140 bin link indirilmez).
-- priority: 2 = sitedeki bir ürüne bağlandı (karşılaştırma), 1 = linkte sitedeki bir ürünün model kodu var, 0 = diğer, -1 = ürün sayfası değil.
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS sitemap_refreshed_at timestamptz;
CREATE TABLE IF NOT EXISTS public.sitemap_queue (
  vendor_id       int NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  url             text NOT NULL,
  priority        smallint NOT NULL DEFAULT 0,
  last_checked_at timestamptz,
  PRIMARY KEY (vendor_id, url)
);
CREATE INDEX IF NOT EXISTS sitemap_queue_next_idx ON public.sitemap_queue (vendor_id, priority DESC, last_checked_at NULLS FIRST);
ALTER TABLE public.sitemap_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sitemap_queue FROM anon, authenticated;

-- Mağazanın genel kategorisi: başlıktan kategori çıkmazsa yeni ürüne verilir (Gratis → Sağlık, Bakım & Kozmetik)
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS default_category_id int REFERENCES public.categories(id);
UPDATE public.vendors SET default_category_id = (SELECT id FROM public.categories WHERE slug = 'saglik-bakim-kozmetik') WHERE name = 'Gratis';
UPDATE public.products p SET category_id = (SELECT id FROM public.categories WHERE slug = 'saglik-bakim-kozmetik')
WHERE p.category_id IS NULL AND EXISTS (SELECT 1 FROM public.product_prices pp WHERE pp.product_id = p.id AND pp.vendor_id = (SELECT id FROM public.vendors WHERE name = 'Gratis'));
