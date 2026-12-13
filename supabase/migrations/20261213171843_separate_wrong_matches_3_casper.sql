-- Casper'ın genel adı yüzünden başka mağazanın farklı model kodlu kartına bağlanmış 13 teklif. Hiçbir satır silinmez. Yedek: archive.wrong_20261213c_*
create temp table _c(id uuid default gen_random_uuid(), offer_id uuid, title text) on commit drop;
insert into _c(offer_id,title) values
('5adda47f-5460-4491-8b46-323cc03e5bbf','Casper Excalibur G870 Intel Core i7-13620H 24GB RAM 2TB + 2TB SSD 8GB RTX 5050 FreeDOS Gaming Laptop G870.1362-CN50X-C'),
('2274f1ec-4b9c-4e8c-9161-30a26cd59f3c','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 1TB SSD 8GB RTX 5060 FreeDOS Gaming Laptop G915.1362-CQ60X-C'),
('b1f5fe8d-cc8b-4475-876e-d31ca6f76181','Casper Excalibur G870 Intel Core 7 240H 24GB RAM 500GB SSD 8GB RTX 5060 Windows 11 Home Gaming Laptop G870.240H-CE60A-C'),
('9ed95988-4652-43f9-8c23-9789cc2cd916','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 2TB SSD 8GB RTX 5070 FreeDOS Gaming Laptop G915.1362-CX70X-C'),
('2926e45e-23fb-4794-a0cf-9a4a43162936','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 500GB SSD 8GB RTX 5060 FreeDOS Gaming Laptop G915.1362-CE60X-C'),
('01d4d13e-3e18-4858-84f5-4f0e8f398ac5','Casper Excalibur G870 Intel Core 7 240H 24GB RAM 1TB SSD 8GB RTX 5060 Windows 11 Pro Gaming Laptop G870.240H-CQ60R-C'),
('7e766e91-fe6c-4911-b51a-f13dc6693aab','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 1TB SSD 8GB RTX 5070 FreeDOS Gaming Laptop G915.1362-CQ70X-C'),
('37965596-927c-475e-9d05-1cc2899fc16f','Casper Excalibur G870 Intel Core i7-13620H 24GB RAM 1TB SSD 8GB RTX 5070 Windows 11 Pro Gaming Laptop G870.1362-CQ70R-C'),
('1039f503-8da5-4937-b03b-17f0d769fe8a','Casper Excalibur G870 Intel Core i7-13620H 24GB RAM 1TB SSD 8GB RTX 5050 Windows 11 Pro Gaming Laptop G870.1362-CQ50R-C'),
('aeec725c-c620-4ab8-adf3-9eb8cc54880e','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 500GB SSD 8GB RTX 5070 FreeDOS Gaming Laptop G915.1362-CE70X-C'),
('5f8872a6-790f-4efe-8e62-363cc75d7df5','Casper Excalibur G870 Intel Core 7 240H 24GB RAM 2TB SSD 8GB RTX 5060 Windows 11 Home Gaming Laptop G870.240H-CX60A-C'),
('80a95ab5-9506-403e-96f6-0a7530123266','Casper Excalibur G915 Intel Core i7-13620H 24GB RAM 2TB SSD 8GB RTX 5060 FreeDOS Gaming Laptop G915.1362-CX60X-C');
create table archive.wrong_20261213c_map as
 select pr.id offer_id, pr.product_id old_id, pr.vendor_id, coalesce(c.id,'4c259a26-1f2d-4a9d-b6af-202217003051'::uuid) new_id, p.specs old_specs
 from public.product_prices pr join public.products p on p.id=pr.product_id left join _c c on c.offer_id=pr.id
 where c.id is not null or pr.id='129dbac9-4a64-4228-8ff3-180f779792ef';
create table archive.wrong_20261213c_prices as select pr.* from public.product_prices pr join archive.wrong_20261213c_map w on pr.id=w.offer_id;
create table archive.wrong_20261213c_history as select h.* from public.price_history h join archive.wrong_20261213c_map w on h.vendor_id=w.vendor_id and h.product_id=w.old_id;
insert into public.products (id,title,brand_id,category_id,image_url,specs,slug)
 select c.id,c.title,p.brand_id,p.category_id,
  case when c.title like '%G870%' then 'https://file.casper.com.tr/media/1.webp' else 'https://file.casper.com.tr/media/01g915.webp' end,
  jsonb_build_object('Model kodu',substring(c.title from '\S+$')),
  trim(both '-' from regexp_replace(regexp_replace(translate(lower(c.title),'çğıöşü','cgiosu'),'[^a-z0-9 -]','','g'),'[ -]+','-','g'))||'-'||c.id
 from _c c join public.product_prices pr on pr.id=c.offer_id join public.products p on p.id=pr.product_id;
insert into public.offer_blocklist (vendor_id,product_url,product_id,reason)
 select pr.vendor_id,pr.product_url,pr.product_id,'farklı ürün/donanım (13 Aralık 2026 denetimi, 3. tur: Casper model kodu)' from public.product_prices pr join archive.wrong_20261213c_map w on w.offer_id=pr.id on conflict do nothing;
update public.price_history h set product_id=w.new_id from archive.wrong_20261213c_map w where h.product_id=w.old_id and h.vendor_id=w.vendor_id;
update public.product_prices pr set product_id=w.new_id from archive.wrong_20261213c_map w where pr.id=w.offer_id;
-- Eski karttaki model kodu da Casper'dan gelmişti: kartın kendi koduyla düzeltilir
update public.products p set specs=jsonb_set(p.specs,'{Model kodu}',to_jsonb(substring(p.title from '[GS]\d{3}\.\w+-\w+-\w')))
 from archive.wrong_20261213c_map w where p.id=w.old_id and p.specs ? 'Model kodu' and p.title ~ '[GS]\d{3}\.\w+-\w+-\w';
