-- Yeni mağazalar: herkese açık sitemap + ürün sayfası (schema.org), robots.txt'e uyularak PiintiBot ile okunur.
-- Filtre: "dosya filtresi || sayfa filtresi". Turkcell'de oyun pini/üyelik gibi dijital ürünler alınmaz;
-- Gürgençler 10 sn bekleme istediği için yalnız Apple cihazları okunur (aksesuar ve outlet hariç).
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select * from (values
  ('Homend', 'approved', 'sitemap', 'https://www.homend.com.tr/sitemap.xml', 'category-product', 21, 2),
  ('Turkcell', 'approved', 'sitemap', 'https://www.turkcell.com.tr/sitemap-pasaj-devices.xml', '/pasaj/(?!hobi-oyun/(dijital-urunler|oyuncu-aksesuarlari/oyuncu-koltuklari))[^/]+/[^/]+/.+', 6, 3),
  ('Gürgençler', 'approved', 'sitemap', 'https://www.gurgencler.com.tr/media/sitemap_gurgencler_tr_tr.xml', '. || /(?!.*(?:kilif|koruyucu|kordon|kayis|loop|kablo|canta|stand|cuzdan|folio|kapak|film|uyumlu|icin|adaptor|case|cover|outlet|teshir|yenilenmis|panzer|care-))[^ ]*(?:iphone-(?:1[5-9]|air|duo)|macbook-(?:air|pro)|imac|mac-mini|mac-studio|ipad|airpods|apple-watch|homepod|airtag|apple-pencil)[^ ]*-[a-z0-9-]{8,}', 6, 6),
  ('itopya', 'approved', 'sitemap', 'https://www.itopya.com/sitemap.xml', 'itopya_products_', 19, 4)
) as v(name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
where not exists (select 1 from public.vendors x where lower(x.name) = lower(v.name));
