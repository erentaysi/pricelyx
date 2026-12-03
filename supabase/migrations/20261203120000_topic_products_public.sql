-- Rehber sayfaları ISR ile üretilir ve ürün sayfaları gibi anon istemciyle okur
-- (servis istemcisi no-store fetch kullandığı için statik üretimi bozuyordu).
-- Fonksiyon yalnızca zaten herkese açık ürün/fiyat bilgisini döndürür.
GRANT EXECUTE ON FUNCTION public.topic_products(text[], text[], integer) TO anon, authenticated;
