-- 28 yanlış eşleşen ürünün mağaza fiyatlarını ayırır (13 Aralık 2026, docs/YANLIS-ESLESMELER-2026-12-13.md).
-- Hiçbir satır silinmez: fiyat doğru karta (varsa mevcut, yoksa yeni) taşınır. Doğru kartta aynı mağaza zaten varsa o satır
-- güncellenir, yanlış karttaki satırın linki boşaltılır. Yedek: archive.wrong_20261213_*; geri alma dosyanın sonunda.
create temp table _c(id uuid, title text, brand_id int, category_id int, image_url text, barcode text, slug text) on commit drop;
insert into _c values
('8f1bfa1d-b2fc-487a-b0e0-b511b54c69e6','Lenovo Legion 5 15IAX10 Intel Core Ultra 7 255HX 96GB DDR5 1TB SSD RTX5070 8GB 115W 15.1" WQXGA OLED Windows 11 Pro Gaming Laptop 83F0008BTRP43',9,3,'https://productimages.hepsiburada.net/s/777/800/110001804354800.jpg',null,'lenovo-legion-5-15iax10-intel-core-ultra-7-255hx-96gb-ddr5-1tb-ssd-rtx5070-8gb-115w-151-wqxga-oled-windows-11-pro-gaming-laptop-83f0008btrp43-8f1bfa1d-b2fc-487a-b0e0-b511b54c69e6'),
('e932d9e4-775a-405f-88f9-46c7c2764e65','Asus ExpertBook P1 2. Nesil Core 7 240H 16GB 512GB SSD 15.6" Windows 11',8,3,null,null,'asus-expertbook-p1-2-nesil-core-7-240h-16gb-512gb-ssd-156-windows-11-e932d9e4-775a-405f-88f9-46c7c2764e65'),
('603c4da6-14bc-4547-9eaa-70f340757524','Casper Excalibur G920 Intel Core Ultra 9 290X 1TB SSD 12GB RTX 5070 Ti FreeDOS Gaming Laptop G920.290X-CQP0X-E',639,3,'https://file.casper.com.tr/media/g9200-liste_op-1.webp',null,'casper-excalibur-g920-intel-core-ultra-9-290x-1tb-ssd-12gb-rtx-5070-ti-freedos-gaming-laptop-g920290x-cqp0x-e-603c4da6-14bc-4547-9eaa-70f340757524'),
('1685ce4f-0230-4304-b143-188d6bd18fe1','Casper Excalibur G920 Intel Core Ultra 9 290X 16GB DDR5 500GB SSD 12GB RTX 5070 Ti Windows 11 Pro Gaming Laptop G920.290X-BEP0H-E',639,3,'https://file.casper.com.tr/media/g9200-liste_op-1.webp',null,'casper-excalibur-g920-intel-core-ultra-9-290x-16gb-ddr5-500gb-ssd-12gb-rtx-5070-ti-windows-11-pro-gaming-laptop-g920290x-bep0h-e-1685ce4f-0230-4304-b143-188d6bd18fe1'),
('cd53f6e5-9eb6-46ef-8a70-b4e866ba8cd6','Casper Excalibur G920 Intel Core Ultra 9 290X 32GB DDR5 500GB SSD 12GB RTX 5070 Ti Windows 11 Home Gaming Laptop G920.290X-DEP0A-E',639,3,'https://file.casper.com.tr/media/g9200-liste_op-1.webp',null,'casper-excalibur-g920-intel-core-ultra-9-290x-32gb-ddr5-500gb-ssd-12gb-rtx-5070-ti-windows-11-home-gaming-laptop-g920290x-dep0a-e-cd53f6e5-9eb6-46ef-8a70-b4e866ba8cd6'),
('17844a40-82db-4127-8f41-ab73b98d5665','Casper Excalibur G920 Intel Core i9-14900HX 16GB DDR5 1TB SSD Windows 11 Pro Gaming Laptop G920.1490-BQ90H-E',639,3,'https://file.casper.com.tr/media/g9200-liste_op-1.webp',null,'casper-excalibur-g920-intel-core-i9-14900hx-16gb-ddr5-1tb-ssd-windows-11-pro-gaming-laptop-g9201490-bq90h-e-17844a40-82db-4127-8f41-ab73b98d5665'),
('cfb5fbe6-b39e-465d-8113-2d1f589752e3','Casper Excalibur G920 Intel Core i9-14900HX 500GB SSD 24GB RTX 5090 Windows 11 Home Gaming Laptop G920.1490-CE90A-E',639,3,'https://file.casper.com.tr/media/g9200-liste_op-1.webp',null,'casper-excalibur-g920-intel-core-i9-14900hx-500gb-ssd-24gb-rtx-5090-windows-11-home-gaming-laptop-g9201490-ce90a-e-cfb5fbe6-b39e-465d-8113-2d1f589752e3'),
('ada4818a-8288-4078-a369-d1627836860a','Casper Excalibur G915 Intel Core i7-13620H 500GB SSD 8GB RTX 5070 FreeDOS Gaming Laptop G915.1362-GE70X-C',639,3,'https://file.casper.com.tr/media/g915-liste-gorseli-guncel_op.webp',null,'casper-excalibur-g915-intel-core-i7-13620h-500gb-ssd-8gb-rtx-5070-freedos-gaming-laptop-g9151362-ge70x-c-ada4818a-8288-4078-a369-d1627836860a'),
('83e413a9-f11e-4bd1-8345-25cc97fbc6b7','Casper Excalibur G870 Intel Core i7-13620H 64GB DDR5 2TB SSD 6GB RTX 4050 FreeDOS Gaming Laptop G870.1362-EXA0X-C',639,3,'https://www.casper.com.tr/uploads/2024/09/Excalibur-G870-Gaming-Laptop_op.webp',null,'casper-excalibur-g870-intel-core-i7-13620h-64gb-ddr5-2tb-ssd-6gb-rtx-4050-freedos-gaming-laptop-g8701362-exa0x-c-83e413a9-f11e-4bd1-8345-25cc97fbc6b7'),
('98eb07eb-7b60-41a0-86e4-3a1be6e59020','Asus TUF Gaming F16 FX607VU-RL144-GAMING Intel Core 5 210H 16GB DDR5 1TB SSD RTX 4050 6GB 140W 144Hz 16" WUXGA Windows 11 Pro',8,3,'https://productimages.hepsiburada.net/s/777/800/110001660181341.jpg',null,'asus-tuf-gaming-f16-fx607vu-rl144-gaming-intel-core-5-210h-16gb-ddr5-1tb-ssd-rtx-4050-6gb-140w-144hz-16-wuxga-windows-11-pro-98eb07eb-7b60-41a0-86e4-3a1be6e59020'),
('202c82c8-6024-4251-a89c-fa40b1bed334','Lenovo ThinkBook 16 G6 IRL GTI321 Intel Core i5-13420H 32GB 1TB SSD 16" WUXGA FreeDOS 21KH00SXTR',9,3,'https://cdn.dsmcdn.com/mnresize/400/-/ty1692/product/media/images/prod/PIM/20250616/15/d2486d80-5e4b-46bd-87ff-b6199090adee/1_org_zoom.jpg',null,'lenovo-thinkbook-16-g6-irl-gti321-intel-core-i5-13420h-32gb-1tb-ssd-16-wuxga-freedos-21kh00sxtr-202c82c8-6024-4251-a89c-fa40b1bed334'),
('8eee1660-db5f-40cb-beae-a8602217a0f2','Dell Pro 15 Intel Core3-100U 8GB RAM 512GB M.2 SSD 15.6" FHD Ubuntu PV15250',656,3,'https://productimages.hepsiburada.net/s/777/800/110001363766874.jpg',null,'dell-pro-15-intel-core3-100u-8gb-ram-512gb-m2-ssd-156-fhd-ubuntu-pv15250-8eee1660-db5f-40cb-beae-a8602217a0f2'),
('08bdb225-0dc6-4c66-86c5-809289eed84a','Monster Tulpar T7 V26.4.4 Intel Core Ultra 9 185H 16 GB RAM 1 TB SSD 8 GB RTX 5060 FreeDOS 17,3" FHD 144 Hz Oyun Bilgisayarı',676,3,'https://productimages.hepsiburada.net/s/777/800/110001746382296.jpg',null,'monster-tulpar-t7-v2644-intel-core-ultra-9-185h-16-gb-ram-1-tb-ssd-8-gb-rtx-5060-freedos-173-fhd-144-hz-oyun-bilgisayari-08bdb225-0dc6-4c66-86c5-809289eed84a'),
('e06a45d4-628a-409e-aaa4-8df9950a7edd','Monster Abra A7 V15.5.7 Intel Core i5 13500H 8 GB RAM 500 GB SSD 4 GB RTX 3050 Windows 17,3" 144 Hz',676,3,'https://productimages.hepsiburada.net/s/777/800/110001455741566.jpg',null,'monster-abra-a7-v1557-intel-core-i5-13500h-8-gb-ram-500-gb-ssd-4-gb-rtx-3050-windows-173-144-hz-e06a45d4-628a-409e-aaa4-8df9950a7edd'),
('dac263de-1156-4af4-92be-a9f0c2e72678','Lenovo IdeaPad Slim 3 Intel Core i7-13620H 16GB 512GB SSD FreeDOS 15.6" Notebook 83EM005UTR',9,3,'https://productimages.hepsiburada.net/s/777/800/110000675221420.jpg',null,'lenovo-ideapad-slim-3-intel-core-i7-13620h-16gb-512gb-ssd-freedos-156-notebook-83em005utr-dac263de-1156-4af4-92be-a9f0c2e72678'),
('29877ddd-aa0f-48a8-8ff8-8efdbb7b2ead','Lenovo LOQ 15IPH11 83SL001PTR-01 Intel Core Ultra 7-356H 32GB 2TB SSD RTX5060 8GB 115W 15.3" IPS 165Hz FreeDOS',9,3,'https://cdn.dsmcdn.com/mnresize/400/-/ty1907/prod/QC_PREP/20260625/14/60c82872-cbb8-36d8-89b3-80dfe92d494d/1_org_zoom.jpg',null,'lenovo-loq-15iph11-83sl001ptr-01-intel-core-ultra-7-356h-32gb-2tb-ssd-rtx5060-8gb-115w-153-ips-165hz-freedos-29877ddd-aa0f-48a8-8ff8-8efdbb7b2ead'),
('18910740-fbc1-480f-9e43-79ebc0dd4771','Grundig VCW 7230 Islak Kuru Dik Şarjlı Süpürge',328,64,null,null,'grundig-vcw-7230-islak-kuru-dik-sarjli-supurge-18910740-fbc1-480f-9e43-79ebc0dd4771'),
('97df76f6-64e1-4bea-87fd-26197455441d','Rabanne Invictus EDT 100 ml Erkek Parfüm 3''lü Set',1967,51,'https://cdn.rossmann.com.tr/media/catalog/product/3/a/3a20bf64c29966d9fac71a704d66f41760b8054853464c98ce93204e05a40381.jpeg','3349668672448','rabanne-invictus-edt-100-ml-erkek-parfum-3lu-set-97df76f6-64e1-4bea-87fd-26197455441d'),
('c28ccb33-7420-46e6-a8cb-5cc00fb39d1f','Paco Rabanne 1 Million Elixir EDP Erkek Parfüm 100 ml',1967,51,'https://api.gratis.retter.io/1oakekr4e/CALL/Image/getImage/10213657-WdgXFaQXEK-01_1024x1024.jpg','3349668600304','paco-rabanne-1-million-elixir-edp-erkek-parfum-100-ml-c28ccb33-7420-46e6-a8cb-5cc00fb39d1f');
create table archive.wrong_20261213_map (offer_id uuid primary key, old_id uuid not null, vendor_id int not null, new_id uuid not null, taken boolean not null);
insert into archive.wrong_20261213_map values
('8544d099-1121-4943-ae60-77ad7f17770a','184eb458-55fe-43bf-9f25-6bfbd2629353',2,'8f1bfa1d-b2fc-487a-b0e0-b511b54c69e6',false),
('04800b6a-04c0-499d-a8f1-29656d4b6240','06c55685-a40b-487d-997b-ba00f0d1aa7b',2,'9a55b09f-70c3-4378-be92-79f297f749b3',false),
('af3d2c31-7e85-41b3-8635-5179172b5cc9','1c1e4a47-3b7f-45ee-a9ba-fe109aa1e00d',2,'e932d9e4-775a-405f-88f9-46c7c2764e65',false),
('711c4a2a-1ca2-421a-a272-63252331d545','c98d14df-52b2-4586-8700-d0b3dfbb3b09',41,'603c4da6-14bc-4547-9eaa-70f340757524',false),
('c295b7fa-ae24-4a60-b9ee-110b2c2079b7','de310fb5-0b01-46a2-915b-13c420d6167e',41,'1685ce4f-0230-4304-b143-188d6bd18fe1',false),
('993c8363-8180-41b3-a981-ddf230b924f8','5b05aeaa-4d4d-4d6f-8c2b-9f060005464d',41,'cd53f6e5-9eb6-46ef-8a70-b4e866ba8cd6',false),
('e8118d53-b368-43cc-b0f4-db959360b85c','b4d57b43-10cf-4d36-94bd-578b91cc5efe',41,'17844a40-82db-4127-8f41-ab73b98d5665',false),
('6fdd84ce-0812-4add-a747-120f2f94d2dc','1d70880f-9891-4413-a8c9-17033fc07277',41,'cfb5fbe6-b39e-465d-8113-2d1f589752e3',false),
('9fe83a82-5706-48ad-8091-984a709fce20','129f0c0f-5203-4fbb-9360-532bb69cda4a',41,'ada4818a-8288-4078-a369-d1627836860a',false),
('86ed3b89-572c-4008-966e-555bba1601e9','1d97284d-5fe4-4a5f-b4c1-7f32f748c3a0',41,'83e413a9-f11e-4bd1-8345-25cc97fbc6b7',false),
('2181923f-33e7-4716-ba4a-edd561c416cb','066bedf4-09c1-42ed-acde-a91f81fc728f',2,'36cf1098-d3cd-4391-a946-ba0a5ef63505',true),
('fff56014-b548-4b3c-83f9-b3be34b33433','2749ba41-83bd-4728-8612-9c11caa13529',3,'98eb07eb-7b60-41a0-86e4-3a1be6e59020',false),
('49ae9bd8-2423-433a-bb0e-25b9e841b332','732d53b9-3451-4acc-8dc5-ed16440b92fa',2,'202c82c8-6024-4251-a89c-fa40b1bed334',false),
('f9d1ee60-e238-48b7-a933-a06788ce3a6f','06e76db3-a879-42ca-ab47-a724af232d14',2,'8eee1660-db5f-40cb-beae-a8602217a0f2',false),
('e40d5671-2817-4798-a97a-a063f5031d5c','06e76db3-a879-42ca-ab47-a724af232d14',3,'8eee1660-db5f-40cb-beae-a8602217a0f2',false),
('dc5255ab-1237-4845-b3d5-6bdad76bef54','594c3f1e-c925-483c-8020-cfbd47188daa',3,'08bdb225-0dc6-4c66-86c5-809289eed84a',false),
('9118897e-e9be-4c96-ab62-3f597b804dc1','089b37de-9e5e-4cd5-af32-b7908aedc89b',2,'cdfb3947-e09d-4f22-b6de-c1019b8352a3',true),
('8c60ccfc-68a9-4720-917a-087a1d627bbb','7c181ebc-0b4f-4666-a883-35bc222a430a',2,'adc1380d-5ae3-4d2e-b9fb-8075d8c2fd79',true),
('76926c46-ae32-489b-9414-b55dd905573a','02665996-12ae-4b28-944d-680ba260c27a',2,'e06a45d4-628a-409e-aaa4-8df9950a7edd',false),
('3c039e68-5fed-4324-bac3-ceedfd9d4e64','5b79ced3-e65a-4cc0-a882-38f259d03d44',2,'dac263de-1156-4af4-92be-a9f0c2e72678',false),
('23b3eee7-0322-4275-9d59-d8e24e57f889','22c24e8f-1904-4b07-b2f6-a05e8f2b7660',3,'4c6fcd41-7a58-4b4e-aeb1-833f60a2228d',true),
('7283f1ea-33ff-482f-8e07-5c258a3f6605','2a28fee8-92f1-43be-870d-079346e2d02c',3,'1ce5618b-e00d-45b8-bac1-c90a0cc677bc',true),
('1622e5e1-6ab6-4e92-946f-ea7bd4d71eda','29d08cf7-0658-4b35-b262-6f88838f2bcd',2,'33d83f9e-6ba3-4eff-a0f0-b032397f1466',true),
('109f4d0f-0e72-4586-8e92-590a8b0064ce','bef76c64-a082-404e-86fb-361dd0bcb90a',3,'29877ddd-aa0f-48a8-8ff8-8efdbb7b2ead',false),
('fbe6015b-1b5a-4490-872a-7d15850c5e21','0794cbd8-c0d8-4bd9-8f49-01dbdd14e1b2',2,'3fc73077-d4f6-43b0-8f73-c5ce4fc673b3',false),
('9536dd6e-1c90-403e-b32e-559223e0b07d','8aac23da-306b-4596-9173-a253cb1e8406',3,'18910740-fbc1-480f-9e43-79ebc0dd4771',false),
('1e55155f-f030-44c6-892c-10ebfc9c57fe','74ad8ff2-692a-484a-9001-d08fb73e7c74',3,'183b71dd-c814-4837-8051-5a935a1a9932',true),
('67cc3c0e-9bc0-4612-adfa-773d0ef7e1e8','cc6d960e-afc9-45d8-bd90-3b942218f4a9',35,'97df76f6-64e1-4bea-87fd-26197455441d',false),
('a64db598-cb3d-4f6c-8185-c2c3e7d54989','ad3ca0bb-eb82-4a81-804c-f2c6ee786baa',24,'c28ccb33-7420-46e6-a8cb-5cc00fb39d1f',false);
create table archive.wrong_20261213_prices as select pr.* from public.product_prices pr join archive.wrong_20261213_map w on pr.vendor_id=w.vendor_id and pr.product_id in (w.old_id,w.new_id);
create table archive.wrong_20261213_history as select h.* from public.price_history h join archive.wrong_20261213_map w on h.vendor_id=w.vendor_id and h.product_id=w.old_id;
insert into public.products (id,title,brand_id,category_id,image_url,barcode,slug) select id,title,brand_id,category_id,image_url,barcode,slug from _c;
insert into public.offer_blocklist (vendor_id,product_url,product_id,reason)
  select pr.vendor_id,pr.product_url,pr.product_id,'farklı ürün/donanım (13 Aralık 2026 denetimi)' from public.product_prices pr join archive.wrong_20261213_map w on w.offer_id=pr.id on conflict do nothing;
-- Geçmiş: doğru kartta bu mağazanın geçmişi varsa yalnız ondan sonraki kayıtlar taşınır, çakışanlar ürünsüz bırakılır (yedekte durur).
update public.price_history h set product_id = case when h.recorded_at > coalesce((select max(x.recorded_at) from public.price_history x where x.product_id=w.new_id and x.vendor_id=w.vendor_id),'-infinity') then w.new_id end
  from archive.wrong_20261213_map w where h.product_id=w.old_id and h.vendor_id=w.vendor_id;
update public.product_prices t set price=o.price,original_price=o.original_price,product_url=o.product_url,affiliate_url=o.affiliate_url,shipping_info=o.shipping_info,in_stock=o.in_stock,updated_at=o.updated_at,last_updated_at=o.last_updated_at
  from archive.wrong_20261213_map w join public.product_prices o on o.id=w.offer_id where w.taken and t.product_id=w.new_id and t.vendor_id=w.vendor_id;
update public.product_prices pr set product_url='',affiliate_url=null from archive.wrong_20261213_map w where w.taken and pr.id=w.offer_id;
update public.product_prices pr set product_id=w.new_id from archive.wrong_20261213_map w where not w.taken and pr.id=w.offer_id;
-- Geri alma: archive.wrong_20261213_prices satırlarını id ile product_prices'a, archive.wrong_20261213_history product_id'lerini id ile
-- price_history'ye geri yazın; offer_blocklist'ten bu reason'ı silin.
