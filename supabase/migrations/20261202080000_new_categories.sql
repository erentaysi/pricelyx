-- Kulaklık, akıllı saat ve tablet ayrı kategori (Elektronik altında). Önceden hepsi "Elektronik" genel kovasındaydı;
-- benzer ürünlerde kulaklığın yanında laptop çıkıyordu. Ürünlerin yeni kategorileri lib/categories/classify.js ile atanır.
-- Yalnızca ekler; tekrar çalıştırılabilir.
INSERT INTO public.categories (name, slug, parent_id)
SELECT v.name, v.slug, 6 FROM (VALUES
  ('Kulaklık', 'kulaklik'),
  ('Akıllı Saat & Bileklik', 'akilli-saat-bileklik'),
  ('Tablet', 'tablet')
) AS v(name, slug)
WHERE NOT EXISTS (SELECT 1 FROM public.categories c WHERE c.slug = v.slug);

-- Toplu yeniden kategorilemeden önceki durum (geri almak için: UPDATE products p SET category_id = b.category_id FROM ... b WHERE p.id = b.id)
CREATE TABLE IF NOT EXISTS public.products_category_bak_20261202 AS
  SELECT id, category_id FROM public.products;
ALTER TABLE public.products_category_bak_20261202 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.products_category_bak_20261202 FROM anon, authenticated;
