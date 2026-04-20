
-- Badges table (16 badges)
CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL, -- 'progression', 'performance', 'regularite', 'special'
  icon text NOT NULL DEFAULT '🏅',
  threshold integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view badges" ON public.badges
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can manage badges" ON public.badges
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- User badges
CREATE TABLE public.user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_key text NOT NULL REFERENCES public.badges(key) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb DEFAULT '{}',
  UNIQUE(user_id, badge_key)
);

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own badges" ON public.user_badges
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all badges" ON public.user_badges
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert badges" ON public.user_badges
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- User streaks
CREATE TABLE public.user_streaks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  last_activity_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own streak" ON public.user_streaks
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own streak" ON public.user_streaks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own streak" ON public.user_streaks
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all streaks" ON public.user_streaks
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- User readiness
CREATE TABLE public.user_readiness (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  readiness_score numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'À renforcer',
  weak_areas jsonb DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_readiness ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own readiness" ON public.user_readiness
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own readiness" ON public.user_readiness
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own readiness" ON public.user_readiness
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all readiness" ON public.user_readiness
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Seed the 16 badges
INSERT INTO public.badges (key, title, description, category, icon, threshold) VALUES
  ('premier_pas', 'Premier pas', 'Terminer 1 quiz ou 1 session flashcard', 'progression', '👣', 1),
  ('apprenti', 'Apprenti', 'Terminer 5 quiz', 'progression', '📖', 5),
  ('etudiant_assidu', 'Étudiant assidu', 'Terminer 10 quiz', 'progression', '📚', 10),
  ('expert_herbe', 'Expert en herbe', 'Terminer 25 quiz', 'progression', '🌱', 25),
  ('maitre_quiz', 'Maître quiz', 'Terminer 50 quiz', 'progression', '🎓', 50),
  ('sans_faute', 'Sans faute', '100% sur un quiz ≥10 questions', 'performance', '💯', 0),
  ('reussite', 'Réussite', 'Premier score ≥70%', 'performance', '✅', 1),
  ('bonne_voie', 'Sur la bonne voie', '10 réussites ≥70%', 'performance', '📈', 10),
  ('examen_reussi', 'Examen réussi', 'Réussir un examen blanc', 'performance', '🏆', 0),
  ('excellence', 'Excellence', '≥90% sur un examen ou quiz', 'performance', '⭐', 0),
  ('regulier', 'Régulier', '3 jours consécutifs d''activité', 'regularite', '🔥', 3),
  ('semaine_parfaite', 'Semaine parfaite', '7 jours consécutifs', 'regularite', '🗓️', 7),
  ('determination', 'Détermination', '14 jours consécutifs', 'regularite', '💪', 14),
  ('inarretable', 'Inarrêtable', '30 jours consécutifs', 'regularite', '🚀', 30),
  ('explorateur', 'Explorateur', 'Activité sur tous les modules de sa formation', 'special', '🧭', 0),
  ('perseverant', 'Persévérant', 'Utiliser la révision erreurs 5 fois', 'special', '🔄', 5);
