-- Koçtaş: ReklamAction Google Shopping feed'i (1,6 GB, ~1,27 milyon ürün, barkodsuz; çoğu pazaryeri satıcısı).
-- Vercel'in süre/bellek sınırına sığmaz: GitHub Actions'ta scripts/feeds/koctas.mjs okur ve yalnızca
-- adı sitedeki bir ürünle birebir aynı olan satırları yazar. 'xml_external' türü Vercel cron'unun dışında kalır.
ALTER TABLE public.vendors DROP CONSTRAINT IF EXISTS vendors_source_type_check;
ALTER TABLE public.vendors ADD CONSTRAINT vendors_source_type_check CHECK (source_type IN ('xml', 'shopify', 'sitemap', 'xml_external'));

INSERT INTO public.vendors (name, status, source_type, store_url)
SELECT 'Koçtaş', 'approved', 'xml_external', 'https://www.koctas.com.tr'
WHERE NOT EXISTS (SELECT 1 FROM public.vendors WHERE name = 'Koçtaş');
-- Feed linki kişisel anahtar içerir: vendor_private.feed_url'e elle yazılır (git'e girmez).
