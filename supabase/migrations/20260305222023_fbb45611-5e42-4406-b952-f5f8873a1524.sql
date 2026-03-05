
-- Add category and created_by to document_templates
ALTER TABLE public.document_templates
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'autre',
  ADD COLUMN IF NOT EXISTS created_by uuid;

-- Create document_generation_jobs
CREATE TABLE public.document_generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  user_id uuid,
  template_id uuid NOT NULL REFERENCES public.document_templates(id),
  context_type text NOT NULL DEFAULT 'manual',
  context_ids jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued',
  error_code text,
  error_message text,
  missing_fields jsonb,
  output_path text,
  payload jsonb DEFAULT '{}'::jsonb,
  force_generate boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_generation_jobs ENABLE ROW LEVEL SECURITY;

-- RLS for document_generation_jobs
CREATE POLICY "Org admins can manage own jobs"
  ON public.document_generation_jobs FOR ALL
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Users can view own jobs"
  ON public.document_generation_jobs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Super admins can manage all jobs"
  ON public.document_generation_jobs FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- Create document_generation_logs
CREATE TABLE public.document_generation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  job_id uuid REFERENCES public.document_generation_jobs(id),
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_generation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can view own logs"
  ON public.document_generation_logs FOR SELECT
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Org admins can insert own logs"
  ON public.document_generation_logs FOR INSERT
  WITH CHECK (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Super admins can manage all logs"
  ON public.document_generation_logs FOR ALL
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- Trigger for updated_at on jobs
CREATE TRIGGER update_generation_jobs_updated_at
  BEFORE UPDATE ON public.document_generation_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
