-- Reels videosu carousel'den farklı ürünler gösterir: kendi slaytları (kapak + ürünler + kapanış) ve açıklama metni.
-- Boşsa (eski gönderiler) video carousel slaytlarından üretilir.
ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS reel_slides jsonb;
ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS reel_caption text;
