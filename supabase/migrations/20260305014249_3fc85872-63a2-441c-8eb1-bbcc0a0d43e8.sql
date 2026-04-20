
-- =============================================
-- SPRINT 4: Admin Studio + Positionnement
-- =============================================

-- A) Add status/difficulty/tags to qcm_questions
ALTER TABLE public.qcm_questions 
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'medium',
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS reference_text text,
  ADD COLUMN IF NOT EXISTS traps text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_by uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS visible_from timestamptz,
  ADD COLUMN IF NOT EXISTS visible_to timestamptz,
  ADD COLUMN IF NOT EXISTS cohort_id uuid REFERENCES public.cohorts(id);

-- B) Add status/version to flashcards
ALTER TABLE public.flashcards
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_by uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS visible_from timestamptz,
  ADD COLUMN IF NOT EXISTS visible_to timestamptz,
  ADD COLUMN IF NOT EXISTS cohort_id uuid REFERENCES public.cohorts(id);

-- C) Revision sheets table
CREATE TABLE IF NOT EXISTS public.revision_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  formation_type public.formation_type NOT NULL,
  module text NOT NULL,
  submodule_id uuid REFERENCES public.submodules(id),
  title text NOT NULL,
  essentiel text NOT NULL DEFAULT '',
  points_cles text[] NOT NULL DEFAULT '{}',
  exemple_terrain text,
  piege_examen text,
  confusion text,
  astuces text,
  references_text text,
  status text NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  visible_from timestamptz,
  visible_to timestamptz,
  cohort_id uuid REFERENCES public.cohorts(id)
);

ALTER TABLE public.revision_sheets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage revision_sheets" ON public.revision_sheets FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view published revision_sheets" ON public.revision_sheets FOR SELECT USING (
  status = 'published' AND (visible_from IS NULL OR visible_from <= now()) AND (visible_to IS NULL OR visible_to >= now())
);

-- D) Course resources table
CREATE TABLE IF NOT EXISTS public.course_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  formation_type public.formation_type NOT NULL,
  module text NOT NULL,
  submodule_id uuid REFERENCES public.submodules(id),
  resource_type text NOT NULL DEFAULT 'pdf',
  storage_path text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  visible_from timestamptz,
  visible_to timestamptz,
  cohort_id uuid REFERENCES public.cohorts(id)
);

ALTER TABLE public.course_resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage course_resources" ON public.course_resources FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view published course_resources" ON public.course_resources FOR SELECT USING (
  status = 'published' AND (visible_from IS NULL OR visible_from <= now()) AND (visible_to IS NULL OR visible_to >= now())
);

-- E) Positionnement tables
CREATE TABLE IF NOT EXISTS public.positionnement_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  formation_type public.formation_type NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  cohort_id uuid REFERENCES public.cohorts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.positionnement_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage positionnement_tests" ON public.positionnement_tests FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view published positionnement_tests" ON public.positionnement_tests FOR SELECT USING (status = 'published');

CREATE TABLE IF NOT EXISTS public.positionnement_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.positionnement_tests(id) ON DELETE CASCADE,
  question text NOT NULL,
  choices jsonb NOT NULL DEFAULT '[]',
  correct_answer integer NOT NULL DEFAULT 0,
  explanation text,
  sort_order integer NOT NULL DEFAULT 0
);

ALTER TABLE public.positionnement_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage positionnement_questions" ON public.positionnement_questions FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can view positionnement_questions" ON public.positionnement_questions FOR SELECT USING (true);

CREATE TABLE IF NOT EXISTS public.positionnement_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  test_id uuid NOT NULL REFERENCES public.positionnement_tests(id) ON DELETE CASCADE,
  score numeric,
  answers jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

ALTER TABLE public.positionnement_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own positionnement_attempts" ON public.positionnement_attempts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own positionnement_attempts" ON public.positionnement_attempts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can view own positionnement_attempts" ON public.positionnement_attempts FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage positionnement_attempts" ON public.positionnement_attempts FOR ALL USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Formateurs can view positionnement_attempts" ON public.positionnement_attempts FOR SELECT USING (public.has_role(auth.uid(), 'formateur'::app_role));

-- F) Indexes
CREATE INDEX IF NOT EXISTS idx_revision_sheets_formation ON public.revision_sheets(formation_type);
CREATE INDEX IF NOT EXISTS idx_course_resources_formation ON public.course_resources(formation_type);
CREATE INDEX IF NOT EXISTS idx_positionnement_attempts_user ON public.positionnement_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_qcm_questions_status ON public.qcm_questions(status);
CREATE INDEX IF NOT EXISTS idx_flashcards_status ON public.flashcards(status);
