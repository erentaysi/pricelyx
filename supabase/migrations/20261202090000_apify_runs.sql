-- Apify run defteri: başlatılan her run kaydedilir; verisi siteye yazılana kadar "started" kalır.
-- Webhook gelmese ya da yarıda kesilse bile günlük kurtarma cron'u (/api/cron/apify-reconcile) kaldığı
-- yerden (next_offset) devam eder. Böylece parası ödenen veri kaybolmaz.
CREATE TABLE IF NOT EXISTS public.apify_runs (
  run_id      text PRIMARY KEY,
  vendor_id   int NOT NULL,
  kind        text NOT NULL DEFAULT 'refresh',
  status      text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'done', 'failed')),
  started_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  urls        int,
  items       int NOT NULL DEFAULT 0,
  updated     int NOT NULL DEFAULT 0,
  unmatched   int NOT NULL DEFAULT 0,
  rejected    int NOT NULL DEFAULT 0,
  ratings     int NOT NULL DEFAULT 0,
  next_offset int NOT NULL DEFAULT 0,
  cost_usd    numeric,
  note        text
);
CREATE INDEX IF NOT EXISTS apify_runs_open_idx ON public.apify_runs (started_at) WHERE status = 'started';
ALTER TABLE public.apify_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.apify_runs FROM anon, authenticated;
