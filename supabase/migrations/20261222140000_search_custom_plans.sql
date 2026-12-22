-- Kelimeye bakmayan genel plan nadir kelimede tüm ürünleri tarıyordu. Tek başına yetmedi: asıl çözüm aramada sıralamayı sitede yapmak (lib/search.ts rankRows).
-- Geri alma: alter role anon reset plan_cache_mode; notify pgrst, 'reload config';
alter role anon set plan_cache_mode = 'force_custom_plan';
notify pgrst, 'reload config';
