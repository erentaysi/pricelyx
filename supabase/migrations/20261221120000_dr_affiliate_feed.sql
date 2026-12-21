-- D&R: ReklamAction Google Shopping feed'i (~320 MB, ~160 bin ürün; çoğu kitap, ~1.600 elektronik).
-- Vercel'e sığmaz ve ürün açmamalı: GitHub Actions'ta scripts/feeds/barcode-feed.mjs okur, yalnızca barkodu
-- sitede fiyatı olan bir ürünle aynı olan satırları yazar (21 Ara ölçümü: 69 elektronik ürün).
-- Feed linki kişisel anahtar içerir: vendor_private.feed_url'e elle yazılır (git'e girmez).
INSERT INTO public.vendors (name, status, source_type, store_url)
SELECT 'D&R', 'approved', 'xml_external', 'https://www.dr.com.tr'
WHERE NOT EXISTS (SELECT 1 FROM public.vendors WHERE name = 'D&R');
