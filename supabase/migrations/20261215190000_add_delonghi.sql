-- De'Longhi Türkiye resmî mağazası (15 Aralık 2026): T-Soft altyapısı, robots.txt ürün sayfalarına izin veriyor,
-- schema.org fiyat + stok + barkod var. 77 ürün linki; aksesuar (dlsc: bardak, kireç çözücü, saklama kabı) ve
-- kahve çekirdeği (espcekkahve) alınmaz. Google'da fiyatsız görünen ECAM322.70.SB burada satılıyor.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'De''Longhi', 'approved', 'sitemap', 'https://shop.delonghi.com.tr/xml/sitemap/product.xml',
  '^(?!.*(dlsc|espcekkahve))',
  (select id from public.categories where slug = 'mutfak-aletleri'), 1
where not exists (select 1 from public.vendors where lower(name) in ('de''longhi', 'delonghi'));
