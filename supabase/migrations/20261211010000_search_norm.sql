-- Arama kalitesi (yol haritası 2.3, 11 Aralık 2026).
-- 1) Türkçe karakterden bağımsız arama: "utu" -> "Ütü", "ISIK" -> "ışık".
-- 2) Kelime sırasından bağımsız arama: "iphone 128 15" her kelimeyi ayrı arar.
-- 3) Model kodu: "wh1000xm5" ile "WH-1000XM5" eşleşir (noktalama silinmiş biçim de saklanır).
-- 4) Yazım hatası: hiç sonuç yoksa benzerlik araması ("filips" -> Philips), piinti_search_fuzzy.
CREATE OR REPLACE FUNCTION public.piinti_fold(t text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lower(translate(coalesce(t, ''), 'İIıŞşÇçĞğÖöÜüÂâÎîÛûÉéÈèÁáÀà', 'iiissccggoouuaaiiuueeeeaaaa'))
$$;

CREATE OR REPLACE FUNCTION public.piinti_search_norm(t text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT trim(regexp_replace(public.piinti_fold(t), '[^a-z0-9]+', ' ', 'g'))
         || ' | ' || regexp_replace(public.piinti_fold(t), '[^a-z0-9]+', '', 'g')
$$;

-- DİKKAT (11 Aralık dersi): tabloya STORED generated column eklemek tüm tabloyu yeniden yazdı ve
-- Free planın disk IO bütçesini bitirip siteyi saatlerce 504'e düşürdü. Bunun yerine:
-- tabloya hiç yazmayan sanal sütun (PostgREST computed field) + CONCURRENTLY ifade dizini.
CREATE OR REPLACE FUNCTION public.search_norm(p public.products)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT public.piinti_search_norm(p.title) $$;
GRANT EXECUTE ON FUNCTION public.search_norm(public.products) TO anon, authenticated, service_role;

-- Ayrı çalıştırılmalı (işlem bloğu içinde çalışmaz):
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS products_search_norm_expr_idx
--   ON public.products USING gin (public.piinti_search_norm(title) gin_trgm_ops) WHERE canonical_id IS NULL;

-- Yazım hatası toleransı: her kelime başlıktaki bir kelimeye yeterince benzemeli. Yalnız ana (kopya olmayan),
-- fiyatı olan ürünler. Dönen sıra: benzerlik, sonra mağaza sayısı.
CREATE OR REPLACE FUNCTION public.piinti_search_fuzzy(q text, lim integer DEFAULT 96)
RETURNS TABLE(id uuid, score real)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  toks text[];
BEGIN
  toks := array(SELECT w FROM unnest(string_to_array(trim(regexp_replace(piinti_fold(q), '[^a-z0-9]+', ' ', 'g')), ' ')) w
                WHERE length(w) >= 3 LIMIT 5);
  IF coalesce(array_length(toks, 1), 0) = 0 THEN RETURN; END IF;
  PERFORM set_config('pg_trgm.word_similarity_threshold', '0.5', true);
  RETURN QUERY
    SELECT p.id, (SELECT min(word_similarity(t, piinti_search_norm(p.title))) FROM unnest(toks) t)::real AS score
    FROM products p
    WHERE p.canonical_id IS NULL AND p.best_price IS NOT NULL
      AND toks[1] <% piinti_search_norm(p.title)
      AND NOT EXISTS (SELECT 1 FROM unnest(toks) t WHERE word_similarity(t, piinti_search_norm(p.title)) < 0.5)
    ORDER BY 2 DESC, p.store_count DESC NULLS LAST
    LIMIT lim;
END;
$$;
GRANT EXECUTE ON FUNCTION public.piinti_search_fuzzy(text, integer) TO anon, authenticated;

-- Barkod araması: kopya kayıtlar da taranır, ana ürüne çevrilir. Baştaki sıfırlar yok sayılır (UPC-A ve EAN-13).
CREATE OR REPLACE FUNCTION public.piinti_find_by_barcode(code text)
RETURNS TABLE(slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT r.slug::text
  FROM products p JOIN products r ON r.id = coalesce(p.canonical_id, p.id)
  WHERE p.barcode IN (code, ltrim(code, '0'), lpad(ltrim(code, '0'), 13, '0'), lpad(ltrim(code, '0'), 12, '0'),
                      lpad(ltrim(code, '0'), 14, '0'))
    AND coalesce(r.slug, '') <> ''
  ORDER BY r.store_count DESC NULLS LAST
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.piinti_find_by_barcode(text) TO anon, authenticated;
