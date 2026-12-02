-- Ürün bilgisini (sitemap + schema.org JSON-LD) açıkça yayınlayan ve robots.txt'si ürün sayfalarına izin veren mağazalar.
-- 2026-12-02'de her biri gerçek ürün sayfalarıyla denendi. max_rounds: gece en fazla kaç tur (~120 ürün/tur).
-- default_category_id: başlıktan kategori çıkmazsa yeni ürünün kategorisi.
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS max_rounds int;

INSERT INTO public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds, sync_offset)
SELECT v.name, 'approved', 'sitemap', v.url, v.filter, (SELECT id FROM public.categories WHERE slug = v.cat), v.rounds, 0
FROM (VALUES
  ('Troy',         'https://www.troyestore.com/sitemap.xml',              'sitemap-product',     'elektronik',              2),
  ('Madame Coco',  'https://www.madamecoco.com/sitemap.xml',              'sitemap-products',    'ev-yasam',                3),
  ('Emsan',        'https://www.emsan.com.tr/sitemap.xml',                'category-product',    'mutfak-gerecleri-zuccaciye', 2),
  ('Fakir',        'https://www.fakir.com.tr/xml/sitemap/sitemap.xml',    '/product',            'elektronik',              2),
  ('Joker',        'https://www.joker.com.tr/sitemap.xml',                'sitemap_products',    'anne-bebek-oyuncak',      2),
  ('GameGaraj',    'https://www.gamegaraj.com/sitemap.xml',               '/products\.xml',      'bilgisayar-donanimi',     2),
  ('L''Occitane',  'https://www.loccitane.com.tr/sitemap.xml',            'sitemap_products',    'saglik-bakim-kozmetik',   1),
  ('English Home', 'https://www.englishhome.com/sitemap.xml',             '/sitemap/products/',  'ev-yasam',                3),
  ('Arzum',        'https://www.arzum.com.tr/sitemap.xml',                '/product',            'elektronik',              1),
  ('Karaca',       'https://www.karaca.com/sitemap.xml',                  'category-product',    'ev-yasam',                4),
  ('Rossmann',     'https://www.rossmann.com.tr/media/sitemap/sitemap.xml', NULL,                'saglik-bakim-kozmetik',   3),
  ('Flormar',      'https://www.flormar.com.tr/sitemap.xml',              'sitemap-products',    'kozmetik-makyaj',         2),
  ('Evidea',       'https://www.evidea.com/sitemap.xml',                  'sitemap-products',    'ev-yasam',                3),
  ('Tefal',        'https://www.tefal.com.tr/sitemap.xml',                'sitemap-products',    'mutfak-gerecleri-zuccaciye', 1),
  ('Eve Shop',     'https://www.eveshop.com.tr/sitemap.xml',              'sitemap_products',    'saglik-bakim-kozmetik',   3),
  ('Petlebi',      'https://www.petlebi.com/sitemap.xml',                 '/products\.xml',      'petshop',                 3),
  ('Casper',       'https://www.casper.com.tr/sitemaps/product/product.xml', NULL,               'elektronik',              3)
) AS v(name, url, filter, cat, rounds)
WHERE NOT EXISTS (SELECT 1 FROM public.vendors x WHERE lower(x.name) = lower(v.name));

-- Mevcutlar: MediaMarkt büyük katalog, Gratis orta
UPDATE public.vendors SET max_rounds = 8 WHERE name = 'MediaMarkt';
UPDATE public.vendors SET max_rounds = 4 WHERE name = 'Gratis';
