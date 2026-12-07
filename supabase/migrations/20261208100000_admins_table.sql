-- Admin yetkisi kullanıcı kimliğine bağlı (e-posta koda yazılmaz). Eski admin@piinti.com kuralı da geçerli kalır.
-- Yetki verme: insert into public.admins (user_id) select id from auth.users where email = '<e-posta>';
CREATE TABLE IF NOT EXISTS public.admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admins_self_read ON public.admins;
CREATE POLICY admins_self_read ON public.admins FOR SELECT TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON public.admins FROM anon;
GRANT SELECT ON public.admins TO authenticated;
