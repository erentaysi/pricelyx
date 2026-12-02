-- İstek sınırı sayacı (AI Coach, skor, mağazaya yönlendirme tıklaması).
-- Sunucu belleğindeki sayaç Vercel'de işe yaramıyordu: her istek başka bir sunucu örneğine düşebilir.
-- Anahtar IP'nin özetidir (ham IP saklanmaz). Yalnızca sunucu (service role) çağırır. Veri silmez; tekrar çalıştırılabilir.

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 0
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;  -- politika yok: anon/authenticated erişemez
REVOKE ALL ON public.rate_limits FROM anon, authenticated;

-- true = sınır aşıldı. Pencere dolunca sayaç sıfırlanır. Ara sıra bir günden eski satırlar temizlenir.
CREATE OR REPLACE FUNCTION public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hits integer;
BEGIN
  INSERT INTO rate_limits AS r (key, window_start, hits)
  VALUES (p_key, now(), 1)
  ON CONFLICT (key) DO UPDATE SET
    hits = CASE WHEN r.window_start < now() - make_interval(secs => p_window_seconds) THEN 1 ELSE r.hits + 1 END,
    window_start = CASE WHEN r.window_start < now() - make_interval(secs => p_window_seconds) THEN now() ELSE r.window_start END
  RETURNING hits INTO v_hits;

  IF random() < 0.01 THEN
    DELETE FROM rate_limits WHERE window_start < now() - interval '1 day';
  END IF;

  RETURN v_hits > p_max;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.hit_rate_limit(text, integer, integer) FROM anon, authenticated, public;
