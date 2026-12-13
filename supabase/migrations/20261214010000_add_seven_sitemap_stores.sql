-- Yeni mağazalar (14 Aralık 2026): herkese açık sitemap + schema.org, robots.txt'e uyulur.
-- Kumtel'in "toptan alım" ilanları (500 adet = 440.000 TL) alınmaz.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select * from (values
  ('Braun Shop', 'approved', 'sitemap', 'https://www.braunshop.com.tr/xml/sitemap/product.xml', null, 53, 2),
  ('Kumtel', 'approved', 'sitemap', 'https://www.kumtel.com/sitemap/products/0.xml', '^(?!.*toptan)', 21, 2),
  ('Arnica', 'approved', 'sitemap', 'https://www.arnica.com.tr/xml/sitemap/product.xml', null, 64, 1),
  ('Teknostore', 'approved', 'sitemap', 'https://www.teknostore.com/xml/sitemap/product.xml', null, 6, 3),
  ('Luxell', 'approved', 'sitemap', 'https://www.luxell.com.tr/sitemap/products/0.xml', '^(?!.*toptan)', 21, 1),
  ('Monster Notebook', 'approved', 'sitemap', 'https://www.monsternotebook.com.tr/sitemap-products.xml', null, 3, 1),
  ('Evofone', 'approved', 'sitemap', 'https://evofone.com/sitemap/products/0.xml', null, 18, 1)
) as v(name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
where not exists (select 1 from public.vendors x where lower(x.name) = lower(v.name));
