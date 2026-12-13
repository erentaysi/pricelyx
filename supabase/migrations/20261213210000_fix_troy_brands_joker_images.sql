-- Troy her ürününe "Apple" markası yazıyor; Joker resim linklerini "https:" olmadan veriyor (bkz. lib/feeds/troy-brand.js).
-- Hiçbir şey silinmez. Geri alma: eski değerler archive.troy_brands_20261213 ve archive.joker_images_20261213 tablolarında.
create table archive.troy_brands_20261213 as
with m(prefix, brand) as (values
  ('jbl','JBL'),('marshall','Marshall'),('bose','Bose'),('harman kardon','Harman Kardon'),('beats','Beats'),('thule','Thule'),
  ('case logic','Case Logic'),('kingston','Kingston'),('microsoft','Microsoft'),('segway','Segway'),('aqara','Aqara'),('meross','Meross'),
  ('buff','Buff'),('piili','Piili'),('elago','Elago'),('njoyny','Njoyny'),('spera','Spera'),('knit','Knit'),('momax','Momax'),('laut','Laut'),
  ('daphnela','Daphnela'),('i·pro','I·PRO'),('newface','Newface'),('hama','Hama'),('uniq','UNIQ'),('hoco','Hoco'),('skross','SKROSS'),
  ('earldom','Earldom'),('energea','Energea'),('esr','ESR'),('keephone','Keephone'),('movenchy','Movenchy'),('stobom','Stobom'),('troy club','Troy'))
select p.id, p.title, p.brand_id as old_brand_id,
  coalesce(m.brand, case when p.title ~* '^magsafe .* beats ' then 'Beats' end) as new_brand
from public.products p
join public.brands b on b.id = p.brand_id and b.name = 'Apple'
left join m on regexp_replace(p.title, '^(teşhir|outlet) - ', '', 'i') ~* ('^' || m.prefix || ' ')
where m.brand is not null or p.title ~* '^magsafe .* beats ' or p.title ~* '^FD i210 ';

create table archive.joker_images_20261213 as
select id, image_url as old_image_url from public.products where image_url like '//%';

alter table archive.troy_brands_20261213 enable row level security;
alter table archive.joker_images_20261213 enable row level security;

insert into public.brands (name)
select distinct t.new_brand from archive.troy_brands_20261213 t
where t.new_brand is not null and not exists (select 1 from public.brands b where lower(b.name) = lower(t.new_brand));

update public.products p
set brand_id = (select b.id from public.brands b where lower(b.name) = lower(t.new_brand) order by b.id limit 1)
from archive.troy_brands_20261213 t
where p.id = t.id and p.brand_id = t.old_brand_id;

update public.products p set image_url = 'https:' || a.old_image_url
from archive.joker_images_20261213 a
where p.id = a.id and p.image_url = a.old_image_url;
