-- Supabase güvenlik uyarılarının düzeltmeleri (2 Aralık 2026). Veri silmez/değiştirmez; tekrar çalıştırılabilir.

-- 1) Satıcı kendi mağaza satırında yalnızca panelin değiştirdiği alanları güncelleyebilir.
--    Önce: vendors_owner_update politikası tüm kolonlara izin veriyordu; satıcı kendi status'unu
--    'pending' → 'approved' yapabilirdi (kendini onaylama). Onay/askı yalnızca admin API'si (service role).
REVOKE UPDATE ON public.vendors FROM anon, authenticated;
GRANT UPDATE (xml_feed_url, logo, color) ON public.vendors TO authenticated;

-- 2) current_prices görünümü sorgulayanın yetkisiyle çalışsın (SECURITY DEFINER RLS'i atlıyordu).
ALTER VIEW public.current_prices SET (security_invoker = true);

-- 3) Yalnızca tetikleyici olarak çalışan fonksiyon REST'ten çağrılamasın.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;

-- 4) search_path sabitlensin (search_path ile fonksiyon ele geçirme önlemi).
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.get_lowest_price(integer) SET search_path = public;
ALTER FUNCTION public.update_updated_at_column() SET search_path = public;
