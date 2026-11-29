-- !!! ACİL GERİ ALMA: NORMAL KULLANIM İÇİN DEĞİL. ÇALIŞTIRMA, açıkları geri açar. !!!
-- 20261129000000_security_hardening.sql'i GERİ ALIR: canlıda 29.11.2026'da okunan eski politikaları geri koyar.
-- DİKKAT: Bu dosya P0-6 ve P0-7 açıklarını (misafir e-postalarının okunması, satıcının kendini onaylaması) GERİ AÇAR.
-- Yalnızca migration sonrası kritik bir akış bozulursa ve hemen düzeltilemezse kullan.
-- price_alerts'e eklenen is_triggered / updated_at kolonları zararsızdır, silinmez.

BEGIN;

-- vendors
DROP POLICY IF EXISTS vendors_owner_update ON public.vendors;
GRANT INSERT, UPDATE, DELETE ON public.vendors TO anon, authenticated;
CREATE POLICY "Satıcılar sadece bekleyen/onaylı mağazalarını güncelleyebilir" ON public.vendors
  FOR UPDATE USING (
    id IN (SELECT vendor_users.vendor_id FROM public.vendor_users WHERE vendor_users.auth_id = auth.uid())
    AND (status)::text <> 'suspended'::text
  );

-- product_prices
CREATE POLICY "Sadece approved satıcılar kendi fiyatlarını yazabilir/güncelleyebilir" ON public.product_prices
  FOR ALL USING (
    vendor_id IN (
      SELECT vu.vendor_id FROM public.vendor_users vu JOIN public.vendors v ON v.id = vu.vendor_id
      WHERE vu.auth_id = auth.uid() AND (v.status)::text = 'approved'::text
    )
  );

-- price_alerts
DROP POLICY IF EXISTS alerts_owner_select ON public.price_alerts;
DROP POLICY IF EXISTS alerts_owner_update ON public.price_alerts;
DROP POLICY IF EXISTS alerts_owner_delete ON public.price_alerts;
CREATE POLICY "Kullanıcılar kendi alarmlarını veya e-postalarını görebilir." ON public.price_alerts
  FOR SELECT USING ((auth.uid() = user_id) OR (user_id IS NULL));
CREATE POLICY "Herkes alarm kurabilir (anonim dahil)." ON public.price_alerts
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Kullanıcılar kendi alarmlarını güncelleyebilir." ON public.price_alerts
  FOR UPDATE USING ((auth.uid() = user_id) OR (user_id IS NULL));

-- affiliate_campaigns
CREATE POLICY "Service Insert Campaigns" ON public.affiliate_campaigns
  FOR INSERT WITH CHECK (true);

-- clicks: migration öncesinde de RLS açıktı; değişiklik yok.

COMMIT;
