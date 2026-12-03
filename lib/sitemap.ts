// Ürün site haritası parça boyutu. Veritabanı API'si (PostgREST) bir istekte en fazla 1.000 satır döner:
// daha büyük parça sessizce 1.000'de kesiliyordu. 1.000 URL ≈ 190 KB (Vercel yanıt sınırı 4,5 MB, Google 50.000 URL).
export const PRODUCT_SITEMAP_PAGE_SIZE = 1000;
