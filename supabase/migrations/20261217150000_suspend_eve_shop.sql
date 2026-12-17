-- Eve Shop (17 Aralık 2026): her okuma 403 Forbidden; bugüne kadar tek fiyat yazılamadı (0 fiyat).
-- Günde iki kez hata kaydı üretmesin diye otomatik okuma durdurulur. Geri açmak: status = 'approved'.
update public.vendors set status = 'suspended' where id = 39 and name = 'Eve Shop';
