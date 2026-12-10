-- telegram_deal_candidates 10 Aralık 2026'da yine zaman aşımına düştü (3 hata; ısınmış önbellekte bile 6 sn).
-- Sebep: price_history'nin tamamı (product_id, vendor_id) gruplanırken her satır için tabloya gidiliyordu (170 bin okuma).
-- Kapsayan dizinle yalnız dizin okunur: 176 bin -> 8 bin blok, 6 sn -> 0,3 sn. Sonuç aynıdır.
CREATE INDEX IF NOT EXISTS price_history_pair_recorded_idx
  ON public.price_history (product_id, vendor_id, recorded_at) INCLUDE (price);
