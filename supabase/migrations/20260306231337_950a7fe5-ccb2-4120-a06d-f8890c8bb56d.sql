
-- ============================================================
-- P0-1: SECURE user_roles INSERT (prevent super_admin escalation)
-- ============================================================

-- Drop unsafe INSERT policy
DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;

-- Recreate with WITH CHECK blocking super_admin escalation
CREATE POLICY "Admins can insert roles (secured)" ON public.user_roles
FOR INSERT TO authenticated
WITH CHECK (
  CASE
    WHEN has_role(auth.uid(), 'super_admin'::app_role) THEN true
    WHEN has_role(auth.uid(), 'admin'::app_role) THEN (role != 'super_admin'::app_role)
    ELSE false
  END
);

-- Also secure UPDATE (currently no WITH CHECK)
DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;

CREATE POLICY "Admins can update roles (secured)" ON public.user_roles
FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (
  CASE
    WHEN has_role(auth.uid(), 'super_admin'::app_role) THEN true
    WHEN has_role(auth.uid(), 'admin'::app_role) THEN (role != 'super_admin'::app_role)
    ELSE false
  END
);

-- ============================================================
-- P0-2: CLEAN generated-docs storage policies (remove legacy)
-- ============================================================

DROP POLICY IF EXISTS "Admins can manage generated-docs" ON storage.objects;
DROP POLICY IF EXISTS "Admins manage all generated docs" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own generated-docs" ON storage.objects;
DROP POLICY IF EXISTS "Users view own generated docs org-scoped" ON storage.objects;

-- Replace read with super_admin support
DROP POLICY IF EXISTS "generated-docs read org scoped" ON storage.objects;
CREATE POLICY "generated-docs read org scoped" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'generated-docs'
  AND (
    has_role(auth.uid(), 'super_admin'::app_role)
    OR (
      (storage.foldername(name))[1] = 'org'
      AND (storage.foldername(name))[2]::uuid = get_user_org_id(auth.uid())
      AND (
        is_org_admin(auth.uid(), (storage.foldername(name))[2]::uuid)
        OR (storage.foldername(name))[4]::uuid = auth.uid()
      )
    )
  )
);

-- ============================================================
-- P0-4: SECURE profiles RLS (prevent cross-org read)
-- ============================================================

DROP POLICY IF EXISTS "Admins and formateurs can view all profiles" ON public.profiles;

CREATE POLICY "Org members can view org profiles" ON public.profiles
FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  OR has_role(auth.uid(), 'super_admin'::app_role)
  OR (
    (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'formateur'::app_role))
    AND EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.user_id = profiles.user_id
        AND om.org_id = get_user_org_id(auth.uid())
    )
  )
);
