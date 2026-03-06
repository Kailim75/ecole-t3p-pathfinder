
-- ============================================
-- SPRINT 2: QCM Quizzes, Choices, Exams tables
-- ============================================

-- 1) qcm_quizzes: module-based quizzes
CREATE TABLE IF NOT EXISTS public.qcm_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  pass_score integer NOT NULL DEFAULT 70,
  max_attempts integer NOT NULL DEFAULT 3,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, module_id, title)
);

ALTER TABLE public.qcm_quizzes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "qcm_quizzes_read" ON public.qcm_quizzes FOR SELECT TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()));

CREATE POLICY "qcm_quizzes_manage" ON public.qcm_quizzes FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- 2) qcm_choices: separate choices table supporting 1-2 correct answers
CREATE TABLE IF NOT EXISTS public.qcm_choices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.qcm_questions(id) ON DELETE CASCADE,
  label text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  order_index integer NOT NULL DEFAULT 0
);

ALTER TABLE public.qcm_choices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "qcm_choices_read" ON public.qcm_choices FOR SELECT TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()));

CREATE POLICY "qcm_choices_manage" ON public.qcm_choices FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- 3) Add module_id and quiz_id to qcm_questions (nullable for backward compat)
ALTER TABLE public.qcm_questions
  ADD COLUMN IF NOT EXISTS module_id uuid REFERENCES public.modules(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS quiz_id uuid REFERENCES public.qcm_quizzes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS prompt text;

-- 4) Trigger: enforce 1-2 correct answers per question in qcm_choices
CREATE OR REPLACE FUNCTION public.enforce_max_correct_choices()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_correct_count integer;
BEGIN
  SELECT COUNT(*) INTO v_correct_count
  FROM public.qcm_choices
  WHERE question_id = COALESCE(NEW.question_id, OLD.question_id)
    AND is_correct = true;

  IF TG_OP = 'DELETE' THEN
    -- After delete, check remaining
    SELECT COUNT(*) INTO v_correct_count
    FROM public.qcm_choices
    WHERE question_id = OLD.question_id
      AND is_correct = true;
    -- Allow deletion even if 0 (user might be restructuring)
    RETURN OLD;
  END IF;

  IF v_correct_count > 2 THEN
    RAISE EXCEPTION 'Maximum 2 bonnes réponses autorisées par question (actuellement %)' , v_correct_count;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_max_correct_choices
  AFTER INSERT OR UPDATE ON public.qcm_choices
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_correct_choices();

-- 5) exams table
CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  formation_id uuid NOT NULL REFERENCES public.formations(id) ON DELETE CASCADE,
  title text NOT NULL,
  duration_min integer NOT NULL DEFAULT 60,
  question_count integer NOT NULL DEFAULT 40,
  pass_score integer NOT NULL DEFAULT 70,
  max_attempts integer NOT NULL DEFAULT 3,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exams_read" ON public.exams FOR SELECT TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()));

CREATE POLICY "exams_manage" ON public.exams FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- 6) exam_question_sets
CREATE TABLE IF NOT EXISTS public.exam_question_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.qcm_questions(id) ON DELETE CASCADE,
  order_index integer NOT NULL DEFAULT 0,
  UNIQUE (exam_id, question_id)
);

ALTER TABLE public.exam_question_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exam_qs_read" ON public.exam_question_sets FOR SELECT TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()));

CREATE POLICY "exam_qs_manage" ON public.exam_question_sets FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- 7) exam_attempts
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  score integer,
  status text NOT NULL DEFAULT 'in_progress',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exam_att_own_read" ON public.exam_attempts FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "exam_att_own_insert" ON public.exam_attempts FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));

CREATE POLICY "exam_att_own_update" ON public.exam_attempts FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND org_id = public.get_user_org_id(auth.uid()));

-- 8) grade_qcm_attempt RPC (exact match scoring with qcm_choices)
CREATE OR REPLACE FUNCTION public.grade_qcm_attempt(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_attempt record;
  v_answers jsonb;
  v_question_ids uuid[];
  v_total int := 0;
  v_correct int := 0;
  v_details jsonb := '[]'::jsonb;
  v_q record;
  v_correct_ids uuid[];
  v_user_ids uuid[];
  v_is_correct boolean;
BEGIN
  SELECT * INTO v_attempt FROM public.qcm_attempts WHERE id = p_attempt_id;
  IF v_attempt IS NULL THEN
    RAISE EXCEPTION 'Attempt not found';
  END IF;
  IF v_attempt.user_id != auth.uid() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  v_answers := COALESCE(v_attempt.answers, '{}'::jsonb);

  -- Iterate over each question in answers
  FOR v_q IN SELECT key as question_id, value as user_answer FROM jsonb_each(v_answers) LOOP
    v_total := v_total + 1;

    -- Get correct choice IDs for this question
    SELECT array_agg(id ORDER BY id) INTO v_correct_ids
    FROM public.qcm_choices
    WHERE question_id = v_q.question_id::uuid AND is_correct = true;

    -- Get user's selected choice IDs
    SELECT array_agg(elem::uuid ORDER BY elem::uuid) INTO v_user_ids
    FROM jsonb_array_elements_text(v_q.user_answer) elem;

    v_is_correct := (v_correct_ids IS NOT NULL AND v_user_ids IS NOT NULL AND v_correct_ids = v_user_ids);

    IF v_is_correct THEN
      v_correct := v_correct + 1;
    END IF;

    v_details := v_details || jsonb_build_object(
      'question_id', v_q.question_id,
      'correct', v_is_correct,
      'correct_ids', to_jsonb(v_correct_ids),
      'user_ids', to_jsonb(v_user_ids)
    );
  END LOOP;

  -- Calculate score
  DECLARE v_score int;
  BEGIN
    v_score := CASE WHEN v_total > 0 THEN ROUND((v_correct::numeric / v_total) * 100) ELSE 0 END;

    -- Update attempt
    UPDATE public.qcm_attempts SET
      score = v_score,
      correct_answers = v_correct,
      total_questions = v_total,
      completed_at = now()
    WHERE id = p_attempt_id;

    RETURN jsonb_build_object('score', v_score, 'correct', v_correct, 'total', v_total, 'details', v_details);
  END;
END;
$$;

-- 9) Updated timestamps triggers
CREATE TRIGGER set_updated_at_qcm_quizzes BEFORE UPDATE ON public.qcm_quizzes
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER set_updated_at_exams BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
