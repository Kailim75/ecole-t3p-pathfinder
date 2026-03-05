
CREATE OR REPLACE FUNCTION public.mark_stale_document_jobs(timeout_minutes int DEFAULT 15)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE public.document_generation_jobs
  SET
    status = 'failed',
    error_code = 'TIMEOUT',
    error_message = 'Délai dépassé (job bloqué)',
    finished_at = now(),
    updated_at = now()
  WHERE
    org_id = public.get_user_org_id(auth.uid())
    AND status IN ('queued','processing')
    AND updated_at < now() - make_interval(mins => timeout_minutes);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
