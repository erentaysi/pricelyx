-- Samsung Türkiye resmî mağazası (14 Aralık 2026): robots.txt izin veriyor, satıştaki ürünlerde schema.org fiyat var.
-- Telefon, tablet, TV, monitör, ses, saat, süpürge. Hafıza addan değil linkten okunur (lib/feeds/samsung-title.js).
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'Samsung', 'approved', 'sitemap', 'https://www.samsung.com/tr/b2c-sitemap.xml',
  '(im|vd|da)-sitemap || /tr/(smartphones|tablets|audio-sound|tvs|lifestyle-tvs|monitors|audio-devices|vacuum-cleaners|watches)/[^/]+/[^/]*[a-z]{2}-?[a-z0-9]*\d{2}[a-z0-9-]*(tur|tk|uf|tr|txk|en)/$',
  (select id from public.categories where slug = 'elektronik'), 1
where not exists (select 1 from public.vendors where lower(name) = 'samsung');
