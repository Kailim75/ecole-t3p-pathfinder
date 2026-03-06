
-- C) Update RLS on critical tables to require is_access_allowed()
-- We add new restrictive policies that enforce access checks on member-level operations

-- modules: update read policy
DROP POLICY IF EXISTS "modules_read" ON public.modules;
CREATE POLICY "modules_read" ON public.modules
  FOR SELECT TO authenticated
  USING (
    (org_id = get_user_org_id(auth.uid()))
    AND is_org_member(auth.uid(), org_id)
    AND is_access_allowed(auth.uid(), org_id)
  );

-- formation_modules: update read policy
DROP POLICY IF EXISTS "fm_read" ON public.formation_modules;
CREATE POLICY "fm_read" ON public.formation_modules
  FOR SELECT TO authenticated
  USING (
    (org_id = get_user_org_id(auth.uid()))
    AND is_org_member(auth.uid(), org_id)
    AND is_access_allowed(auth.uid(), org_id)
  );

-- formations: update read policy
DROP POLICY IF EXISTS "formations_read" ON public.formations;
CREATE POLICY "formations_read" ON public.formations
  FOR SELECT TO authenticated
  USING (
    (org_id = get_user_org_id(auth.uid()))
    AND is_org_member(auth.uid(), org_id)
    AND is_access_allowed(auth.uid(), org_id)
  );

-- enrollments: update read own policy
DROP POLICY IF EXISTS "enrollments_read_own" ON public.enrollments;
CREATE POLICY "enrollments_read_own" ON public.enrollments
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid())
    AND (org_id = get_user_org_id(auth.uid()))
    AND is_access_allowed(auth.uid(), org_id)
  );

-- module_lessons: update read policy
DROP POLICY IF EXISTS "ml_read_enrolled" ON public.module_lessons;
CREATE POLICY "ml_read_enrolled" ON public.module_lessons
  FOR SELECT TO authenticated
  USING (
    (org_id = get_user_org_id(auth.uid()))
    AND (is_published = true)
    AND is_access_allowed(auth.uid(), org_id)
    AND (EXISTS (
      SELECT 1 FROM formation_modules fm
      JOIN enrollments e ON e.formation_id = fm.formation_id
      WHERE e.id = get_active_enrollment_id() AND fm.module_id = module_lessons.module_id
    ))
  );

-- lesson_progress: update read/insert/update
DROP POLICY IF EXISTS "lp_read_own" ON public.lesson_progress;
CREATE POLICY "lp_read_own" ON public.lesson_progress
  FOR SELECT TO authenticated
  USING (
    (enrollment_id = get_active_enrollment_id())
    AND (org_id = get_user_org_id(auth.uid()))
    AND is_access_allowed(auth.uid(), org_id)
  );

DROP POLICY IF EXISTS "lp_insert_own" ON public.lesson_progress;
CREATE POLICY "lp_insert_own" ON public.lesson_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    (enrollment_id = get_active_enrollment_id())
    AND (org_id = get_user_org_id(auth.uid()))
    AND is_access_allowed(auth.uid(), org_id)
  );

DROP POLICY IF EXISTS "lp_update_own" ON public.lesson_progress;
CREATE POLICY "lp_update_own" ON public.lesson_progress
  FOR UPDATE TO authenticated
  USING (
    (enrollment_id = get_active_enrollment_id())
    AND (org_id = get_user_org_id(auth.uid()))
    AND is_access_allowed(auth.uid(), org_id)
  );

-- module_progress: update read/insert/update
DROP POLICY IF EXISTS "mp_read_own" ON public.module_progress;
CREATE POLICY "mp_read_own" ON public.module_progress
  FOR SELECT TO authenticated
  USING (
    (enrollment_id IN (SELECT id FROM enrollments WHERE user_id = auth.uid()))
    AND is_access_allowed(auth.uid(), COALESCE(org_id, get_user_org_id(auth.uid())))
  );

DROP POLICY IF EXISTS "mp_insert_own" ON public.module_progress;
CREATE POLICY "mp_insert_own" ON public.module_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    (enrollment_id IN (SELECT id FROM enrollments WHERE user_id = auth.uid()))
    AND is_access_allowed(auth.uid(), COALESCE(org_id, get_user_org_id(auth.uid())))
  );

DROP POLICY IF EXISTS "mp_update_own" ON public.module_progress;
CREATE POLICY "mp_update_own" ON public.module_progress
  FOR UPDATE TO authenticated
  USING (
    (enrollment_id IN (SELECT id FROM enrollments WHERE user_id = auth.uid()))
    AND is_access_allowed(auth.uid(), COALESCE(org_id, get_user_org_id(auth.uid())))
  );

-- documents: update user read policy
DROP POLICY IF EXISTS "Users can view own documents" ON public.documents;
CREATE POLICY "Users can view own documents" ON public.documents
  FOR SELECT TO authenticated
  USING (
    (auth.uid() = user_id)
    AND is_access_allowed(auth.uid(), COALESCE(org_id, get_user_org_id(auth.uid())))
  );
