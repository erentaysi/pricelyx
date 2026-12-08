-- Ana sayfa "en yeni 500 kök ürün" sorgusu her seferinde 100 bin ürünü sıralıyordu (1,9 sn; anon sınırı 3 sn):
-- aşınca sayfa ürünsüz üretilip 1 saat öyle kalıyordu. Kısmi dizinle sıralama gerekmez (0,17 sn).
CREATE INDEX IF NOT EXISTS products_root_created_idx ON public.products (created_at DESC) WHERE canonical_id IS NULL;
