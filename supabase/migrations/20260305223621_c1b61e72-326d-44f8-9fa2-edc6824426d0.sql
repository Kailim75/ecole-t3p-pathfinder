
CREATE OR REPLACE FUNCTION public.finalize_document_job(
  p_job_id uuid,
  p_output_path text,
  p_status text DEFAULT 'generated',
  p_error_code text DEFAULT NULL,
  p_error_message text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org uuid;
  v_user uuid;
BEGIN
  SELECT org_id, user_id
    INTO v_org, v_user
  FROM public.document_generation_jobs
  WHERE id = p_job_id;

  IF v_org IS NULL THEN
    RAISE EXCEPTION 'Job not found';
  END IF;

  -- autorisation : admin org ou propriétaire du job
  IF NOT (public.is_org_admin(auth.uid(), v_org) OR v_user = auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.document_generation_jobs
  SET
    status = p_status,
    output_path = p_output_path,
    error_code = p_error_code,
    error_message = p_error_message,
    finished_at = CASE WHEN p_status IN ('generated','failed') THEN now() ELSE finished_at END,
    updated_at = now()
  WHERE id = p_job_id
    AND org_id = public.get_user_org_id(auth.uid());
END;
$$;
