-- 9 kozmetik ve ev mağazası: herkese açık sitemap + ürün sayfası, robots.txt'e uyularak PiintiBot ile okunur (düz link, ortaklık yok).
-- Ölçüm (22 Aralık 2026): Google'da en çok görünen ürünlerimiz kozmetik, ev ve küçük ev aletleri. Narecza'da örneklenen 43 barkodun 11'i sitede var.
-- 'pending' eklenir: ücretli dönem bitmeden (29 Aralık) okuma başlamaz; açmak için status = 'approved'.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select v.name, 'pending', 'sitemap', v.url, v.filter, (select id from public.categories where slug = v.cat), v.rounds
from (values
  ('Narecza',       'https://www.narecza.com/xml/sitemap/sitemap.xml',         '/sitemap/product\.xml',  'saglik-bakim-kozmetik',     4),
  ('Dermoeczanem',  'https://www.dermoeczanem.com/sitemap.xml',    '/sitemap/product\.xml',  'saglik-bakim-kozmetik',     5),
  ('Dermoailem',    'https://www.dermoailem.com/sitemap.xml',      '/products-\d+\.xml$',    'saglik-bakim-kozmetik',     3),
  ('Atelier Rebul', 'https://www.atelierrebul.com.tr/sitemap.xml', 'sitemap-products-',      'saglik-bakim-kozmetik',     1),
  ('Porland',       'https://www.porland.com/sitemap.xml',         '/sitemap/products/',     'mutfak-gerecleri-zuccaciye', 4),
  ('Schafer',       'https://www.schafer.com.tr/sitemap.xml',      '/sitemap/products/',     'mutfak-gerecleri-zuccaciye', 1),
  ('Chakra',        'https://www.chakra.com.tr/sitemap.xml',       'sitemap-products-',      'ev-tekstili',               1),
  ('Yataş Bedding', 'https://www.yatasbedding.com.tr/sitemap.xml', '/tr/sitemap/Product\.xml', 'ev-tekstili',             2),
  ('Miniso',        'https://miniso.com.tr/products.xml',          null,                     'ev-yasam',                  1)
) as v(name, url, filter, cat, rounds)
where not exists (select 1 from public.vendors x where lower(x.name) = lower(v.name));

-- Casper: 52 bin okunmamış link aynı bilgisayarların parça seçenekleri; sıranın önünde durdukları için fiyatı olan
-- 12 bin ürün tazelenmiyordu. Okunmamışlar beklemeye (-1) alındı. Geri alma: priority = 0 where vendor_id = 41 and last_checked_at is null.
update public.sitemap_queue set priority = -1 where vendor_id = 41 and last_checked_at is null and priority >= 0;
update public.vendors set max_rounds = 2 where id = 41;
