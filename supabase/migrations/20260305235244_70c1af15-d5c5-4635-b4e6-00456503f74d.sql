
-- ============================================================
-- 1) TABLES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.module_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title text NOT NULL,
  order_index int NOT NULL DEFAULT 0,
  content_markdown text NOT NULL DEFAULT '',
  estimated_minutes int,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lesson_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.module_lessons(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'not_started',
  completed_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, lesson_id)
);

-- ============================================================
-- 2) INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_module_lessons_org_module ON public.module_lessons(org_id, module_id, order_index);
CREATE INDEX IF NOT EXISTS idx_lesson_progress_enrollment_module ON public.lesson_progress(org_id, enrollment_id, module_id);

-- ============================================================
-- 3) TRIGGERS
-- ============================================================
CREATE TRIGGER set_updated_at_module_lessons BEFORE UPDATE ON public.module_lessons FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER set_updated_at_lesson_progress BEFORE UPDATE ON public.lesson_progress FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ============================================================
-- 4) RLS
-- ============================================================
ALTER TABLE public.module_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;

-- module_lessons: apprenant can read if module is in their active formation
CREATE POLICY "ml_read_enrolled" ON public.module_lessons FOR SELECT TO authenticated
  USING (
    org_id = get_user_org_id(auth.uid())
    AND is_published = true
    AND EXISTS (
      SELECT 1 FROM public.formation_modules fm
      JOIN public.enrollments e ON e.formation_id = fm.formation_id
      WHERE e.id = get_active_enrollment_id()
        AND fm.module_id = module_lessons.module_id
    )
  );

-- module_lessons: org_admin CRUD
CREATE POLICY "ml_manage_admin" ON public.module_lessons FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id))
  WITH CHECK (is_org_admin(auth.uid(), org_id));

CREATE POLICY "ml_super" ON public.module_lessons FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- lesson_progress: apprenant own enrollment
CREATE POLICY "lp_read_own" ON public.lesson_progress FOR SELECT TO authenticated
  USING (enrollment_id = get_active_enrollment_id() AND org_id = get_user_org_id(auth.uid()));

CREATE POLICY "lp_insert_own" ON public.lesson_progress FOR INSERT TO authenticated
  WITH CHECK (enrollment_id = get_active_enrollment_id() AND org_id = get_user_org_id(auth.uid()));

CREATE POLICY "lp_update_own" ON public.lesson_progress FOR UPDATE TO authenticated
  USING (enrollment_id = get_active_enrollment_id() AND org_id = get_user_org_id(auth.uid()));

-- lesson_progress: org_admin CRUD
CREATE POLICY "lp_manage_admin" ON public.lesson_progress FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "lp_super" ON public.lesson_progress FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- ============================================================
-- 5) EXTEND SEED FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION public.seed_t3p_formations_for_org()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_mod record;
BEGIN
  v_org_id := public.get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN RAISE EXCEPTION 'No org context'; END IF;
  IF NOT public.is_org_admin(auth.uid(), v_org_id) THEN RAISE EXCEPTION 'Not org admin'; END IF;

  -- ===== MODULES =====
  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'COMMUN_A', 'A - Réglementation du T3P et prévention des discriminations et des violences sexuelles et sexistes', 'Module A du tronc commun', 10),
    (v_org_id, 'COMMUN_B', 'B - Gestion', 'Module B du tronc commun', 20),
    (v_org_id, 'COMMUN_C', 'C - Sécurité routière', 'Module C du tronc commun', 30),
    (v_org_id, 'COMMUN_D', 'D - Français', 'Module D du tronc commun', 40),
    (v_org_id, 'COMMUN_E', 'E - Anglais', 'Module E du tronc commun', 50)
  ON CONFLICT (org_id, code) DO NOTHING;

  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'TAXI_FT', 'F(T) - Connaissance du territoire et réglementation locale', 'Module F spécifique Taxi', 60),
    (v_org_id, 'TAXI_GT', 'G(T) - Réglementation nationale spécifique aux taxis', 'Module G spécifique Taxi', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'VTC_FV', 'F(V) - Développement commercial', 'Module F spécifique VTC', 60),
    (v_org_id, 'VTC_GV', 'G(V) - Réglementation nationale spécifique de l''activité de VTC', 'Module G spécifique VTC', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  INSERT INTO public.modules (org_id, code, title, description, order_index) VALUES
    (v_org_id, 'VMDTR_FM', 'F(M) - Sécurité routière spécifique à l''usage et à la conduite de motocyclettes', 'Module F spécifique VMDTR', 60),
    (v_org_id, 'VMDTR_GM', 'G(M) - Prise en charge du passager', 'Module G spécifique VMDTR', 70)
  ON CONFLICT (org_id, code) DO NOTHING;

  -- ===== FORMATIONS =====
  INSERT INTO public.formations (org_id, code, name) VALUES
    (v_org_id, 'taxi_initial', 'Formation initiale Taxi'),
    (v_org_id, 'vtc_initial', 'Formation initiale VTC'),
    (v_org_id, 'vmdtr_initial', 'Formation initiale VMDTR'),
    (v_org_id, 'passerelle_taxi', 'Passerelle Taxi'),
    (v_org_id, 'passerelle_vtc', 'Passerelle VTC'),
    (v_org_id, 'passerelle_vmdtr', 'Passerelle VMDTR')
  ON CONFLICT (org_id, code) DO NOTHING;

  -- ===== FORMATION_MODULES MAPPING =====
  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30 WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50 WHEN 'TAXI_FT' THEN 60 WHEN 'TAXI_GT' THEN 70 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'taxi_initial' AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','TAXI_FT','TAXI_GT')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30 WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50 WHEN 'VTC_FV' THEN 60 WHEN 'VTC_GV' THEN 70 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'vtc_initial' AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','VTC_FV','VTC_GV')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id,
    CASE m.code WHEN 'COMMUN_A' THEN 10 WHEN 'COMMUN_B' THEN 20 WHEN 'COMMUN_C' THEN 30 WHEN 'COMMUN_D' THEN 40 WHEN 'COMMUN_E' THEN 50 WHEN 'VMDTR_FM' THEN 60 WHEN 'VMDTR_GM' THEN 70 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'vmdtr_initial' AND m.org_id = v_org_id AND m.code IN ('COMMUN_A','COMMUN_B','COMMUN_C','COMMUN_D','COMMUN_E','VMDTR_FM','VMDTR_GM')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id, CASE m.code WHEN 'TAXI_FT' THEN 10 WHEN 'TAXI_GT' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_taxi' AND m.org_id = v_org_id AND m.code IN ('TAXI_FT','TAXI_GT')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id, CASE m.code WHEN 'VTC_FV' THEN 10 WHEN 'VTC_GV' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_vtc' AND m.org_id = v_org_id AND m.code IN ('VTC_FV','VTC_GV')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  INSERT INTO public.formation_modules (org_id, formation_id, module_id, order_index)
  SELECT v_org_id, f.id, m.id, CASE m.code WHEN 'VMDTR_FM' THEN 10 WHEN 'VMDTR_GM' THEN 20 END
  FROM public.formations f, public.modules m
  WHERE f.org_id = v_org_id AND f.code = 'passerelle_vmdtr' AND m.org_id = v_org_id AND m.code IN ('VMDTR_FM','VMDTR_GM')
  ON CONFLICT (formation_id, module_id) DO NOTHING;

  -- ===== SEED LESSONS (3 per module) =====
  FOR v_mod IN SELECT id FROM public.modules WHERE org_id = v_org_id LOOP
    INSERT INTO public.module_lessons (org_id, module_id, title, order_index, content_markdown) VALUES
      (v_org_id, v_mod.id, 'Introduction & objectifs', 10,
       E'# Introduction & objectifs\n\nBienvenue dans ce module.\n\n## Objectifs pédagogiques\n\n- Comprendre les notions fondamentales\n- Maîtriser les points clés\n- Se préparer à l''examen\n\n> **Note** : Ce contenu sera complété par votre formateur.'),
      (v_org_id, v_mod.id, 'Cours — Notions clés', 20,
       E'# Notions clés\n\n## Points essentiels\n\nCe cours couvre les notions fondamentales du module.\n\n### À retenir\n\n1. Point important n°1\n2. Point important n°2\n3. Point important n°3\n\n---\n\n*Contenu à personnaliser par l''équipe pédagogique.*'),
      (v_org_id, v_mod.id, 'Exercices & entraînement', 30,
       E'# Exercices & entraînement\n\n## Mise en pratique\n\nTestez vos connaissances avec les exercices suivants.\n\n### Exercice 1\n\nRépondez aux questions de révision.\n\n### Exercice 2\n\nCas pratique à résoudre.\n\n---\n\n*Rendez-vous dans la section Quiz pour un entraînement complet.*')
    ON CONFLICT DO NOTHING;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'org_id', v_org_id);
END;
$$;
