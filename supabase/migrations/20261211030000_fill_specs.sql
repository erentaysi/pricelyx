-- Teknik özellik (yol haritası 1.4): mağaza feed'inden/sayfasından okunan özellikler ana ürüne yazılır.
-- Yalnız özelliği boş olan ana ürün doldurulur; var olan değerin üzerine yazılmaz.
CREATE OR REPLACE FUNCTION public.piinti_fill_specs(pid uuid, s jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  UPDATE products r SET specs = s
  FROM products p
  WHERE p.id = pid AND r.id = coalesce(p.canonical_id, p.id)
    AND (r.specs IS NULL OR r.specs = '{}'::jsonb OR jsonb_typeof(r.specs) <> 'object')
    AND jsonb_typeof(s) = 'object' AND s <> '{}'::jsonb
$$;
REVOKE ALL ON FUNCTION public.piinti_fill_specs(uuid, jsonb) FROM PUBLIC, anon, authenticated;
