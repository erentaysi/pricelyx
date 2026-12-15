-- Bosch Türkiye resmî mağazası (15 Aralık 2026): robots.txt ürün sayfalarına izin veriyor, schema.org fiyat + stok + barkod var.
-- Model kodu adda değil linkin sonunda: lib/feeds/bosch-title.js ada ekler, "Bosch Ev Aletleri" markasını "Bosch" yapar.
-- Önce 'pending' eklenir: bosch-title.js yayına çıkmadan okunursa ürünler kodsuz yeni kart açar. Yayından sonra 'approved' yapılır.
-- 1.184 ürün linkinden ~500'ü alınır: aksesuar/yedek parça, arşiv (satıştan kalkmış) ve kampanya kopyaları alınmaz.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'Bosch', 'pending', 'sitemap', 'https://www.bosch-home.com.tr/tr/sherpa-sitemap-1.xml',
  '/tr/product/(?!(arsiv|kampanyalar|prbosch)|.*/aksesuarlar/).*/[A-Z](?=[A-Z0-9]*[0-9])[A-Z0-9]{5,13}$',
  (select id from public.categories where slug = 'elektronik'), 2
where not exists (select 1 from public.vendors where lower(name) = 'bosch');
