-- Casper ürün adları linkteki donanımla tamamlanmadan önceki hâlleri (bkz. lib/feeds/casper-title.js).
-- Geri almak için: update public.products p set title = a.old_title from archive.casper_titles_20261213 a where a.id = p.id;
create table archive.casper_titles_20261213 as
select p.id, p.title as old_title, pp.product_url, now() as backed_up_at
from public.products p join public.product_prices pp on pp.product_id = p.id
where pp.vendor_id = 41 and pp.product_url <> '';
alter table archive.casper_titles_20261213 add primary key (id);
