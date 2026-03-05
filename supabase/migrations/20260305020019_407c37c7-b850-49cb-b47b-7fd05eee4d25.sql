
-- =============================================
-- SPRINT 6: Sessions, Attendance, Evaluations
-- =============================================

-- A) Training Sessions
CREATE TABLE public.training_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  type text NOT NULL DEFAULT 'theory' CHECK (type IN ('theory','practice','exam_prep','admin')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Europe/Paris',
  location text,
  trainer_id uuid,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','done','cancelled')),
  session_code text,
  session_code_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.training_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage training_sessions" ON public.training_sessions FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Formateurs can view own sessions" ON public.training_sessions FOR SELECT TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role) AND (trainer_id = auth.uid() OR cohort_id IN (SELECT cohort_id FROM public.cohort_members WHERE user_id = auth.uid() AND role_in_cohort = 'trainer')));
CREATE POLICY "Formateurs can update own sessions" ON public.training_sessions FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role) AND trainer_id = auth.uid());
CREATE POLICY "Learners can view cohort sessions" ON public.training_sessions FOR SELECT TO authenticated USING (cohort_id IN (SELECT cohort_id FROM public.cohort_members WHERE user_id = auth.uid() AND role_in_cohort = 'learner'));

CREATE INDEX idx_training_sessions_cohort ON public.training_sessions(cohort_id);
CREATE INDEX idx_training_sessions_trainer ON public.training_sessions(trainer_id);
CREATE INDEX idx_training_sessions_starts ON public.training_sessions(starts_at);

-- B) Attendance Records
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.training_sessions(id) ON DELETE CASCADE NOT NULL,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('present','late','absent','excused','pending')),
  check_in_at timestamptz,
  check_out_at timestamptz,
  signed_by_learner_at timestamptz,
  signed_by_trainer_at timestamptz,
  signature_method text NOT NULL DEFAULT 'code' CHECK (signature_method IN ('click','code','qr')),
  proof jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(session_id, user_id)
);

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage attendance" ON public.attendance_records FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Learners can view own attendance" ON public.attendance_records FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Learners can sign own attendance" ON public.attendance_records FOR UPDATE TO authenticated USING (auth.uid() = user_id AND signed_by_trainer_at IS NULL);
CREATE POLICY "Learners can insert own attendance" ON public.attendance_records FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Formateurs can manage session attendance" ON public.attendance_records FOR ALL TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role) AND session_id IN (SELECT id FROM public.training_sessions WHERE trainer_id = auth.uid()));

CREATE INDEX idx_attendance_session ON public.attendance_records(session_id);
CREATE INDEX idx_attendance_user ON public.attendance_records(user_id);

-- Attendance Audit Log
CREATE TABLE public.attendance_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_record_id uuid REFERENCES public.attendance_records(id) ON DELETE CASCADE NOT NULL,
  actor_id uuid NOT NULL,
  action text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.attendance_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage attendance_audit" ON public.attendance_audit_log FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can insert own audit" ON public.attendance_audit_log FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id);
CREATE POLICY "Users can view own audit" ON public.attendance_audit_log FOR SELECT TO authenticated USING (attendance_record_id IN (SELECT id FROM public.attendance_records WHERE user_id = auth.uid()));
CREATE POLICY "Formateurs can view session audit" ON public.attendance_audit_log FOR SELECT TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role));

-- C) Evaluation Forms
CREATE TABLE public.evaluation_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL DEFAULT 'hot' CHECK (key IN ('hot','cold','trainer','course')),
  cohort_id uuid REFERENCES public.cohorts(id),
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.evaluation_forms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage evaluation_forms" ON public.evaluation_forms FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Auth can view published forms" ON public.evaluation_forms FOR SELECT TO authenticated USING (status = 'published');
CREATE POLICY "Formateurs can view cohort forms" ON public.evaluation_forms FOR SELECT TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role));

-- D) Evaluation Responses
CREATE TABLE public.evaluation_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid REFERENCES public.evaluation_forms(id) ON DELETE CASCADE NOT NULL,
  user_id uuid NOT NULL,
  cohort_id uuid REFERENCES public.cohorts(id),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  score_summary jsonb DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(form_id, user_id)
);

ALTER TABLE public.evaluation_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage responses" ON public.evaluation_responses FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can insert own response" ON public.evaluation_responses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view own responses" ON public.evaluation_responses FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Formateurs can view cohort responses" ON public.evaluation_responses FOR SELECT TO authenticated USING (has_role(auth.uid(), 'formateur'::app_role));

-- E) Completion Rules
CREATE TABLE public.completion_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  formation_type text NOT NULL,
  min_attendance_percent numeric NOT NULL DEFAULT 80,
  min_readiness_score numeric NOT NULL DEFAULT 70,
  required_forms_keys text[] NOT NULL DEFAULT '{hot}'::text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.completion_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage completion_rules" ON public.completion_rules FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Auth can view completion_rules" ON public.completion_rules FOR SELECT TO authenticated USING (true);

-- Enable realtime for attendance
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_records;
