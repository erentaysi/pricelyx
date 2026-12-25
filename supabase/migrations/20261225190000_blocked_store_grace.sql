-- Kısa engelde mağaza sayfası 7 gün açık kalır (25 Aralık 2026).
-- Gratis bir gece engellendi, engel kalktığı halde sayfası ertesi geceye kadar 404 verdi. Kural fiyatlardakiyle aynı
-- (refresh_product_offer, lib/price-utils.ts): engelli mağazanın 7 günden eski fiyatı gösterilmez.
-- Yalnız iki koşul değişir; izinler aynı kalır. Geri alma: aşağıdaki replace'lerin tersi.
do $do$
declare d text; n text;
begin
  -- 1) Gece hesabı
  select pg_get_functiondef('public.piinti_refresh_store_stats()'::regprocedure) into d;
  if d not like '%v.blocked_since > now()%' then
    n := replace(d, 'join vendors v on v.id = pp.vendor_id and v.blocked_since is null',
      'join vendors v on v.id = pp.vendor_id and (v.blocked_since is null or (v.blocked_since > now() - interval ''7 days'' and pp.last_updated_at > now() - interval ''7 days''))');
    if n = d then raise exception 'piinti_refresh_store_stats: beklenen metin bulunamadi'; end if;
    execute n;
  end if;
  -- 2) Mağaza sayfasının ilan listesi
  select pg_get_functiondef('public.store_products(integer,text,text[],text,integer,integer)'::regprocedure) into d;
  if d not like '%v.blocked_since > now()%' then
    n := replace(d, 'and v.blocked_since is null and pp.price > 0',
      'and (v.blocked_since is null or (v.blocked_since > now() - interval ''7 days'' and pp.last_updated_at > now() - interval ''7 days'')) and pp.price > 0');
    if n = d then raise exception 'store_products: beklenen metin bulunamadi'; end if;
    execute n;
  end if;
end $do$;
