-- Google'dan tık alan ürün sayfalarına Amazon linki (fiyatsız, 0 TL; etiket piinti21-21 sayfada eklenir, lib/affiliate.ts).
-- 15 Aralık 2026: her ASIN'in Amazon sayfası açılıp ad, model kodu ve stok elle kontrol edildi. Yalnız birebir aynı model.
-- Ayrıca Lenovo Yoga 7 83JR00AETR'nin iki ana kartı birleşir (yedek: archive.join_lenovo_83jr_20261215).
begin;
create temp table a(pid uuid, asin text) on commit drop;
insert into a values
  ('580f301d-bd4e-479a-a43f-fb89b2b9f41a'::uuid, 'B0H22QRDHF'), -- Fantom Pluto P 6100 Plus Cyclone Moplu Siyah
  ('861e9c1f-6cc7-4967-a400-ae5882b768b5'::uuid, 'B0G7M2V2FG'), -- Fantom Pluto P 6000 Cyclone Siyah
  ('52cc636e-b7f6-4118-a784-81d7f4f02c18'::uuid, 'B0HVPLWJFR'), -- Sinbo SCC-7607
  ('eee1665e-9567-413e-87af-41eae619c460'::uuid, 'B0FT8RFJ4V'), -- Karcher WD 1 Classic 1.628-411.0
  ('a6fe81d9-f015-4c89-9496-4841abc08ea3'::uuid, 'B0H6X9TF1Y'), -- Kraftmax LUX KH-V900
  ('6dcd782a-8fb3-4cc7-b165-42b12f357b62'::uuid, 'B0GY1FHLCX'), -- Lenovo Yoga 7 2-in-1 83JR00AETR
  ('662bf932-e42d-4cb5-bf88-8a9fd4ba0a78'::uuid, 'B0F53XLV8R'), -- Dreame X40 Ultra Beyaz
  ('00d10e43-ffb9-4eeb-8ae9-5fd40ac77799'::uuid, 'B0DCGD7Y8K'), -- Philips XW9463/11
  ('80aee7df-fa72-4a7a-8744-3e179c20b0a6'::uuid, 'B0DWXM21GT'); -- Philips XV5113/01

create table if not exists archive.join_lenovo_83jr_20261215 as
  select id, canonical_id from public.products
  where id = '01b63827-11f1-4275-9bc7-4d19e99b349d' or canonical_id = '01b63827-11f1-4275-9bc7-4d19e99b349d';
update public.products set canonical_id = '6dcd782a-8fb3-4cc7-b165-42b12f357b62'
  where id = '01b63827-11f1-4275-9bc7-4d19e99b349d' or canonical_id = '01b63827-11f1-4275-9bc7-4d19e99b349d';

update public.products p set asin = a.asin from a where p.id = a.pid and p.asin is null;
insert into public.product_prices (product_id, vendor_id, price, product_url, in_stock, updated_at, last_updated_at)
  select a.pid, 1, 0, 'https://www.amazon.com.tr/dp/' || a.asin, true, now(), now() from a
  where not exists (select 1 from public.product_prices pp where pp.product_id = a.pid and pp.vendor_id = 1);
commit;
