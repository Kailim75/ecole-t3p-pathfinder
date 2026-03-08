
-- ============================================================
-- P0: Fix cross-org RLS — scope admin policies to org_id
-- P1: Create get_user_qcm_errors RPC
-- ============================================================

-- === BATCH 1: Tables WITH org_id ===

-- 1. cohorts
DROP POLICY IF EXISTS "Admins can manage cohorts" ON public.cohorts;
CREATE POLICY "Admins can manage cohorts" ON public.cohorts FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 2. courses
DROP POLICY IF EXISTS "Admins can manage courses" ON public.courses;
CREATE POLICY "Admins can manage courses" ON public.courses FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 3. documents
DROP POLICY IF EXISTS "Admins can manage documents" ON public.documents;
CREATE POLICY "Admins can manage documents" ON public.documents FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 4. evaluation_forms
DROP POLICY IF EXISTS "Admins can manage evaluation_forms" ON public.evaluation_forms;
CREATE POLICY "Admins can manage evaluation_forms" ON public.evaluation_forms FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 5. evaluation_responses
DROP POLICY IF EXISTS "Admins can manage responses" ON public.evaluation_responses;
CREATE POLICY "Admins can manage responses" ON public.evaluation_responses FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 6. exercises
DROP POLICY IF EXISTS "Admins can manage exercises" ON public.exercises;
CREATE POLICY "Admins can manage exercises" ON public.exercises FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 7. positionnement_tests
DROP POLICY IF EXISTS "Admins can manage positionnement_tests" ON public.positionnement_tests;
CREATE POLICY "Admins can manage positionnement_tests" ON public.positionnement_tests FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 8. qcm_questions
DROP POLICY IF EXISTS "Admins can manage questions" ON public.qcm_questions;
CREATE POLICY "Admins can manage questions" ON public.qcm_questions FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- 9. training_sessions
DROP POLICY IF EXISTS "Admins can manage training_sessions" ON public.training_sessions;
CREATE POLICY "Admins can manage training_sessions" ON public.training_sessions FOR ALL TO authenticated
USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role))
WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- === BATCH 2: Tables WITHOUT org_id (join-based) ===

-- 10. attendance_records (via session → training_sessions.org_id)
DROP POLICY IF EXISTS "Admins can manage attendance" ON public.attendance_records;
CREATE POLICY "Admins can manage attendance" ON public.attendance_records FOR ALL TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM training_sessions ts
    WHERE ts.id = attendance_records.session_id
    AND is_org_admin(auth.uid(), ts.org_id)
  )
);

-- 11. attendance_audit_log (via attendance_records → training_sessions)
DROP POLICY IF EXISTS "Admins can manage attendance_audit" ON public.attendance_audit_log;
CREATE POLICY "Admins can manage attendance_audit" ON public.attendance_audit_log FOR ALL TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM attendance_records ar
    JOIN training_sessions ts ON ts.id = ar.session_id
    WHERE ar.id = attendance_audit_log.attendance_record_id
    AND is_org_admin(auth.uid(), ts.org_id)
  )
);

-- 12. cohort_members (via cohort → cohorts.org_id)
DROP POLICY IF EXISTS "Admins can manage cohort members" ON public.cohort_members;
CREATE POLICY "Admins can manage cohort members" ON public.cohort_members FOR ALL TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM cohorts c
    WHERE c.id = cohort_members.cohort_id
    AND is_org_admin(auth.uid(), c.org_id)
  )
);

-- 13. document_audit_log (via document → documents.org_id)
DROP POLICY IF EXISTS "Admins can manage audit_log" ON public.document_audit_log;
CREATE POLICY "Admins can manage audit_log" ON public.document_audit_log FOR ALL TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_audit_log.document_id
    AND is_org_admin(auth.uid(), d.org_id)
  )
);

-- 14. document_sign_requests (via document → documents.org_id)
DROP POLICY IF EXISTS "Admins can manage sign_requests" ON public.document_sign_requests;
CREATE POLICY "Admins can manage sign_requests" ON public.document_sign_requests FOR ALL TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM documents d
    WHERE d.id = document_sign_requests.document_id
    AND is_org_admin(auth.uid(), d.org_id)
  )
);

-- === BATCH 3: Cross-org admin SELECT/UPDATE on user-scoped tables ===

-- exercise_submissions SELECT
DROP POLICY IF EXISTS "Formateurs and admins can view all submissions" ON public.exercise_submissions;
CREATE POLICY "Formateurs and admins can view all submissions" ON public.exercise_submissions FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM exercises ex
    WHERE ex.id = exercise_submissions.exercise_id
    AND (is_org_admin(auth.uid(), ex.org_id) OR has_org_role(auth.uid(), ex.org_id, 'formateur'))
  )
);

-- exercise_submissions UPDATE
DROP POLICY IF EXISTS "Formateurs can update submissions" ON public.exercise_submissions;
CREATE POLICY "Formateurs can update submissions" ON public.exercise_submissions FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM exercises ex
    WHERE ex.id = exercise_submissions.exercise_id
    AND (is_org_admin(auth.uid(), ex.org_id) OR has_org_role(auth.uid(), ex.org_id, 'formateur'))
  )
);

-- qcm_attempts SELECT (admin/formateur)
DROP POLICY IF EXISTS "Formateurs and admins can view all attempts" ON public.qcm_attempts;
CREATE POLICY "Formateurs and admins can view all attempts" ON public.qcm_attempts FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM qcm_quizzes q
    WHERE q.id = qcm_attempts.exam_id
    AND (is_org_admin(auth.uid(), q.org_id) OR has_org_role(auth.uid(), q.org_id, 'formateur'))
  )
);

-- course_progress SELECT (legacy)
DROP POLICY IF EXISTS "Formateurs and admins can view all progress" ON public.course_progress;
CREATE POLICY "Formateurs and admins can view all progress" ON public.course_progress FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM courses c
    WHERE c.id = course_progress.course_id
    AND (is_org_admin(auth.uid(), c.org_id) OR has_org_role(auth.uid(), c.org_id, 'formateur'))
  )
);

-- profiles UPDATE admin
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.user_id = profiles.user_id
    AND is_org_admin(auth.uid(), om.org_id)
  )
);

-- profiles INSERT admin
DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
CREATE POLICY "Admins can insert profiles" ON public.profiles FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  OR has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.user_id = profiles.user_id
    AND is_org_admin(auth.uid(), om.org_id)
  )
);

-- user_roles SELECT
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
CREATE POLICY "Admins can view all roles" ON public.user_roles FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  OR has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.user_id = user_roles.user_id
    AND is_org_admin(auth.uid(), om.org_id)
  )
);

-- user_roles DELETE
DROP POLICY IF EXISTS "Admins can delete roles" ON public.user_roles;
CREATE POLICY "Admins can delete roles" ON public.user_roles FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'super_admin'::app_role)
  OR EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.user_id = user_roles.user_id
    AND is_org_admin(auth.uid(), om.org_id)
  )
);

-- === BATCH 4: RPC get_user_qcm_errors ===

CREATE OR REPLACE FUNCTION public.get_user_qcm_errors(
  p_mode text DEFAULT 'all',
  p_limit int DEFAULT 100
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_result jsonb;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_mode = 'flagged' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb)
    INTO v_result
    FROM (
      SELECT
        q.id as question_id,
        COALESCE(q.prompt, q.question) as prompt,
        q.explanation,
        q.module_id,
        m.title as module_title,
        (SELECT jsonb_agg(jsonb_build_object(
          'id', c.id, 'label', c.label, 'order_index', c.order_index
        ) ORDER BY c.order_index) FROM qcm_choices c WHERE c.question_id = q.id) as choices,
        (SELECT jsonb_agg(c.id ORDER BY c.id) FROM qcm_choices c WHERE c.question_id = q.id AND c.is_correct = true) as correct_choice_ids,
        '[]'::jsonb as selected_choice_ids
      FROM question_flags qf
      JOIN qcm_questions q ON q.id = qf.question_id
      LEFT JOIN modules m ON m.id = q.module_id
      WHERE qf.user_id = v_user_id
      LIMIT p_limit
    ) r;
    RETURN v_result;
  END IF;

  WITH target_attempts AS (
    SELECT qa.id, qa.answers, qa.completed_at
    FROM qcm_attempts qa
    WHERE qa.user_id = v_user_id AND qa.completed_at IS NOT NULL
    AND CASE WHEN p_mode = 'last' THEN qa.id = (
      SELECT qa2.id FROM qcm_attempts qa2
      WHERE qa2.user_id = v_user_id AND qa2.completed_at IS NOT NULL
      ORDER BY qa2.completed_at DESC LIMIT 1
    ) ELSE true END
  ),
  expanded AS (
    SELECT
      ta.id as attempt_id,
      ta.completed_at as finished_at,
      (kv.key)::uuid as question_id,
      kv.value as user_answer
    FROM target_attempts ta,
    LATERAL jsonb_each(COALESCE(ta.answers, '{}'::jsonb)) kv
  ),
  with_correct AS (
    SELECT
      e.attempt_id, e.finished_at, e.question_id, e.user_answer,
      (SELECT array_agg(cc.id ORDER BY cc.id) FROM qcm_choices cc WHERE cc.question_id = e.question_id AND cc.is_correct = true) as correct_ids,
      (SELECT array_agg(elem::uuid ORDER BY elem::uuid) FROM jsonb_array_elements_text(e.user_answer) elem) as user_ids
    FROM expanded e
  ),
  wrong_only AS (
    SELECT DISTINCT ON (question_id) *
    FROM with_correct
    WHERE correct_ids IS DISTINCT FROM user_ids
    ORDER BY question_id, finished_at DESC
  )
  SELECT COALESCE(jsonb_agg(row_to_json(r)), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      wo.question_id,
      COALESCE(q.prompt, q.question) as prompt,
      q.explanation,
      q.module_id,
      m.title as module_title,
      wo.attempt_id,
      wo.finished_at,
      (SELECT jsonb_agg(jsonb_build_object(
        'id', c.id, 'label', c.label, 'order_index', c.order_index
      ) ORDER BY c.order_index) FROM qcm_choices c WHERE c.question_id = q.id) as choices,
      (SELECT jsonb_agg(c.id ORDER BY c.id) FROM qcm_choices c WHERE c.question_id = q.id AND c.is_correct = true) as correct_choice_ids,
      to_jsonb(wo.user_ids) as selected_choice_ids
    FROM wrong_only wo
    JOIN qcm_questions q ON q.id = wo.question_id
    LEFT JOIN modules m ON m.id = q.module_id
    ORDER BY wo.finished_at DESC
    LIMIT p_limit
  ) r;

  RETURN v_result;
END;
$$;
