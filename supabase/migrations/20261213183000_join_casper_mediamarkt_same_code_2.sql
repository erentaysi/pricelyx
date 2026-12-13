-- Aynı model kodlu Casper ve MediaMarkt kartları, 2. parti: G880, G887, Nirvana S100/S200 (11 çift). Hiçbir satır silinmez. Yedek: archive.join_casper_20261213b_*
create table archive.join_casper_20261213b_map as
select upper(v.kod) kod, c.id child_id, m.id root_id, c.title child_title, m.title root_title, m.specs root_specs, o.id offer_id
from (values
 ('G880.240H-DX60X-C','dcd4fe76-4631-4b27-878c-fa7905b9ee96'::uuid,'3bca00db-5da7-4cc5-841f-5871e12bc16a'::uuid),
 ('G887.1465-DX60X-B','160a6e68-9da5-4158-8a9f-7358681e3ee6','732f9805-21a2-4e09-8424-f2bfc11f0585'),
 ('S100.1362-CX00A-G-F','60e7501e-0a53-4cae-8f86-dbd960c8a969','7674b3b9-fa50-4450-9280-77918ecda524'),
 ('S100.240H-CX00A-G-F','ab5c53ee-e6d6-4b35-a726-21d51a71ff9c','cf261aa2-4da6-4820-ae73-3f7013ed7463'),
 ('S100.255H-BX00X-G-F','eebbc6e7-c182-433e-85d9-134eea5ea3fb','849c352a-0052-412c-af2b-5fc789af6ad4'),
 ('S200.1342-BX00X-G-F','6d3f5fd5-1984-4f85-bed5-b638775a0822','cf77e698-9345-439e-902a-63296ad3bdd4'),
 ('S200.1342-CX00X-G-F','db8d8bd1-b200-4490-a5ad-5050bf90b9a6','ed2e143b-4f68-4b01-abd1-fe725acc1125'),
 ('S200.1362-CX00X-G-F','dc2510af-292a-446a-ae5a-5734e3ecc6a0','ff12e3df-1a78-408c-8301-4a40e68ecfa4'),
 ('S200.1362-DX00X-G-F','380e442d-fa5d-426e-84c1-465b50cbd4fd','fb061759-2be4-4fda-a773-6e6db3d93b14'),
 ('S200.1362-EX00X-G-F','a6e3c9a1-e7d2-49cf-98fc-80236ff1c591','20b38291-1908-4d43-9839-7a3fcd5108d1'),
 ('S200.255H-CX00X-G-F','920b8552-b3dd-4061-9a35-69ebee5f8bed','415f6d78-0948-4da7-899f-a65b3460b6cf')) v(kod,c,m)
join public.products c on c.id=v.c and c.canonical_id is null and c.title like '%'||v.kod||'%'
join public.products m on m.id=v.m and m.canonical_id is null and m.title like '%'||v.kod||'%'
join public.product_prices o on o.product_id=c.id and o.vendor_id=41 and o.product_url<>''
where not exists(select 1 from public.product_prices x where x.product_id=m.id and x.vendor_id=41);
do $$ begin
 if (select count(*) from archive.join_casper_20261213b_map)<>11 then
  raise exception 'beklenen 11 çift, bulunan %', (select count(*) from archive.join_casper_20261213b_map);
 end if;
end $$;
create table archive.join_casper_20261213b_prices as select pr.* from public.product_prices pr join archive.join_casper_20261213b_map w on pr.id=w.offer_id;
create table archive.join_casper_20261213b_history as select h.* from public.price_history h join archive.join_casper_20261213b_map w on h.product_id=w.child_id;
update public.price_history h set product_id=w.root_id from archive.join_casper_20261213b_map w where h.product_id=w.child_id;
update public.product_prices pr set product_id=w.root_id from archive.join_casper_20261213b_map w where pr.id=w.offer_id;
update public.products p set canonical_id=w.root_id from archive.join_casper_20261213b_map w where p.id=w.child_id;
update public.products p set specs=coalesce(p.specs,'{}'::jsonb)||jsonb_build_object('Model kodu',w.kod) from archive.join_casper_20261213b_map w where p.id=w.root_id;
