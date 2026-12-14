-- SharkNinja Türkiye resmî mağazası (14 Aralık 2026): robots.txt izin veriyor, schema.org fiyat + barkod var.
-- Yalnız elektrikli cihazlar (128 link); 479 yedek parça/aksesuar alınmaz.
insert into public.vendors (name, status, source_type, store_url, sitemap_filter, default_category_id, max_rounds)
select 'SharkNinja', 'approved', 'sitemap', 'https://www.sharkninja.com.tr/sitemap.xml',
  'sitemap_products || ^(?!.*(kapagi|kapak|filtresi|fircasi|yedek|batarya|adaptor|toz-hazne|aparat|-basligi|tabani|conta|bicagi|surahi|sepet|tepsi|plakasi|cantasi|kilif|hortum|tertibat|unitesi|yuvasi|rulo|-ped|sarj-aleti|istasyonu|solusyon|kadran|dokme-agzi|pipet-|kase|kaplar|kabi|seti-|aksesuar|spatula|raf|huni|el-basligi|asma-kilit|kesme-tahtasi)).*([a-z]{2}\d{3,4}eu|/products/(dd102|wd550|wf100|instachill)|ninja-(luxe|creami|crispi|slushi|swirl|prestige|blender-|blendboss|woodfire|foodi|detect|frostvault|combi|sizzle-pro)|shark-(cryoglow|silkipro|glossi|glam|flexstyle|flexbreeze|neverchange|powerdetect|detect|stainforce|stainstriker|hydrovac|steam|turboblade|speedstyle))',
  (select id from public.categories where slug = 'elektronik'), 1
where not exists (select 1 from public.vendors where lower(name) = 'sharkninja');
