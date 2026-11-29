-- Güvenlik sıkılaştırması: P0-6 (satıcının kendini onaylaması / sahte fiyat) ve P0-7 (alarm e-postası sızıntısı)
-- Sıra notu: Normalde önce supabaseAdmin kullanan kod deploy edilir. Site durdurulmuşken uygulanması güvenli:
-- eski kodda misafir alarmı zaten çalışmıyor (is_triggered kolonu yoktu), satıcı paneli güncellemeleri çalışmaya devam eder.
-- Bu migration'dan sonra anon key ile affiliate_campaigns'a yazan scriptler (scripts/seed_campaigns.js) reddedilir.
-- Gövde, supabase/tests/security_hardening_rollback_test.sql ile canlıda geri alınan işlemde test edildi.
-- ACİL geri alma (açıkları GERİ AÇAR): supabase/rollback/ACIL-GERI-ALMA_20261129000000_security_hardening_down.sql
-- Politika adları canlıda farklı olabileceği için ilgili tablolardaki politikalar komut tipine göre dinamik olarak kaldırılır.

BEGIN;

-- ── P0-6: vendors ─ satıcı yalnızca kendi profil alanlarını (xml_feed_url, logo, color) güncelleyebilir ──
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'vendors' AND cmd IN ('UPDATE', 'ALL', 'INSERT', 'DELETE')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.vendors', r.policyname);
  END LOOP;
END $$;

REVOKE INSERT, UPDATE, DELETE ON public.vendors FROM anon, authenticated;
GRANT UPDATE (xml_feed_url, logo, color) ON public.vendors TO authenticated;

CREATE POLICY vendors_owner_update ON public.vendors
  FOR UPDATE TO authenticated
  USING (
    id IN (SELECT vendor_id FROM public.vendor_users WHERE auth_id = auth.uid())
    AND status <> 'suspended'
  )
  WITH CHECK (
    id IN (SELECT vendor_id FROM public.vendor_users WHERE auth_id = auth.uid())
  );

-- ── P0-6: product_prices ─ istemciden yazma yok; yazma yalnızca service role (ingest / cron) ──
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'product_prices' AND cmd <> 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.product_prices', r.policyname);
  END LOOP;
END $$;

-- ── P0-7: price_alerts ─ yalnızca sahibi görür/değiştirir/siler; ekleme sunucudan (service role) ──
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'price_alerts'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.price_alerts', r.policyname);
  END LOOP;
END $$;

ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;

-- alert-service bu kolonları yazıyor/okuyor; canlı tabloda yoklardı ve alarm kurma hata veriyordu.
ALTER TABLE public.price_alerts ADD COLUMN IF NOT EXISTS is_triggered BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.price_alerts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE POLICY alerts_owner_select ON public.price_alerts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY alerts_owner_update ON public.price_alerts
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY alerts_owner_delete ON public.price_alerts
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ── P1: affiliate_campaigns ─ anonim ekleme kapatılır (service role RLS'i zaten atlar) ──
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'affiliate_campaigns' AND cmd <> 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.affiliate_campaigns', r.policyname);
  END LOOP;
END $$;

-- ── P1: clicks ─ RLS açılır, politika yok: yalnızca service role yazar/okur ──
DO $$
BEGIN
  IF to_regclass('public.clicks') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.clicks ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;

COMMIT;

-- ── Doğrulama (salt okuma): uygulamadan sonra beklenen politikalar ──
-- price_alerts: alerts_owner_select / alerts_owner_update / alerts_owner_delete (yalnızca authenticated)
-- product_prices: yalnızca SELECT ("Herkes fiyatları okuyabilir")
-- vendors: SELECT + vendors_owner_update; affiliate_campaigns: yalnızca SELECT; clicks: RLS açık, politika yok
SELECT tablename, policyname, cmd, roles::text
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('vendors', 'product_prices', 'price_alerts', 'affiliate_campaigns', 'clicks')
ORDER BY tablename, policyname;
