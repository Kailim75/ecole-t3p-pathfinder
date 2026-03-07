
-- S3-0: Add lms_strict_mode to organizations
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS lms_strict_mode boolean NOT NULL DEFAULT false;

-- S3-3: Audit content access table
CREATE TABLE public.audit_content_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id),
  user_id uuid NOT NULL,
  module_id uuid REFERENCES public.modules(id),
  asset_id uuid REFERENCES public.module_assets(id),
  action text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  ip_address text
);

ALTER TABLE public.audit_content_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aca_own_read" ON public.audit_content_access FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "aca_admin_read" ON public.audit_content_access FOR SELECT TO authenticated
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "aca_insert" ON public.audit_content_access FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND org_id = get_user_org_id(auth.uid()));

CREATE POLICY "aca_super" ON public.audit_content_access FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- S3-0: RPC to start a QCM attempt with max_attempts enforcement
CREATE OR REPLACE FUNCTION public.start_qcm_attempt(p_quiz_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_max_attempts int;
  v_current_count int;
  v_org_id uuid;
  v_attempt_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  v_org_id := get_user_org_id(v_user_id);

  SELECT max_attempts INTO v_max_attempts
  FROM qcm_quizzes
  WHERE id = p_quiz_id AND is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz non trouvé ou non publié';
  END IF;

  SELECT count(*) INTO v_current_count
  FROM qcm_attempts
  WHERE exam_id = p_quiz_id AND user_id = v_user_id;

  IF v_current_count >= v_max_attempts THEN
    RAISE EXCEPTION 'Limite de tentatives atteinte (% / %)', v_current_count, v_max_attempts;
  END IF;

  INSERT INTO qcm_attempts (user_id, exam_id, mode, answers)
  VALUES (v_user_id, p_quiz_id, 'quiz', '{}'::jsonb)
  RETURNING id INTO v_attempt_id;

  RETURN v_attempt_id;
END;
$$;

-- S3-0: RPC to start an exam attempt with max_attempts enforcement
CREATE OR REPLACE FUNCTION public.start_exam_attempt(p_exam_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_max_attempts int;
  v_current_count int;
  v_org_id uuid;
  v_enrollment_id uuid;
  v_attempt_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Non authentifié';
  END IF;

  v_org_id := get_user_org_id(v_user_id);

  SELECT max_attempts INTO v_max_attempts
  FROM exams
  WHERE id = p_exam_id AND is_published = true AND org_id = v_org_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Examen non trouvé ou non publié';
  END IF;

  SELECT count(*) INTO v_current_count
  FROM exam_attempts
  WHERE exam_id = p_exam_id AND user_id = v_user_id;

  IF v_current_count >= v_max_attempts THEN
    RAISE EXCEPTION 'Limite de tentatives atteinte (% / %)', v_current_count, v_max_attempts;
  END IF;

  -- Get active enrollment
  v_enrollment_id := get_active_enrollment_id();

  INSERT INTO exam_attempts (org_id, exam_id, user_id, enrollment_id, status, answers)
  VALUES (v_org_id, p_exam_id, v_user_id, v_enrollment_id, 'in_progress', '{}'::jsonb)
  RETURNING id INTO v_attempt_id;

  RETURN v_attempt_id;
END;
$$;
