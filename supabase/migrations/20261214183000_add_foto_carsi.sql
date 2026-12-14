-- Foto Çarşı (14 Aralık 2026): herkese açık sitemap + schema.org; robots.txt izin veriyor (search=yes).
-- Fotografium ile 238 ürünün linki aynı: fotoğraf kategorisinde karşılaştırma için eklendi. "canon-icin-…" (muadil aksesuar) alınmaz.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'Foto Çarşı', 'approved', 'sitemap', 'https://fotocarsi.com/sitemaps/products.xml',
  'product\.php\?slug=(canon|nikon|sony|fujifilm|panasonic|dji|insta360|gopro|sigma|tamron|rode|sandisk|lexar)-(?!icin-)',
  (select id from public.categories where slug = 'fotograf-kamera'), 1
where not exists (select 1 from public.vendors where lower(name) = 'foto çarşı');
