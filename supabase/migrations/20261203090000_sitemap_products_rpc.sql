-- Site haritası: mağaza linkli en az bir fiyatı olan ana ürünler (kopyalar ana ürüne yönlenir, listelenmez).
CREATE OR REPLACE FUNCTION public.sitemap_products(p_offset integer, p_limit integer)
RETURNS TABLE(slug text, lastmod timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.slug, coalesce(p.updated_at, p.created_at)
  FROM products p
  WHERE p.canonical_id IS NULL AND p.slug IS NOT NULL
    AND (EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id AND coalesce(pp.product_url, '') <> '')
      OR EXISTS (SELECT 1 FROM products c JOIN product_prices pp ON pp.product_id = c.id
                 WHERE c.canonical_id = p.id AND coalesce(pp.product_url, '') <> ''))
  ORDER BY p.id
  OFFSET greatest(p_offset, 0) LIMIT least(greatest(p_limit, 0), 10000);
$$;

CREATE OR REPLACE FUNCTION public.sitemap_products_count()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM products p
  WHERE p.canonical_id IS NULL AND p.slug IS NOT NULL
    AND (EXISTS (SELECT 1 FROM product_prices pp WHERE pp.product_id = p.id AND coalesce(pp.product_url, '') <> '')
      OR EXISTS (SELECT 1 FROM products c JOIN product_prices pp ON pp.product_id = c.id
                 WHERE c.canonical_id = p.id AND coalesce(pp.product_url, '') <> ''));
$$;

REVOKE ALL ON FUNCTION public.sitemap_products(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sitemap_products_count() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sitemap_products(integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.sitemap_products_count() TO service_role;
