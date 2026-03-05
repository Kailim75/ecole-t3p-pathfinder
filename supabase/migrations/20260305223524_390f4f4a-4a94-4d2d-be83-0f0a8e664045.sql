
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
BEGIN
  UPDATE public.document_generation_jobs
  SET
    status = p_status,
    output_path = p_output_path,
    error_code = p_error_code,
    error_message = p_error_message,
    finished_at = now(),
    updated_at = now()
  WHERE
    id = p_job_id
    AND org_id = public.get_user_org_id(auth.uid());
END;
$$;
