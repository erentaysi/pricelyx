-- AI Coach analizleri 24 saat burada saklanır (önceden sunucu belleğindeydi, Vercel'de işe yaramıyordu).
-- Yalnızca sunucu (service role) okur/yazar: RLS açık, politika yok.
CREATE TABLE IF NOT EXISTS public.ai_coach_cache (
  product_id  uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  analysis    jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ai_coach_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_coach_cache FROM anon, authenticated;
