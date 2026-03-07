
-- ==================== CERTIFICATES ====================

CREATE TABLE public.certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  user_id uuid NOT NULL,
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id),
  formation_id uuid NOT NULL REFERENCES public.formations(id),
  issued_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'issued',
  certificate_number text NOT NULL,
  pdf_path text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_certificates_org_user ON public.certificates(org_id, user_id);
CREATE INDEX idx_certificates_org_formation ON public.certificates(org_id, formation_id);
CREATE UNIQUE INDEX idx_certificates_org_number ON public.certificates(org_id, certificate_number);
CREATE UNIQUE INDEX idx_certificates_enrollment ON public.certificates(enrollment_id) WHERE status = 'issued';

CREATE TRIGGER set_certificates_updated_at
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

-- Learner sees own certificates
CREATE POLICY "cert_read_own" ON public.certificates
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Org admin sees org certificates
CREATE POLICY "cert_read_org_admin" ON public.certificates
  FOR SELECT TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id));

-- Insert only via RPC (security definer)
CREATE POLICY "cert_insert_rpc" ON public.certificates
  FOR INSERT TO authenticated
  WITH CHECK (false);

-- ==================== STORAGE BUCKET ====================

INSERT INTO storage.buckets (id, name, public)
VALUES ('certificates-pdfs', 'certificates-pdfs', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "cert_pdf_read_own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'certificates-pdfs' AND (storage.foldername(name))[3] = auth.uid()::text);

CREATE POLICY "cert_pdf_write_admin" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'certificates-pdfs' AND public.is_org_admin(auth.uid(), ((storage.foldername(name))[2])::uuid));

-- ==================== CERTIFICATE NUMBER SEQUENCE ====================

CREATE SEQUENCE IF NOT EXISTS public.certificate_seq START WITH 1;

-- ==================== CHECK & ISSUE CERTIFICATE RPC ====================

CREATE OR REPLACE FUNCTION public.check_and_issue_certificate(p_enrollment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_enrollment record;
  v_org_id uuid;
  v_existing_cert record;
  v_all_completed boolean;
  v_exam_passed boolean;
  v_cert_id uuid;
  v_cert_number text;
  v_year text;
BEGIN
  -- Get enrollment
  SELECT e.*, f.code as formation_code
  INTO v_enrollment
  FROM enrollments e
  JOIN formations f ON f.id = e.formation_id
  WHERE e.id = p_enrollment_id AND e.status = 'active';

  IF v_enrollment IS NULL THEN
    RAISE EXCEPTION 'Enrollment not found or inactive';
  END IF;

  v_org_id := v_enrollment.org_id;

  -- Auth check: must be the learner or org admin
  IF v_enrollment.user_id != v_user_id AND NOT is_org_admin(v_user_id, v_org_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Idempotent: check existing
  SELECT * INTO v_existing_cert
  FROM certificates
  WHERE enrollment_id = p_enrollment_id AND status = 'issued'
  LIMIT 1;

  IF v_existing_cert IS NOT NULL THEN
    RETURN jsonb_build_object(
      'already_issued', true,
      'certificate_id', v_existing_cert.id,
      'certificate_number', v_existing_cert.certificate_number
    );
  END IF;

  -- Condition A: All required modules completed
  SELECT NOT EXISTS (
    SELECT 1
    FROM formation_modules fm
    WHERE fm.formation_id = v_enrollment.formation_id
      AND fm.is_required = true
      AND NOT EXISTS (
        SELECT 1 FROM module_progress mp
        WHERE mp.enrollment_id = p_enrollment_id
          AND mp.module_id = fm.module_id
          AND mp.status = 'completed'
      )
  ) INTO v_all_completed;

  IF NOT v_all_completed THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'modules_incomplete');
  END IF;

  -- Condition B: Exam passed
  SELECT EXISTS (
    SELECT 1
    FROM exam_attempts ea
    JOIN exams ex ON ex.id = ea.exam_id
    WHERE ex.formation_id = v_enrollment.formation_id
      AND ex.org_id = v_org_id
      AND ea.user_id = v_enrollment.user_id
      AND ea.status = 'finished'
      AND ea.score >= ex.pass_score
  ) INTO v_exam_passed;

  IF NOT v_exam_passed THEN
    RETURN jsonb_build_object('eligible', false, 'reason', 'exam_not_passed');
  END IF;

  -- Generate certificate number
  v_year := to_char(now(), 'YYYY');
  v_cert_number := 'T3P-' || v_year || '-' || lpad(nextval('certificate_seq')::text, 6, '0');

  INSERT INTO certificates (org_id, user_id, enrollment_id, formation_id, certificate_number, status)
  VALUES (v_org_id, v_enrollment.user_id, p_enrollment_id, v_enrollment.formation_id, v_cert_number, 'issued')
  RETURNING id INTO v_cert_id;

  RETURN jsonb_build_object(
    'eligible', true,
    'issued', true,
    'certificate_id', v_cert_id,
    'certificate_number', v_cert_number
  );
END;
$$;

-- ==================== REVOKE CERTIFICATE RPC ====================

CREATE OR REPLACE FUNCTION public.revoke_certificate(p_certificate_id uuid, p_reason text DEFAULT 'manual')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cert record;
BEGIN
  SELECT * INTO v_cert FROM certificates WHERE id = p_certificate_id;
  IF v_cert IS NULL THEN RAISE EXCEPTION 'Certificate not found'; END IF;

  IF NOT is_org_admin(auth.uid(), v_cert.org_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE certificates
  SET status = 'revoked',
      metadata = metadata || jsonb_build_object('revoked_at', now(), 'revoked_by', auth.uid(), 'revoke_reason', p_reason),
      updated_at = now()
  WHERE id = p_certificate_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ==================== CREATE REMEDIATION QUIZ RPC ====================

CREATE OR REPLACE FUNCTION public.create_remediation_quiz(p_from_attempt_id uuid, p_count int DEFAULT 10)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_attempt record;
  v_org_id uuid;
  v_quiz_id uuid;
  v_module_id uuid;
  v_incorrect_qids uuid[];
  v_extra_qids uuid[];
  v_all_qids uuid[];
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  v_org_id := get_user_org_id(v_user_id);

  -- Get the attempt
  SELECT * INTO v_attempt FROM qcm_attempts WHERE id = p_from_attempt_id AND user_id = v_user_id;
  IF v_attempt IS NULL THEN RAISE EXCEPTION 'Attempt not found'; END IF;

  -- Get quiz module
  SELECT module_id INTO v_module_id FROM qcm_quizzes WHERE id = v_attempt.exam_id;

  -- Find incorrect question IDs from answers
  SELECT array_agg(q.id) INTO v_incorrect_qids
  FROM qcm_questions q
  WHERE q.id IN (
    SELECT (key)::uuid FROM jsonb_each(COALESCE(v_attempt.answers, '{}'::jsonb))
  )
  AND q.id NOT IN (
    SELECT (key)::uuid
    FROM jsonb_each(COALESCE(v_attempt.answers, '{}'::jsonb)) ans
    WHERE (
      SELECT array_agg(c.id ORDER BY c.id)
      FROM qcm_choices c
      WHERE c.question_id = (ans.key)::uuid AND c.is_correct = true
    ) = (
      SELECT array_agg(elem::uuid ORDER BY elem::uuid)
      FROM jsonb_array_elements_text(ans.value) elem
    )
  );

  v_incorrect_qids := COALESCE(v_incorrect_qids, ARRAY[]::uuid[]);

  -- Fill up with random questions from same module if needed
  IF array_length(v_incorrect_qids, 1) < p_count THEN
    SELECT array_agg(id) INTO v_extra_qids
    FROM (
      SELECT id FROM qcm_questions
      WHERE module_id = v_module_id AND status = 'active' AND id != ALL(v_incorrect_qids)
      ORDER BY random()
      LIMIT (p_count - COALESCE(array_length(v_incorrect_qids, 1), 0))
    ) sub;
    v_extra_qids := COALESCE(v_extra_qids, ARRAY[]::uuid[]);
  ELSE
    v_extra_qids := ARRAY[]::uuid[];
  END IF;

  v_all_qids := v_incorrect_qids || v_extra_qids;

  IF array_length(v_all_qids, 1) IS NULL OR array_length(v_all_qids, 1) = 0 THEN
    RAISE EXCEPTION 'No questions available for remediation';
  END IF;

  -- Create temporary quiz
  INSERT INTO qcm_quizzes (org_id, module_id, title, is_published, pass_score, max_attempts, remediation_for_user)
  VALUES (v_org_id, v_module_id, 'Remédiation', false, 70, 3, v_user_id)
  RETURNING id INTO v_quiz_id;

  -- Link questions
  INSERT INTO qcm_questions (id, org_id, module_id, quiz_id, prompt, explanation, status)
  SELECT q.id, q.org_id, q.module_id, v_quiz_id, q.prompt, q.explanation, q.status
  FROM qcm_questions q WHERE q.id = ANY(v_all_qids)
  ON CONFLICT (id) DO UPDATE SET quiz_id = v_quiz_id;

  RETURN v_quiz_id;
END;
$$;

-- Add remediation_for_user column to qcm_quizzes
ALTER TABLE public.qcm_quizzes ADD COLUMN IF NOT EXISTS remediation_for_user uuid;
