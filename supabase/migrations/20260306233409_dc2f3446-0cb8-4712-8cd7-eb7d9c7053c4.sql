
-- Table module_assets: stores PDF (or other) assets per module
CREATE TABLE public.module_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  asset_type text NOT NULL DEFAULT 'course_pdf',
  title text NOT NULL,
  storage_path text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'published',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only one primary asset per module per type
CREATE UNIQUE INDEX uq_module_assets_primary 
  ON public.module_assets (org_id, module_id, asset_type) 
  WHERE is_primary = true;

CREATE INDEX idx_module_assets_org ON public.module_assets(org_id);
CREATE INDEX idx_module_assets_module ON public.module_assets(module_id);

-- RLS
ALTER TABLE public.module_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ma_read" ON public.module_assets
  FOR SELECT TO authenticated
  USING (
    org_id = get_user_org_id(auth.uid()) 
    AND is_org_member(auth.uid(), org_id) 
    AND is_access_allowed(auth.uid(), org_id)
  );

CREATE POLICY "ma_manage_admin" ON public.module_assets
  FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id))
  WITH CHECK (is_org_admin(auth.uid(), org_id));

CREATE POLICY "ma_super" ON public.module_assets
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER set_module_assets_updated_at
  BEFORE UPDATE ON public.module_assets
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Storage bucket for course PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('course-pdfs', 'course-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS policies for course-pdfs bucket (org-scoped)
-- Path format: org/{org_id}/modules/{module_code}/filename.pdf

CREATE POLICY "course_pdfs_read_member" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'course-pdfs'
    AND (storage.foldername(name))[1] = 'org'
    AND is_org_member(auth.uid(), (storage.foldername(name))[2]::uuid)
    AND is_access_allowed(auth.uid(), (storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "course_pdfs_write_admin" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'course-pdfs'
    AND (storage.foldername(name))[1] = 'org'
    AND is_org_admin(auth.uid(), (storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "course_pdfs_update_admin" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'course-pdfs'
    AND (storage.foldername(name))[1] = 'org'
    AND is_org_admin(auth.uid(), (storage.foldername(name))[2]::uuid)
  );

CREATE POLICY "course_pdfs_delete_admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'course-pdfs'
    AND (storage.foldername(name))[1] = 'org'
    AND is_org_admin(auth.uid(), (storage.foldername(name))[2]::uuid)
  );
