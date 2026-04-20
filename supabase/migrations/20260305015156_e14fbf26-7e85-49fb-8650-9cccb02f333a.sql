
-- =============================================
-- SPRINT 5: Document Management System
-- =============================================

-- A) Document Templates
CREATE TABLE IF NOT EXISTS public.document_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  engine text NOT NULL DEFAULT 'html',
  html_body text NOT NULL DEFAULT '',
  css text,
  variables_schema jsonb NOT NULL DEFAULT '[]',
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage document_templates" ON public.document_templates FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view published templates" ON public.document_templates FOR SELECT USING (status = 'published');

-- B) Generated Documents
CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.document_templates(id),
  user_id uuid NOT NULL,
  cohort_id uuid REFERENCES public.cohorts(id),
  formation_type public.formation_type,
  status text NOT NULL DEFAULT 'draft',
  payload jsonb NOT NULL DEFAULT '{}',
  storage_path text,
  file_name text,
  mime_type text NOT NULL DEFAULT 'application/pdf',
  generated_at timestamptz,
  sent_at timestamptz,
  viewed_at timestamptz,
  signed_at timestamptz,
  created_by uuid,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage documents" ON public.documents FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own documents" ON public.documents FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own doc viewed" ON public.documents FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Formateurs can view cohort documents" ON public.documents FOR SELECT USING (
  public.has_role(auth.uid(), 'formateur'::app_role) AND (
    cohort_id IN (SELECT cohort_id FROM public.cohort_members WHERE user_id = auth.uid() AND role_in_cohort = 'trainer')
  )
);

CREATE INDEX idx_documents_user ON public.documents(user_id);
CREATE INDEX idx_documents_template ON public.documents(template_id);
CREATE INDEX idx_documents_status ON public.documents(status);

-- C) Document Audit Log
CREATE TABLE IF NOT EXISTS public.document_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL,
  action text NOT NULL,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage audit_log" ON public.document_audit_log FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own doc logs" ON public.document_audit_log FOR SELECT USING (
  document_id IN (SELECT id FROM public.documents WHERE user_id = auth.uid())
);
CREATE POLICY "Users can insert own doc logs" ON public.document_audit_log FOR INSERT WITH CHECK (auth.uid() = actor_id);
CREATE POLICY "Formateurs can view cohort doc logs" ON public.document_audit_log FOR SELECT USING (
  public.has_role(auth.uid(), 'formateur'::app_role)
);

CREATE INDEX idx_audit_log_document ON public.document_audit_log(document_id);

-- D) Document Sign Requests (optional, ready for future)
CREATE TABLE IF NOT EXISTS public.document_sign_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  signer_user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  signed_proof_storage_path text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.document_sign_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage sign_requests" ON public.document_sign_requests FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can view own sign_requests" ON public.document_sign_requests FOR SELECT USING (auth.uid() = signer_user_id);
CREATE POLICY "Users can update own sign_requests" ON public.document_sign_requests FOR UPDATE USING (auth.uid() = signer_user_id);

-- E) Private storage bucket for generated documents
INSERT INTO storage.buckets (id, name, public) VALUES ('generated-docs', 'generated-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: admin full, users can read own path
CREATE POLICY "Admins can manage generated-docs" ON storage.objects FOR ALL USING (bucket_id = 'generated-docs' AND public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can read own generated-docs" ON storage.objects FOR SELECT USING (bucket_id = 'generated-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
