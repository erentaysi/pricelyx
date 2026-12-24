-- Rehber listesi: mağaza sayısı ve fiyatı eşit ürünlerde sıra belirsizdi, liste her sorguda değişebiliyordu.
-- Yalnız eşitlik kuralı eklenir (slug, mağaza adı); filtreler ve izinler aynı kalır. 23 Aralık 2026'da canlıya uygulandı.
do $do$
declare d text; n text;
begin
  select pg_get_functiondef('public.topic_products(text[],text[],integer)'::regprocedure) into d;
  if d like '%a.min_price ASC, c.slug%' then return; end if;
  n := replace(d, 'ORDER BY o.price))[1]', 'ORDER BY o.price, o.store))[1]');
  n := replace(n, 'ORDER BY a.store_count DESC, a.min_price ASC', 'ORDER BY a.store_count DESC, a.min_price ASC, c.slug');
  if length(n) <> length(d) + length(', o.store') + length(', c.slug') then raise exception 'beklenen metin bulunamadi'; end if;
  execute n;
end $do$;
