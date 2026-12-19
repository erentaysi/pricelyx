-- Ürün kartı özetleri (en ucuz fiyat, mağaza sayısı) artık veritabanı zamanlayıcısıyla yenilenir.
-- Önceden sync-xml API üzerinden çağırıyordu; 17 Aralık 2026'dan beri API'nin 8 sn sınırına takılıp 500 dönüyordu
-- ve 8.598 ürünün özeti eski kalmıştı. Saatler (UTC) mağaza turlarından (03:00, 15:00) öncedir.
select cron.schedule('refresh-product-offers', '10 2,14 * * *', 'SELECT public.refresh_all_product_offers()');
