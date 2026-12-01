-- alert-service bu kolonları okuyor/yazıyor ama canlı tabloda yoktu
-- (tetiklenen alarmı işaretleyen UPDATE last_triggered_at yüzünden hata verirdi).
-- Yalnızca kolon ekler; mevcut 17 alarm 'target_price' tipinde kalır. Tekrar çalıştırılabilir.
ALTER TABLE public.price_alerts
  ADD COLUMN IF NOT EXISTS alert_type text NOT NULL DEFAULT 'target_price',
  ADD COLUMN IF NOT EXISTS percentage_threshold numeric,
  ADD COLUMN IF NOT EXISTS last_triggered_at timestamptz;
