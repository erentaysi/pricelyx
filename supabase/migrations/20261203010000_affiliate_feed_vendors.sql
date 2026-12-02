-- ReklamAction ortaklık feed'leri (Google Shopping XML). Büyük ve yavaş oldukları için:
--   * günde bir kez akışla indirilir, beden/renk varyantları tek ürüne indirilir ve feed_cache'e yazılır,
--   * gece aynı mağaza max_rounds tura kadar önbellekten kaldığı yerden devam eder (sync-xml şeritleri).
-- Feed linkleri kişisel anahtar içerir: herkese açık vendors tablosunda değil, vendor_private'ta (yalnız sunucu okur).
-- Linkler bu dosyada değil, veritabanına ayrıca yazıldı.

CREATE TABLE IF NOT EXISTS public.vendor_private (
  vendor_id int PRIMARY KEY REFERENCES public.vendors(id) ON DELETE CASCADE,
  feed_url  text
);
ALTER TABLE public.vendor_private ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.vendor_private FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.feed_cache (
  vendor_id  int PRIMARY KEY REFERENCES public.vendors(id) ON DELETE CASCADE,
  fetched_at timestamptz NOT NULL,
  rows       int,
  items      jsonb NOT NULL
);
ALTER TABLE public.feed_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feed_cache FROM anon, authenticated;

INSERT INTO public.vendors (name, status, source_type, store_url, default_category_id, max_rounds, sync_offset)
SELECT v.name, 'approved', 'xml', v.url, (SELECT id FROM public.categories WHERE slug = v.cat), v.rounds, 0
FROM (VALUES
  ('Sporthink',         'https://www.sporthink.com.tr',     'spor-giyim-ekipman', 8),
  ('Sportive',          'https://www.sportive.com.tr',      'spor-giyim-ekipman', 5),
  ('Ayakkabı Dünyası',  'https://www.ayakkabidunyasi.com.tr','ayakkabi-canta',    6),
  ('Columbia',          'https://www.columbia.com.tr',      'spor-outdoor',       1),
  ('Supplementler',     'https://www.supplementler.com',    'saglik-urunleri',    2),
  ('Vitaminler',        'https://www.vitaminler.com',       'saglik-urunleri',    3)
) AS v(name, url, cat, rounds)
WHERE NOT EXISTS (SELECT 1 FROM public.vendors x WHERE lower(x.name) = lower(v.name));

-- Madame Coco: sitemap okuması yerine ortaklık feed'i (tüm katalog tek seferde, linkler komisyonlu)
UPDATE public.vendors SET source_type = 'xml', store_url = 'https://www.madamecoco.com', sitemap_filter = NULL,
  max_rounds = 2, sync_offset = 0
WHERE name = 'Madame Coco';
