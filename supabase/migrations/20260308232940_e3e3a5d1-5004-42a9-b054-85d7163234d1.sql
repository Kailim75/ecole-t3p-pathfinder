
-- Phase 1: Fondations de convergence (non destructif)

-- 1. Ajouter module_id FK sur courses (rattacher les cours legacy aux modules structurés)
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL;

-- 2. Ajouter formation_id FK sur cohorts (lier les cohortes à une formation)
ALTER TABLE public.cohorts ADD COLUMN IF NOT EXISTS formation_id UUID REFERENCES public.formations(id) ON DELETE SET NULL;

-- 3. Ajouter cohort_id FK sur enrollments (lier les inscriptions à une cohorte)
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS cohort_id UUID REFERENCES public.cohorts(id) ON DELETE SET NULL;

-- 4. Table des obligations documentaires par formation (template)
CREATE TABLE IF NOT EXISTS public.formation_doc_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formation_id UUID NOT NULL REFERENCES public.formations(id) ON DELETE CASCADE,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  doc_key TEXT NOT NULL,
  is_blocking BOOLEAN NOT NULL DEFAULT true,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (formation_id, doc_key)
);

ALTER TABLE public.formation_doc_requirements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_members_read_doc_requirements"
  ON public.formation_doc_requirements FOR SELECT
  TO authenticated
  USING (public.is_org_member(auth.uid(), org_id));

CREATE POLICY "org_admins_manage_doc_requirements"
  ON public.formation_doc_requirements FOR ALL
  TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- 5. Table checklist documentaire par apprenant (instance)
CREATE TABLE IF NOT EXISTS public.learner_doc_checklist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  requirement_id UUID NOT NULL REFERENCES public.formation_doc_requirements(id) ON DELETE CASCADE,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','submitted','validated','rejected')),
  storage_path TEXT,
  submitted_at TIMESTAMPTZ,
  validated_at TIMESTAMPTZ,
  validated_by UUID,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, requirement_id)
);

ALTER TABLE public.learner_doc_checklist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "learners_read_own_checklist"
  ON public.learner_doc_checklist FOR SELECT
  TO authenticated
  USING (
    enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid())
    OR public.is_org_admin(auth.uid(), org_id)
  );

CREATE POLICY "learners_update_own_checklist"
  ON public.learner_doc_checklist FOR UPDATE
  TO authenticated
  USING (
    enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid())
  )
  WITH CHECK (
    enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid())
  );

CREATE POLICY "admins_manage_checklist"
  ON public.learner_doc_checklist FOR ALL
  TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

-- Triggers updated_at
CREATE TRIGGER set_updated_at_formation_doc_requirements
  BEFORE UPDATE ON public.formation_doc_requirements
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER set_updated_at_learner_doc_checklist
  BEFORE UPDATE ON public.learner_doc_checklist
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
