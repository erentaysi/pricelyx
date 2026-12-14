-- Fotografium (14 Aralık 2026): herkese açık sitemap + schema.org, robots.txt izin veriyor.
-- 18.227 ürünün katalogla ortaklığı yok denecek kadar az (337 ortak model kodu, denenen 60 üründe 0 eşleşme);
-- bu yüzden yalnız çok aranan markalar alınır. Genişletmek için sitemap_filter'a marka eklemek yeter.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'Fotografium', 'approved', 'sitemap', 'https://fotografium.com/xml/sitemap/product.xml',
  '^https?://(www\.)?fotografium\.com/(canon|nikon|sony|fujifilm|panasonic|dji|insta360|gopro|sigma|tamron|rode|sandisk|lexar)-',
  (select id from public.categories where slug = 'fotograf-kamera'), 1
where not exists (select 1 from public.vendors where lower(name) = 'fotografium');
