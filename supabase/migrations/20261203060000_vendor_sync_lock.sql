-- Aynı mağazanın aynı anda iki turu çalışmasın (zincir adımı tekrar denenince kopya oluşuyordu)
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS sync_lock_until timestamptz;
