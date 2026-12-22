-- 11 spor/ayakkabı mağazası: herkese açık sitemap + ürün sayfası, robots.txt'e uyularak PiintiBot ile okunur (düz link, ortaklık yok).
-- Eşleştirme üreticinin stil koduyla yapılır (lib/feeds/sport-stores.js). Gözde Spor'da yalnız son liste dosyaları alınır, eskiler satışta değil.
-- Önce 'pending': okuma kodu yayına çıkınca 'approved' yapılır.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select v.name, 'pending', 'sitemap', v.url, v.filter, (select id from public.categories where slug = 'spor-giyim-ekipman'), v.rounds
from (values
  ('Korayspor',   'https://www.korayspor.com/products.xml',                       null,                              5),
  ('SuperStep',   'https://www.superstep.com.tr/sitemap.xml',                     '/sitemap/products-',              4),
  ('Intersport',  'https://www.intersport.com.tr/sitemap.xml',                    'sitemap-products-',               4),
  ('InStreet',    'https://www.instreet.com.tr/products.xml',                     '/products_\d+\.xml$',             2),
  ('Barçın',      'https://www.barcin.com/sitemap.xml',                           '/sitemap/products-',              1),
  ('Nike',        'https://www.nike.com/sitemap-v2-pdp-tr-tr.xml',                null,                              1),
  ('Skechers',    'https://www.skechers.com.tr/sitemap/product_sitemap_1.xml',    null,                              1),
  ('Salomon',     'https://www.salomon.com.tr/sitemap.xml',                       '/sitemap/products/',              1),
  ('Lumberjack',  'https://www.lumberjack.com.tr/products.xml',                   '/products_\d+\.xml$',             1),
  ('Reebok',      'https://www.reebok.com.tr/products.xml',                       '/products_\d+\.xml$',             1),
  ('Gözde Spor',  'https://www.gozdespor.com/Sitemap.xml',                        '/products/([3-9]|\d\d)\.xml$',    1)
) as v(name, url, filter, rounds)
where not exists (select 1 from public.vendors x where lower(x.name) = lower(v.name));
