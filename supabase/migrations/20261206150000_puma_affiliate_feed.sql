-- Puma: ReklamAction Google Shopping feed'i (~13 bin beden satırı, ~3 bin ürün). Başlıklarda ürün kodu yok,
-- feed okuyucu item_group_id'deki stil kodunu (369863_03 → 36986303) başlığa ekler; Sportive/Sporthink/Ayakkabı
-- Dünyası'ndaki aynı Puma ürünleriyle barkod ya da bu kodla eşleşir.
-- Feed linki kişisel anahtar içerir: vendor_private.feed_url'e elle yazılır (git'e girmez).
INSERT INTO public.vendors (name, status, source_type, store_url, default_category_id, max_rounds, sync_offset)
SELECT 'Puma', 'approved', 'xml', 'https://tr.puma.com', (SELECT id FROM public.categories WHERE slug = 'spor-giyim-ekipman'), 2, 0
WHERE NOT EXISTS (SELECT 1 FROM public.vendors WHERE lower(name) = 'puma');
