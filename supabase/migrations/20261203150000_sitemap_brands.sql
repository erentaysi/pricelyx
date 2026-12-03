-- Site haritasına yalnızca dolu marka sayfaları girer: en az p_min ürünü son 30 günde okunmuş, linkli fiyata sahip markalar.
-- (1-2 ürünlü sayfalar Google'da "zayıf içerik" sayılır; sayfa açık kalır ama noindex olur, bkz. app/marka/[slug]/page.tsx)
CREATE OR REPLACE FUNCTION public.sitemap_brands(p_min integer DEFAULT 3)
 RETURNS TABLE(name text, live_products integer)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT br.name, count(*)::int
  FROM brands br
  JOIN products p ON p.brand_id = br.id AND p.canonical_id IS NULL AND p.slug IS NOT NULL
  WHERE EXISTS (
    SELECT 1 FROM product_prices pp
    WHERE pp.product_id = p.id AND coalesce(pp.product_url, '') <> '' AND pp.updated_at > now() - interval '30 days'
  )
  GROUP BY br.id, br.name
  HAVING count(*) >= greatest(p_min, 1)
  ORDER BY br.name;
$$;

REVOKE ALL ON FUNCTION public.sitemap_brands(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sitemap_brands(integer) TO anon, authenticated, service_role;
