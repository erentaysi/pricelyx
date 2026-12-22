-- Boyner, IKEA, Beymen: herkese açık sitemap + ürün sayfası (schema.org), robots.txt'e uyularak PiintiBot ile okunur (düz link).
-- Boyner ve Beymen'de yalnız en yeni sitemap dosyaları alınır (Boyner'in tamamı yüz binlerce link, eskilerin çoğu satışta değil).
-- Önce 'pending': adları ayırt edici yapan kod (lib/feeds/store-adapt.js) yayına çıkınca 'approved' yapılır.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select v.name, 'pending', 'sitemap', v.url, v.filter, (select id from public.categories where slug = v.cat), v.rounds
from (values
  ('Boyner', 'https://sitemap.boyner.com.tr/bynsitemap/product.xml', '/product(5[1-9]|[6-9]\d|\d{3})\.xml$', 'moda-saat-taki', 4),
  ('IKEA',   'https://www.ikea.com.tr/sitemap/urun.sitemap.xml',     '/urun/.+-\d{8}$',                      'ev-yasam',       3),
  ('Beymen', 'https://www.beymen.com/tr/sitemap.xml',                '/product_(2[6-9]|[3-9]\d|\d{3})\.xml$', 'moda-saat-taki', 3)
) as v(name, url, filter, cat, rounds)
where not exists (select 1 from public.vendors x where lower(x.name) = lower(v.name));

-- Kod ve ilk okuma turları doğrulandıktan sonra (22 Aralık 2026):
update public.vendors set status = 'approved' where name in ('Boyner', 'IKEA', 'Beymen') and status = 'pending';
