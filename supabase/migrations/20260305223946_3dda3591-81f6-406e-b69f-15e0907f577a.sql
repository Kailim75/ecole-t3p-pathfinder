
-- SELECT
DROP POLICY IF EXISTS "generated-docs read org scoped" ON storage.objects;
CREATE POLICY "generated-docs read org scoped"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'generated-docs'
  AND (storage.foldername(name))[1] = 'org'
  AND ((storage.foldername(name))[2])::uuid = public.get_user_org_id(auth.uid())
  AND (
    public.is_org_admin(auth.uid(), ((storage.foldername(name))[2])::uuid)
    OR ((storage.foldername(name))[4])::uuid = auth.uid()
  )
);

-- INSERT
DROP POLICY IF EXISTS "generated-docs insert org scoped" ON storage.objects;
CREATE POLICY "generated-docs insert org scoped"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'generated-docs'
  AND (storage.foldername(name))[1] = 'org'
  AND ((storage.foldername(name))[2])::uuid = public.get_user_org_id(auth.uid())
  AND (storage.foldername(name))[3] = 'users'
  AND (
    public.is_org_admin(auth.uid(), ((storage.foldername(name))[2])::uuid)
    OR ((storage.foldername(name))[4])::uuid = auth.uid()
  )
);

-- UPDATE (upsert)
DROP POLICY IF EXISTS "generated-docs update org scoped" ON storage.objects;
CREATE POLICY "generated-docs update org scoped"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'generated-docs'
  AND (storage.foldername(name))[1] = 'org'
  AND ((storage.foldername(name))[2])::uuid = public.get_user_org_id(auth.uid())
  AND (
    public.is_org_admin(auth.uid(), ((storage.foldername(name))[2])::uuid)
    OR ((storage.foldername(name))[4])::uuid = auth.uid()
  )
)
WITH CHECK (
  bucket_id = 'generated-docs'
  AND (storage.foldername(name))[1] = 'org'
  AND ((storage.foldername(name))[2])::uuid = public.get_user_org_id(auth.uid())
);
