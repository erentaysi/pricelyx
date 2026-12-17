-- Petlebi (17 Aralık 2026): 8 Aralık 15:01 UTC'den beri her turda 2 sayfadan sonra 429; fiyatlar yenilenemiyor.
-- "Engellendi" işareti konur: 7 günden eski Petlebi fiyatı en ucuz / mağaza sayısı hesabına girmez (fiyatlar silinmez).
-- Mağaza yeniden okunabilince sync-xml işareti kendisi kaldırır.
update public.vendors set blocked_since = '2026-12-08 15:01:03+00' where id = 40 and name = 'Petlebi' and blocked_since is null;
