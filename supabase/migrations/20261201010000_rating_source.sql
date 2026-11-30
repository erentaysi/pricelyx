-- Ürün puanının hangi mağazadan geldiği. lib/ratings.ts kaynağı olmayan puanı göstermez;
-- ingest artık mağazanın verdiği puanı rating_source ile birlikte yazar.
-- Yalnızca kolon ekler, veriye dokunmaz. Tekrar çalıştırılabilir.
-- ÖNEMLİ: gece-isleri branch'i deploy edilmeden ÖNCE çalıştırılmalı (ingest bu kolona yazar).
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS rating_source text;
