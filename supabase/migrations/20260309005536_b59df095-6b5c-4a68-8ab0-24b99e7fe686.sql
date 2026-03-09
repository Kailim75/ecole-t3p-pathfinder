
-- ============================================================
-- 1. STATE MACHINE TRIGGER: enforce strict status transitions
-- ============================================================
CREATE OR REPLACE FUNCTION public.tg_checklist_state_machine()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- Learner transitions: pending→submitted, rejected→submitted
  -- Admin transitions: submitted→validated, submitted→rejected
  -- No other transitions allowed
  IF OLD.status = 'pending' AND NEW.status = 'submitted' THEN
    -- OK: learner submitting
    NULL;
  ELSIF OLD.status = 'rejected' AND NEW.status = 'submitted' THEN
    -- OK: learner re-submitting after rejection
    NEW.rejection_reason := NULL; -- clear old rejection
    NULL;
  ELSIF OLD.status = 'submitted' AND NEW.status = 'validated' THEN
    -- OK: admin validating
    NEW.validated_at := now();
    NULL;
  ELSIF OLD.status = 'submitted' AND NEW.status = 'rejected' THEN
    -- OK: admin rejecting
    IF NEW.rejection_reason IS NULL OR trim(NEW.rejection_reason) = '' THEN
      RAISE EXCEPTION 'rejection_reason is required when rejecting a document';
    END IF;
    NEW.validated_at := NULL;
    NEW.validated_by := NULL;
    NULL;
  ELSE
    RAISE EXCEPTION 'Invalid status transition: % → %', OLD.status, NEW.status;
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_checklist_state_machine ON public.learner_doc_checklist;
CREATE TRIGGER trg_checklist_state_machine
  BEFORE UPDATE ON public.learner_doc_checklist
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.tg_checklist_state_machine();

-- ============================================================
-- 2. HARDEN LEARNER RLS: only allow setting status to 'submitted'
--    and only touch allowed columns (status, storage_path, submitted_at)
-- ============================================================
DROP POLICY IF EXISTS "learners_submit_own_checklist" ON public.learner_doc_checklist;

CREATE POLICY "learners_submit_own_checklist"
ON public.learner_doc_checklist
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM enrollments e
    WHERE e.id = learner_doc_checklist.enrollment_id
      AND e.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM enrollments e
    WHERE e.id = learner_doc_checklist.enrollment_id
      AND e.user_id = auth.uid()
  )
  AND status = 'submitted'
  -- Learner cannot modify protected fields
  AND org_id = (SELECT ldc.org_id FROM learner_doc_checklist ldc WHERE ldc.id = learner_doc_checklist.id)
  AND enrollment_id = (SELECT ldc.enrollment_id FROM learner_doc_checklist ldc WHERE ldc.id = learner_doc_checklist.id)
  AND requirement_id = (SELECT ldc.requirement_id FROM learner_doc_checklist ldc WHERE ldc.id = learner_doc_checklist.id)
  AND validated_by IS NOT DISTINCT FROM (SELECT ldc.validated_by FROM learner_doc_checklist ldc WHERE ldc.id = learner_doc_checklist.id)
  AND validated_at IS NOT DISTINCT FROM (SELECT ldc.validated_at FROM learner_doc_checklist ldc WHERE ldc.id = learner_doc_checklist.id)
);

-- ============================================================
-- 3. ADMIN RPC: validate_checklist_item
-- ============================================================
CREATE OR REPLACE FUNCTION public.validate_checklist_item(p_item_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_item record;
BEGIN
  SELECT * INTO v_item FROM learner_doc_checklist WHERE id = p_item_id;
  IF v_item IS NULL THEN RAISE EXCEPTION 'Item not found'; END IF;
  IF NOT is_org_admin(auth.uid(), v_item.org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF v_item.status != 'submitted' THEN RAISE EXCEPTION 'Can only validate submitted items'; END IF;

  UPDATE learner_doc_checklist
  SET status = 'validated',
      validated_by = auth.uid(),
      validated_at = now(),
      updated_at = now()
  WHERE id = p_item_id;

  RETURN jsonb_build_object('ok', true, 'item_id', p_item_id, 'status', 'validated');
END;
$$;

-- ============================================================
-- 4. ADMIN RPC: reject_checklist_item
-- ============================================================
CREATE OR REPLACE FUNCTION public.reject_checklist_item(p_item_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_item record;
BEGIN
  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RAISE EXCEPTION 'Rejection reason is required';
  END IF;

  SELECT * INTO v_item FROM learner_doc_checklist WHERE id = p_item_id;
  IF v_item IS NULL THEN RAISE EXCEPTION 'Item not found'; END IF;
  IF NOT is_org_admin(auth.uid(), v_item.org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF v_item.status != 'submitted' THEN RAISE EXCEPTION 'Can only reject submitted items'; END IF;

  UPDATE learner_doc_checklist
  SET status = 'rejected',
      rejection_reason = p_reason,
      validated_by = NULL,
      validated_at = NULL,
      updated_at = now()
  WHERE id = p_item_id;

  RETURN jsonb_build_object('ok', true, 'item_id', p_item_id, 'status', 'rejected');
END;
$$;

-- ============================================================
-- 5. ADMIN RPC: get signed URL for submission file
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_submission_signed_url(p_item_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_item record;
  v_url text;
BEGIN
  SELECT * INTO v_item FROM learner_doc_checklist WHERE id = p_item_id;
  IF v_item IS NULL THEN RAISE EXCEPTION 'Item not found'; END IF;
  IF NOT is_org_admin(auth.uid(), v_item.org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF v_item.storage_path IS NULL THEN RAISE EXCEPTION 'No file uploaded'; END IF;

  -- Use direct string manipulation for simplicity since we know it's a supabase storage feature
  SELECT (storage.create_signed_url('submissions', v_item.storage_path, 300)).signed_url INTO v_url;
  
  RETURN jsonb_build_object('ok', true, 'signed_url', v_url);
END;
$$;

-- ============================================================
-- 6. BLOCKING CHECK FUNCTION: are all blocking docs validated?
-- ============================================================
CREATE OR REPLACE FUNCTION public.are_blocking_docs_validated(p_enrollment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM learner_doc_checklist ldc
    JOIN formation_doc_requirements fdr ON fdr.id = ldc.requirement_id
    WHERE ldc.enrollment_id = p_enrollment_id
      AND fdr.is_blocking = true
      AND ldc.status != 'validated'
  )
$$;

-- ============================================================
-- 7. FIX STORAGE: Replace global role-based admin policies with org-scoped
-- ============================================================
DROP POLICY IF EXISTS "Admins manage all submissions" ON storage.objects;
DROP POLICY IF EXISTS "Admins view all submissions in own org" ON storage.objects;
DROP POLICY IF EXISTS "Formateurs view all submissions" ON storage.objects;

-- Admin: full access to own org submissions
CREATE POLICY "Admins manage org submissions"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'submissions'
  AND (storage.foldername(name))[1] = 'org'
  AND (storage.foldername(name))[2] = (get_user_org_id(auth.uid()))::text
  AND (is_org_admin(auth.uid(), get_user_org_id(auth.uid())) OR has_role(auth.uid(), 'super_admin'::app_role))
)
WITH CHECK (
  bucket_id = 'submissions'
  AND (storage.foldername(name))[1] = 'org'
  AND (storage.foldername(name))[2] = (get_user_org_id(auth.uid()))::text
  AND (is_org_admin(auth.uid(), get_user_org_id(auth.uid())) OR has_role(auth.uid(), 'super_admin'::app_role))
);

-- Formateur: read-only access to own org submissions
CREATE POLICY "Formateurs view org submissions"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'submissions'
  AND (storage.foldername(name))[1] = 'org'
  AND (storage.foldername(name))[2] = (get_user_org_id(auth.uid()))::text
  AND has_org_role(auth.uid(), get_user_org_id(auth.uid()), 'org_trainer')
);