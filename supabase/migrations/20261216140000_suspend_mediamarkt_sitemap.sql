-- MediaMarkt (16 Aralık 2026): site Cloudflare bot doğrulaması arkasında; robots.txt dahil her istek 403.
-- Sitemap okuması 3 Aralık'tan beri günde iki kez reddediliyordu. Askıya alınır: yalnız otomatik okuma durur,
-- var olan fiyatlar ve Philips "nereden alınır" görevinin yazdığı MediaMarkt fiyatları etkilenmez.
-- Geri açmak: status = 'approved' (resmî feed ya da izin gelirse).
update public.vendors set status = 'suspended' where id = 5 and name = 'MediaMarkt';
