-- Reels videosu: scripts/social/reel.mjs (GitHub Actions) üretir, Storage'a yükler, adresi gönderiye yazar.
ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS video_url text;

-- Herkese açık okunan video kovası (Instagram/TikTok API'leri videoyu herkese açık adresten çeker).
-- Yazma yalnız service role (politika yok).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('social', 'social', true, 104857600, ARRAY['video/mp4', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
