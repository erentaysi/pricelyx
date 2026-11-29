-- Güvenlik migration'ının geri alınan testi. Supabase SQL Editor'da tek parça çalıştır.
-- Önce mevcut durum test edilir, sonra migration gövdesi uygulanıp testler tekrarlanır.
-- Son satır bilerek hata verir: TÜM işlem geri alınır, sonuçlar hata mesajında görünür.
BEGIN;
CREATE TEMP TABLE _t(n serial, test text, result text);
GRANT ALL ON _t TO anon, authenticated;
GRANT USAGE ON SEQUENCE _t_n_seq TO anon, authenticated;

CREATE OR REPLACE FUNCTION pg_temp.run_tests(phase text) RETURNS void LANGUAGE plpgsql AS $f$
DECLARE uid uuid; vid int; n int; pid uuid;
BEGIN
  EXECUTE 'SET LOCAL ROLE anon';
  INSERT INTO _t(test,result) SELECT phase||' anon: misafir alarmi gorme', count(*)::text||' satir, e-postali: '||count(email)::text FROM public.price_alerts;
  BEGIN INSERT INTO public.affiliate_campaigns(title) VALUES ('test'); INSERT INTO _t(test,result) VALUES (phase||' anon: kampanya ekleme','IZIN VERILDI');
  EXCEPTION WHEN others THEN INSERT INTO _t(test,result) VALUES (phase||' anon: kampanya ekleme','reddedildi ('||SQLSTATE||')'); END;
  EXECUTE 'RESET ROLE';
  SELECT vu.auth_id, vu.vendor_id INTO uid, vid FROM public.vendor_users vu LIMIT 1;
  SELECT id INTO pid FROM public.products p WHERE NOT EXISTS (SELECT 1 FROM public.product_prices pp WHERE pp.product_id=p.id AND pp.vendor_id=vid) LIMIT 1;
  IF uid IS NULL THEN INSERT INTO _t(test,result) VALUES (phase||' satici','vendor_users bos'); RETURN; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', uid, 'role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN UPDATE public.vendors SET status='approved' WHERE id=vid; GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO _t(test,result) VALUES (phase||' satici: kendini onaylama', CASE WHEN n>0 THEN 'IZIN VERILDI ('||n||' satir)' ELSE 'etkisiz (0 satir)' END);
  EXCEPTION WHEN others THEN INSERT INTO _t(test,result) VALUES (phase||' satici: kendini onaylama','reddedildi ('||SQLSTATE||')'); END;
  BEGIN UPDATE public.vendors SET logo=logo WHERE id=vid; GET DIAGNOSTICS n = ROW_COUNT;
    INSERT INTO _t(test,result) VALUES (phase||' satici: logo guncelleme', n||' satir');
  EXCEPTION WHEN others THEN INSERT INTO _t(test,result) VALUES (phase||' satici: logo guncelleme','HATA ('||SQLSTATE||')'); END;
  BEGIN INSERT INTO public.product_prices(product_id,vendor_id,price,product_url) VALUES (pid,vid,1,'https://example.com');
    INSERT INTO _t(test,result) VALUES (phase||' satici: baska urune fiyat yazma','IZIN VERILDI');
  EXCEPTION WHEN others THEN INSERT INTO _t(test,result) VALUES (phase||' satici: baska urune fiyat yazma','reddedildi ('||SQLSTATE||')'); END;
  EXECUTE 'RESET ROLE';
END $f$;

SELECT pg_temp.run_tests('ONCE');

-- Migration gövdesi (supabase/migrations/20261129000000_security_hardening.sql, BEGIN/COMMIT hariç)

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

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'product_prices' AND cmd <> 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.product_prices', r.policyname);
  END LOOP;
END $$;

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

ALTER TABLE public.price_alerts ADD COLUMN IF NOT EXISTS is_triggered BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.price_alerts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE POLICY alerts_owner_select ON public.price_alerts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY alerts_owner_update ON public.price_alerts
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY alerts_owner_delete ON public.price_alerts
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT policyname FROM pg_policies
           WHERE schemaname = 'public' AND tablename = 'affiliate_campaigns' AND cmd <> 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.affiliate_campaigns', r.policyname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF to_regclass('public.clicks') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.clicks ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;


SELECT pg_temp.run_tests('SONRA');

-- Her şeyi geri alır; sonuçlar hata mesajında döner
DO $$ BEGIN RAISE EXCEPTION 'TEST SONUCLARI (islem bilerek geri alindi) || %', (SELECT string_agg(test || ' => ' || result, ' || ' ORDER BY n) FROM _t); END $$;
