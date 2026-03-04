
-- Submodules table
CREATE TABLE public.submodules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module text NOT NULL,
  formation_type public.formation_type NOT NULL,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.submodules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view submodules" ON public.submodules
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can manage submodules" ON public.submodules
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Add submodule_id to qcm_questions
ALTER TABLE public.qcm_questions ADD COLUMN submodule_id uuid REFERENCES public.submodules(id);
ALTER TABLE public.qcm_questions ADD COLUMN explanation text;

-- Add module/submodule metadata to qcm_attempts
ALTER TABLE public.qcm_attempts ADD COLUMN module text;
ALTER TABLE public.qcm_attempts ADD COLUMN submodule_id uuid REFERENCES public.submodules(id);
ALTER TABLE public.qcm_attempts ADD COLUMN mode text DEFAULT 'quiz';

-- Question flags (bookmarks / "à retravailler")
CREATE TABLE public.question_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  question_id uuid NOT NULL REFERENCES public.qcm_questions(id) ON DELETE CASCADE,
  flag_type text NOT NULL DEFAULT 'to_review',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, question_id)
);

ALTER TABLE public.question_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own flags" ON public.question_flags
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Flashcards table
CREATE TABLE public.flashcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module text NOT NULL,
  submodule_id uuid REFERENCES public.submodules(id),
  formation_type public.formation_type NOT NULL,
  front text NOT NULL,
  back_essential text NOT NULL,
  back_key_points text[] DEFAULT '{}',
  back_trap text,
  back_tip text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view flashcards" ON public.flashcards
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can manage flashcards" ON public.flashcards
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Flashcard progress (Je sais / À revoir)
CREATE TABLE public.flashcard_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  flashcard_id uuid NOT NULL REFERENCES public.flashcards(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'unseen',
  last_reviewed_at timestamptz DEFAULT now(),
  UNIQUE(user_id, flashcard_id)
);

ALTER TABLE public.flashcard_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own flashcard progress" ON public.flashcard_progress
  FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
