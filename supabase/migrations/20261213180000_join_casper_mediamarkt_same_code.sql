-- Aynı model kodlu Casper ve MediaMarkt kartları tek kartta (24 çift). Ana kart MediaMarkt'ınki (barkodu var); Casper kartı canonical_id ile bağlanır.
-- Hiçbir satır silinmez. Yedek: archive.join_casper_20261213_*. Farkı %25'i geçen 4 çift (G870 BXJ0X-C, DXA0R-C, DNA0R-C, GX60X-C) bekletildi.
create table archive.join_casper_20261213_map as
with k as (
 select p.id, p.title, p.specs, p.barcode, upper(substring(p.title from 'G(?:870|915)\.\w+-\w+-\w')) kod, exists(select 1 from public.product_prices x where x.product_id=p.id and x.vendor_id=41 and x.product_url<>'') casper
 from public.products p where p.canonical_id is null and p.title ~* 'G(870|915)\.\w+-\w+-\w')
select c.kod, c.id child_id, m.id root_id, c.title child_title, m.title root_title, m.specs root_specs, o.id offer_id
from k c join k m on m.kod=c.kod and m.id<>c.id and not m.casper join public.product_prices o on o.product_id=c.id and o.vendor_id=41
where c.casper and c.kod not in ('G870.1362-BXJ0X-C','G870.1362-DXA0R-C','G870.1362-DNA0R-C','G870.1362-GX60X-C')
 and exists(select 1 from public.product_prices x where x.product_id=m.id and x.vendor_id=5 and x.product_url<>'')
 and not exists(select 1 from public.product_prices x where x.product_id=m.id and x.vendor_id=41);
do $$ begin
 if (select count(*) from archive.join_casper_20261213_map)<>24 or (select count(distinct root_id) from archive.join_casper_20261213_map)<>24 or (select count(distinct child_id) from archive.join_casper_20261213_map)<>24 then
  raise exception 'beklenen 24 çift, bulunan %', (select count(*) from archive.join_casper_20261213_map);
 end if;
end $$;
create table archive.join_casper_20261213_prices as select pr.* from public.product_prices pr join archive.join_casper_20261213_map w on pr.id=w.offer_id;
create table archive.join_casper_20261213_history as select h.* from public.price_history h join archive.join_casper_20261213_map w on h.product_id=w.child_id;
update public.price_history h set product_id=w.root_id from archive.join_casper_20261213_map w where h.product_id=w.child_id;
update public.product_prices pr set product_id=w.root_id from archive.join_casper_20261213_map w where pr.id=w.offer_id;
update public.products p set canonical_id=w.root_id from archive.join_casper_20261213_map w where p.id=w.child_id;
update public.products p set specs=coalesce(p.specs,'{}'::jsonb)||jsonb_build_object('Model kodu',w.kod) from archive.join_casper_20261213_map w where p.id=w.root_id;
-- MediaMarkt'ın adında yazım hatası olan iki kart (işlemci 365H / disk 2 TB): Casper'ın kendi adı
update public.products p set title=w.child_title from archive.join_casper_20261213_map w where p.id=w.root_id and w.kod in ('G915.356H-CX60X-C','G915.356H-DN70X-C');
