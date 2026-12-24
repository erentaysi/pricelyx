-- Ürün sayfalarının iç linkleri (22 Aralık 2026).
-- Ölçüm: 141 bin ürün sayfasından yalnız 5.395'i Google'da görünüyordu; her ürün sayfası kategorinin aynı 25 ürününe
-- link veriyordu, geri kalanına hiçbir ürün sayfasından link gitmiyordu.
-- 1) Komşu ürünler: aynı kategoride/markada id sırasıyla sonraki ürünler (halka). Her ürün link alır, liste sabit kalır.
-- 2) searched_products: Google'da 5-20. sırada görünen ürünler; haftalık rapor işi yeniler (lib/monitoring/searched-products.ts).
-- Geri alma: drop index products_category_ring_idx, products_brand_ring_idx; drop table searched_products.
create index concurrently if not exists products_category_ring_idx on public.products (category_id, id) where canonical_id is null and best_price is not null;
create index concurrently if not exists products_brand_ring_idx on public.products (brand_id, id) where canonical_id is null and best_price is not null;

create table if not exists public.searched_products (
  product_id uuid primary key references public.products(id) on delete cascade,
  category_id integer,
  impressions integer not null,
  position numeric(5,1) not null,
  updated_at timestamptz not null default now()
);
create index if not exists searched_products_category_idx on public.searched_products (category_id, impressions desc);
alter table public.searched_products enable row level security;
create policy searched_products_read on public.searched_products for select to anon, authenticated using (true);
revoke insert, update, delete, truncate, references, trigger on public.searched_products from anon, authenticated;

-- TV kategorisine düşmüş battaniye (132), TV ünitesi (13) ve Elektronik'teki fanlı ısıtıcılar (2) kendi kategorisine alındı.
-- Kural lib/categories/classify.js'te düzeltildi. Geri alma: aynı başlık koşuluyla category_id 20 / 6.
update products set category_id = (select id from categories where slug = 'ev-tekstili') where category_id = 20 and title ~* 'battaniye';
update products set category_id = (select id from categories where slug = 'mobilya-dekorasyon') where category_id = 20 and title ~* '(tv|televizyon) (ünite|sehpa|konsol|dolab)';
update products set category_id = (select id from categories where slug = 'isitma-sogutma') where category_id = 6 and title ~* 'fanl[ıi] [ıiIİ]s[ıi]t[ıi]c[ıi]';
