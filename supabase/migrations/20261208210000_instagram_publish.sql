-- Instagram'a günlük Reels paylaşımı (Instagram API, Instagram ile giriş).
-- Anahtar yalnız sunucuda: tabloya anon/authenticated erişemez, admin panelindeki form service_role ile yazar.
CREATE TABLE IF NOT EXISTS public.instagram_auth (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  access_token text NOT NULL,
  ig_user_id text NOT NULL,
  username text,
  expires_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.instagram_auth ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.instagram_auth FROM anon, authenticated;

ALTER TABLE public.social_posts
  ADD COLUMN IF NOT EXISTS ig_container_id text,
  ADD COLUMN IF NOT EXISTS ig_media_id text,
  ADD COLUMN IF NOT EXISTS ig_error text;
