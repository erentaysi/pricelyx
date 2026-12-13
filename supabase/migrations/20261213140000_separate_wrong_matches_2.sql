-- Yeni kuralın bulduğu 9 yanlış eşleşme (docs/YANLIS-ESLESMELER-2026-12-13.md). Hiçbir satır silinmez. Yedek: archive.wrong_20261213b_*
create temp table _c(id uuid default gen_random_uuid(), offer_id uuid, title text, image_url text) on commit drop;
insert into _c(offer_id,title,image_url) values
('d55bb441-8c13-4d0e-a1ca-284d4f29c5f7','Thunderobot RS16 Intel Core i7-14700HX 32GB DDR5 1TB SSD RTX 5060 8GB 115W 16 inç 2K QHD+ 300Hz FreeDOS Gaming Laptop (RS16-I7147HX56C1Q300RBV1)',null),
('05166c0a-9f16-4f3d-a897-ac62fa9c7f19','Dell Alienware 16 Aurora Intel Core 7-240H 16GB DDR5 1TB SSD RTX 5060 8GB Laptop (AC16250-C71615U56N)',null),
('4ab52bf0-f363-4eb4-8b20-0d0ebf72233a','Lenovo IdeaPad Slim 3 Intel Core i7-13620H 16GB 1TB SSD 16" WUXGA IPS Windows 11 Pro 83K2001WTR + Çanta',null),
('654604a3-b68c-4671-b2b6-d6b38241153c','Casper Excalibur G870 Intel Core i7-13620H 2TB + 2TB SSD 6GB RTX 4050 FreeDOS Gaming Laptop G870.1362-ANA0X-C','https://www.casper.com.tr/uploads/2024/09/Excalibur-G870-Gaming-Laptop_op.webp'),
('b57cdafd-aec3-4823-a813-9c1cb350d2f3','Casper Excalibur G870 Intel Core i7-13620H 500GB SSD 6GB RTX 4050 Windows 11 Home Gaming Laptop G870.1362-AEA0A-C','https://www.casper.com.tr/uploads/2024/09/Excalibur-G870-Gaming-Laptop_op.webp'),
('af98a1cc-d8a3-4905-bff1-9f49396943a6','Casper Excalibur G870 Intel Core i7-13620H 2TB + 2TB SSD 6GB RTX 4050 FreeDOS Gaming Laptop G870.1362-GNA0X-C','https://www.casper.com.tr/uploads/2024/09/Excalibur-G870-Gaming-Laptop_op.webp');
create table archive.wrong_20261213b_map as
 select pr.id offer_id, pr.product_id old_id, pr.vendor_id, coalesce(c.id,x.new_id) new_id, (c.id is null) taken
 from public.product_prices pr left join _c c on c.offer_id=pr.id
 left join (values ('8767bccc-d179-4592-b99a-40a1613a26cb'::uuid,'6fa90f5c-7b83-4197-aa0b-d19358393b66'::uuid),
  ('01b89150-a855-416a-bd51-932353b9d4e7','06151e5e-bce3-4dbe-b793-8ae410a18972'),
  ('3c119c5c-3163-4a86-a7ab-f39ad91a31d9','0e2d4248-cffd-44de-b004-264c58bcd6e0')) x(offer_id,new_id) on x.offer_id=pr.id
 where c.id is not null or x.new_id is not null;
create table archive.wrong_20261213b_prices as select pr.* from public.product_prices pr join archive.wrong_20261213b_map w on pr.id=w.offer_id;
create table archive.wrong_20261213b_history as select h.* from public.price_history h join archive.wrong_20261213b_map w on h.vendor_id=w.vendor_id and h.product_id=w.old_id;
insert into public.products (id,title,brand_id,category_id,image_url,slug)
 select c.id,c.title,p.brand_id,p.category_id,coalesce(c.image_url,p.image_url),
  trim(both '-' from regexp_replace(regexp_replace(translate(lower(c.title),'çğıöşü','cgiosu'),'[^a-z0-9 -]','','g'),'[ -]+','-','g'))||'-'||c.id
 from _c c join public.product_prices pr on pr.id=c.offer_id join public.products p on p.id=pr.product_id;
insert into public.offer_blocklist (vendor_id,product_url,product_id,reason)
 select pr.vendor_id,pr.product_url,pr.product_id,'farklı ürün/donanım (13 Aralık 2026 denetimi, 2. tur)' from public.product_prices pr join archive.wrong_20261213b_map w on w.offer_id=pr.id on conflict do nothing;
update public.price_history h set product_id = case when h.recorded_at > coalesce((select max(x.recorded_at) from public.price_history x where x.product_id=w.new_id and x.vendor_id=w.vendor_id),'-infinity') then w.new_id end
 from archive.wrong_20261213b_map w where h.product_id=w.old_id and h.vendor_id=w.vendor_id;
update public.product_prices pr set product_url='',affiliate_url=null from archive.wrong_20261213b_map w where w.taken and pr.id=w.offer_id;
update public.product_prices pr set product_id=w.new_id from archive.wrong_20261213b_map w where not w.taken and pr.id=w.offer_id;
