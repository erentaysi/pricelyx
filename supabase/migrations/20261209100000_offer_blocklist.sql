-- Yanlış ürüne bağlanmış mağaza fiyatları (9 Aralık 2026 denetimi, docs/YOL-HARITASI-2027.md §1.2).
-- offer_blocklist: (mağaza, mağaza linki) bir daha bu ürüne bağlanmaz; lib/matching/price-writer.js yeni bağlamadan önce bakar.
CREATE TABLE IF NOT EXISTS public.offer_blocklist (
  vendor_id   integer NOT NULL,
  product_url text    NOT NULL,
  product_id  uuid    NOT NULL,
  reason      text    NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (vendor_id, product_url, product_id)
);
ALTER TABLE public.offer_blocklist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.offer_blocklist FROM anon, authenticated;

-- Ayrılacak 10 fiyat satırı: aksesuar seti, ikili paket, başka RAM/işletim sistemi, başka ürün (kağıt törpü,
-- kirpik kıvırıcı, farklı LED yıldız, tek başına saç kremi) ve Koçtaş pazar yeri satıcısının 1,4–2 milyon TL'lik nevresimleri.
CREATE TEMP TABLE _wrong(id uuid, reason text) ON COMMIT DROP;
INSERT INTO _wrong VALUES
  ('91dcf939-7b2d-448c-9333-6f38ce3fa413', 'aksesuar seti, makinenin kendisi değil'),
  ('20573f1e-6ed7-45e3-98a3-030777645276', '2li paket, tekli ürüne bağlanmış'),
  ('48d91135-6f6f-47c4-a3a8-34e51f0d1eb6', '16GB Windows model, 8GB FreeDOS ürüne bağlanmış'),
  ('8949fab0-5ea9-477e-a85c-d75202410a37', 'kirpik kıvırıcı, cımbız ürününe bağlanmış'),
  ('6052d581-3311-49b2-9c13-af186246ab1d', 'kağıt törpü, cımbız ürününe bağlanmış'),
  ('910b57a4-1f3f-4c27-a48d-6722a348147f', 'yalnız saç kremi, krem+serum setine bağlanmış'),
  ('ec91d634-ee8a-4e05-b748-06c6e6d5143f', 'farklı LED yıldız modeli'),
  ('75c4878d-fac2-4c3d-be7d-c27ba94095cf', 'saçma fiyat (1.461.685 TL nevresim)'),
  ('fd7d710b-2cb4-4471-927a-96795bdbf64b', 'saçma fiyat (1.540.695 TL nevresim)'),
  ('55946e79-801d-4387-b5e3-d85a35420ce0', 'saçma fiyat (2.014.755 TL pike takımı)');

CREATE TABLE IF NOT EXISTS archive.wrong_offers_20261209 AS
  SELECT pr.*, w.reason FROM public.product_prices pr JOIN _wrong w ON w.id = pr.id;

CREATE TABLE IF NOT EXISTS archive.wrong_offer_history_20261209 AS
  SELECT h.* FROM public.price_history h
  JOIN public.product_prices pr ON pr.product_id = h.product_id AND pr.vendor_id = h.vendor_id
  JOIN _wrong w ON w.id = pr.id;

INSERT INTO public.offer_blocklist (vendor_id, product_url, product_id, reason)
  SELECT pr.vendor_id, pr.product_url, pr.product_id, w.reason
  FROM public.product_prices pr JOIN _wrong w ON w.id = pr.id
ON CONFLICT DO NOTHING;

-- Silme (yedekten sonra): docs/sql/20261209_wrong_offers_delete.sql
