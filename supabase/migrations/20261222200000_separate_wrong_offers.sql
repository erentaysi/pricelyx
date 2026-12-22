-- 6 yanlış mağaza fiyatını doğru karta taşır (22 Aralık 2026). Hiçbir satır silinmez.
-- Yedek: archive.wrong_20261222_{map,prices,history,links}. Geri alma: prices/history satırlarını id ile geri yazın, links'teki canonical_id'yi
-- geri verin, offer_blocklist'ten '22 Aralık 2026 denetimi' sebeplilerini silin.
create table archive.wrong_20261222_map (offer_id uuid primary key, old_id uuid not null, vendor_id int not null, new_id uuid not null, taken boolean not null, reason text not null);
alter table archive.wrong_20261222_map enable row level security;
insert into archive.wrong_20261222_map values
('52c5447b-611c-430a-95d9-ad95b37c45e6','4204bd91-5cd7-4a5e-a1b2-4181245b49f8',53,'3196b630-d133-434d-aa11-933d91b89f60',false,'yalnız ayaklı ünite, süpürge değil'),
('0ef7b989-20b0-49af-b25b-e7c43a68da14','022afcdc-70fa-45dd-a934-c335dc78ce68',2,'08a13161-df8b-4995-a6b6-3a2f5fe4526b',false,'Buds 6 Play, Buds 6 değil'),
('5e81b9eb-4e2f-4b9b-a2f6-bab0ebe070aa','30398e85-7f0f-452c-b964-25ab1e6e73c5',61,'5d0b8c0e-6b0a-4c57-9d0f-2f6a4be1c301',false,'yalnız şarj kutusu, mikrofon seti değil'),
('ff407096-4807-4787-94d2-ef0fa62886b2','a2029037-0126-41f3-9007-f19a5c97e569',8,'888bf544-a7be-483f-8dab-202a4f05eff1',false,'çay makinesiyle paket'),
('33a0fe43-f3d8-4161-98ac-2df0dd75732f','87f2fc45-ef13-44c3-90a8-049777387b43',5,'63465da5-941e-40e6-af0f-f15a9ac3b59e',false,'ET13452, ET13450 değil'),
('abb6de84-23b1-4c01-b81e-dab62d340676','7bca445a-8168-4ad5-9964-0a82855a0875',25,'073d88b7-7a5e-4cf6-9bc4-141ac82a842d',true,'teşhir ürünü, sıfır değil');
create table archive.wrong_20261222_prices as select pr.* from public.product_prices pr join archive.wrong_20261222_map w on pr.vendor_id=w.vendor_id and pr.product_id in (w.old_id,w.new_id);
create table archive.wrong_20261222_history as select h.* from public.price_history h join archive.wrong_20261222_map w on h.vendor_id=w.vendor_id and h.product_id=w.old_id;
create table archive.wrong_20261222_links as select id, canonical_id from public.products where id='08a13161-df8b-4995-a6b6-3a2f5fe4526b';
alter table archive.wrong_20261222_prices enable row level security;
alter table archive.wrong_20261222_history enable row level security;
alter table archive.wrong_20261222_links enable row level security;

insert into public.products (id,title,brand_id,category_id,image_url,slug) values
('5d0b8c0e-6b0a-4c57-9d0f-2f6a4be1c301','DJI Mic 3 Charging Case',13560,19,'https://fotografium.com/dji-mic-3-charging-case-kablosuz-yaka-mikrofonlari-dji-116513-28-O.jpg','dji-mic-3-charging-case-5d0b8c0e-6b0a-4c57-9d0f-2f6a4be1c301');
update public.products set canonical_id=null where id='08a13161-df8b-4995-a6b6-3a2f5fe4526b' and canonical_id='022afcdc-70fa-45dd-a934-c335dc78ce68';

insert into public.offer_blocklist (vendor_id,product_url,product_id,reason)
  select pr.vendor_id,pr.product_url,pr.product_id,w.reason||' (22 Aralık 2026 denetimi)' from public.product_prices pr join archive.wrong_20261222_map w on w.offer_id=pr.id on conflict do nothing;
-- Troy: 234.999 TL'lik ilk kayıt sıfır ürünün fiyatıydı, yerinde kalır; teşhir kartında geçmiş zaten var, gerisi ürünsüz bırakılır (yedekte durur).
update public.price_history h set product_id = case when w.taken then null else w.new_id end
  from archive.wrong_20261222_map w where h.product_id=w.old_id and h.vendor_id=w.vendor_id and not (w.taken and h.price > 200000);
update public.product_prices pr set product_url='',affiliate_url=null from archive.wrong_20261222_map w where w.taken and pr.id=w.offer_id;
update public.product_prices pr set product_id=w.new_id from archive.wrong_20261222_map w where not w.taken and pr.id=w.offer_id;
