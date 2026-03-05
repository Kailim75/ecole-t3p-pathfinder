
-- Storage RLS: org-prefixed path enforcement for private buckets

-- Drop existing storage policies to replace with org-aware ones
DO $$
BEGIN
  -- submissions bucket
  DROP POLICY IF EXISTS "Users can upload own submissions" ON storage.objects;
  DROP POLICY IF EXISTS "Users can view own submissions" ON storage.objects;
  DROP POLICY IF EXISTS "Admins can view all submissions" ON storage.objects;
  DROP POLICY IF EXISTS "Formateurs can view submissions" ON storage.objects;

  -- generated-docs bucket
  DROP POLICY IF EXISTS "Users can view own generated docs" ON storage.objects;
  DROP POLICY IF EXISTS "Admins can manage generated docs" ON storage.objects;
  DROP POLICY IF EXISTS "Service can insert generated docs" ON storage.objects;
END $$;

-- SUBMISSIONS: org-prefixed paths org/{org_id}/users/{user_id}/...
CREATE POLICY "Users upload own submissions org-scoped"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = 'org'
    AND (storage.foldername(name))[2] = public.get_user_org_id(auth.uid())::text
    AND (storage.foldername(name))[3] = 'users'
    AND (storage.foldername(name))[4] = auth.uid()::text
  );

CREATE POLICY "Users view own submissions org-scoped"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = 'org'
    AND (storage.foldername(name))[2] = public.get_user_org_id(auth.uid())::text
    AND (storage.foldername(name))[3] = 'users'
    AND (storage.foldername(name))[4] = auth.uid()::text
  );

CREATE POLICY "Admins view all submissions in own org"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'submissions'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
  );

CREATE POLICY "Formateurs view submissions in own org"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'submissions'
    AND public.has_role(auth.uid(), 'formateur'::public.app_role)
    AND (storage.foldername(name))[1] = 'org'
    AND (storage.foldername(name))[2] = public.get_user_org_id(auth.uid())::text
  );

-- GENERATED-DOCS: org-prefixed paths org/{org_id}/users/{user_id}/...
CREATE POLICY "Users view own generated docs org-scoped"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'generated-docs'
    AND (storage.foldername(name))[1] = 'org'
    AND (storage.foldername(name))[2] = public.get_user_org_id(auth.uid())::text
    AND (storage.foldername(name))[3] = 'users'
    AND (storage.foldername(name))[4] = auth.uid()::text
  );

CREATE POLICY "Admins manage all generated docs"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'generated-docs'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
  );
