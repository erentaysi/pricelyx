CREATE EXTENSION IF NOT EXISTS pg_net;

-- Gece taramasının bir sonraki adımını veritabanı başlatır: Vercel kendini zincirleme çağırınca
-- birkaç adımdan sonra 508 INFINITE_LOOP_DETECTED veriyor.
CREATE OR REPLACE FUNCTION public.chain_http_get(url text, auth text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net
AS $$
BEGIN
  IF url NOT LIKE 'https://www.piinti.com/api/cron/%' THEN
    RAISE EXCEPTION 'izin verilmeyen adres';
  END IF;
  RETURN net.http_get(
    url := url,
    headers := jsonb_build_object('Authorization', auth),
    timeout_milliseconds := 60000
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.chain_http_status(request_id bigint)
RETURNS TABLE(status_code integer, error_msg text, done boolean)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, net
AS $$
  SELECT r.status_code, r.error_msg, true FROM net._http_response r WHERE r.id = request_id;
$$;

REVOKE ALL ON FUNCTION public.chain_http_get(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.chain_http_status(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chain_http_get(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.chain_http_status(bigint) TO service_role;
