
CREATE OR REPLACE FUNCTION public.retry_failed_document_jobs(
  p_context_type text,
  p_user_id uuid DEFAULT NULL,
  p_prospect_id uuid DEFAULT NULL,
  p_session_id uuid DEFAULT NULL
)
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
    status = 'queued',
    error_code = NULL,
    error_message = NULL,
    missing_fields = '[]'::jsonb,
    output_path = NULL,
    started_at = NULL,
    finished_at = NULL,
    retry_count = retry_count + 1,
    last_retry_at = now(),
    updated_at = now()
  WHERE
    org_id = public.get_user_org_id(auth.uid())
    AND status = 'failed'
    AND context_type = p_context_type
    AND (p_user_id IS NULL OR user_id = p_user_id)
    AND (p_prospect_id IS NULL OR prospect_id = p_prospect_id)
    AND (p_session_id IS NULL OR session_id = p_session_id);

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;
