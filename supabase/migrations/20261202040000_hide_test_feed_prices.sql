-- Canlıya karışmış test feed verisi: 6 "mağaza" (N11 #12, Teknomarket #17, teknomarket2 #18, tecnomarkt #19,
-- Kanz #21, testmagazası #22) aynı 3 ürüne aynı fiyatla, var olmayan testmagazasi.com linkleriyle bağlıydı
-- (localhost test_feed.xml ile 2026-07-15'te yazılmış). Ürünler sitede "6 mağazada" görünüyordu.
-- Silinmez: linkleri boşaltılır, sitedeki "mağaza linki olmayan fiyat gösterilmez" kuralı bunları gizler.
-- Geri alma: UPDATE product_prices SET product_url = 'https://testmagazasi.com/' || ... (eski linkler aşağıda)
--   maclaren-araba, sleepy-5-beden, prima-4-beden  →  https://testmagazasi.com/<slug>
UPDATE public.product_prices
SET product_url = ''
WHERE vendor_id IN (12, 17, 18, 19, 21, 22)
  AND product_url LIKE 'https://testmagazasi.com/%';
