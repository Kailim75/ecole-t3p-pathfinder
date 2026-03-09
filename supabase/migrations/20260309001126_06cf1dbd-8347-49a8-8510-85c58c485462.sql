
-- ============================================================
-- SPRINT 1 FINAL — Migration durcie pour production
-- ============================================================

-- ============================================================
-- PARTIE 1 : COLONNE PONT course_progress.enrollment_id
-- La colonne n'existe pas encore (vérifié). Création avec ON DELETE SET NULL.
-- ============================================================
ALTER TABLE public.course_progress 
ADD COLUMN IF NOT EXISTS enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_course_progress_enrollment_id ON public.course_progress(enrollment_id);

-- ============================================================
-- PARTIE 2 : COLONNE order_index sur formation_doc_requirements
-- ============================================================
ALTER TABLE public.formation_doc_requirements
ADD COLUMN IF NOT EXISTS order_index integer NOT NULL DEFAULT 0;

-- ============================================================
-- PARTIE 3 : INDEX DE PERFORMANCE
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_courses_module_id ON public.courses(module_id);
CREATE INDEX IF NOT EXISTS idx_cohorts_formation_id ON public.cohorts(formation_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_cohort_id ON public.enrollments(cohort_id);
CREATE INDEX IF NOT EXISTS idx_formation_doc_req_form_order ON public.formation_doc_requirements(formation_id, order_index);
CREATE INDEX IF NOT EXISTS idx_learner_doc_check_enroll_stat ON public.learner_doc_checklist(enrollment_id, status);
CREATE INDEX IF NOT EXISTS idx_learner_doc_check_req_id ON public.learner_doc_checklist(requirement_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_user_formation_status ON public.enrollments(user_id, formation_id, status);
CREATE INDEX IF NOT EXISTS idx_course_progress_user_course ON public.course_progress(user_id, course_id);

-- ============================================================
-- PARTIE 4 : TABLE BACKFILL AUDIT LOG (admin-only strict)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.backfill_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL,
  record_id uuid,
  issue_type text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.backfill_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "super_admin_read_audit_log"
ON public.backfill_audit_log FOR SELECT
USING (public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "super_admin_insert_audit_log"
ON public.backfill_audit_log FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "super_admin_delete_audit_log"
ON public.backfill_audit_log FOR DELETE
USING (public.has_role(auth.uid(), 'super_admin'::app_role));

-- ============================================================
-- PARTIE 5 : RLS RÉVISÉ — formation_doc_requirements
-- ============================================================
DROP POLICY IF EXISTS "org_admins_manage_doc_requirements" ON public.formation_doc_requirements;
DROP POLICY IF EXISTS "org_members_read_doc_requirements" ON public.formation_doc_requirements;

CREATE POLICY "admins_full_access_requirements" ON public.formation_doc_requirements
FOR ALL
USING (
  public.is_org_admin(auth.uid(), org_id) 
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
)
WITH CHECK (
  public.is_org_admin(auth.uid(), org_id) 
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "learners_view_enrolled_requirements" ON public.formation_doc_requirements
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.enrollments e 
    WHERE e.formation_id = formation_doc_requirements.formation_id 
    AND e.user_id = auth.uid() 
    AND e.status = 'active'
  )
);

-- ============================================================
-- PARTIE 6 : RLS RÉVISÉ — learner_doc_checklist
-- ============================================================
DROP POLICY IF EXISTS "admins_manage_checklist" ON public.learner_doc_checklist;
DROP POLICY IF EXISTS "learners_read_own_checklist" ON public.learner_doc_checklist;
DROP POLICY IF EXISTS "learners_update_own_checklist" ON public.learner_doc_checklist;

CREATE POLICY "admins_full_access_checklist" ON public.learner_doc_checklist
FOR ALL
USING (
  public.is_org_admin(auth.uid(), org_id)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
)
WITH CHECK (
  public.is_org_admin(auth.uid(), org_id)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

CREATE POLICY "learners_view_own_checklist" ON public.learner_doc_checklist
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.enrollments e 
    WHERE e.id = learner_doc_checklist.enrollment_id 
    AND e.user_id = auth.uid()
  )
);

CREATE POLICY "learners_submit_own_checklist" ON public.learner_doc_checklist
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.enrollments e 
    WHERE e.id = learner_doc_checklist.enrollment_id 
    AND e.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.enrollments e 
    WHERE e.id = learner_doc_checklist.enrollment_id 
    AND e.user_id = auth.uid()
  )
  AND status IN ('pending', 'submitted')
);

-- ============================================================
-- PARTIE 7 : TRIGGER VERROUILLAGE APPRENANT learner_doc_checklist
-- Empêche modification de colonnes structurelles + transitions illégales
-- auth.uid() IS NULL = service_role/backend => bypass
-- ============================================================
CREATE OR REPLACE FUNCTION public.tg_learner_checklist_guard() RETURNS trigger AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF public.is_org_admin(auth.uid(), NEW.org_id) OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.enrollment_id IS DISTINCT FROM OLD.enrollment_id THEN
    RAISE EXCEPTION 'Modification de enrollment_id interdite';
  END IF;
  IF NEW.org_id IS DISTINCT FROM OLD.org_id THEN
    RAISE EXCEPTION 'Modification de org_id interdite';
  END IF;
  IF NEW.requirement_id IS DISTINCT FROM OLD.requirement_id THEN
    RAISE EXCEPTION 'Modification de requirement_id interdite';
  END IF;
  IF NEW.validated_by IS DISTINCT FROM OLD.validated_by THEN
    RAISE EXCEPTION 'Modification de validated_by interdite';
  END IF;
  IF NEW.validated_at IS DISTINCT FROM OLD.validated_at THEN
    RAISE EXCEPTION 'Modification de validated_at interdite';
  END IF;
  IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
    RAISE EXCEPTION 'Modification de rejection_reason interdite';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (OLD.status IN ('pending', 'rejected') AND NEW.status = 'submitted') THEN
      RAISE EXCEPTION 'Transition de statut non autorisée: % -> %', OLD.status, NEW.status;
    END IF;
  END IF;

  IF NEW.storage_path IS DISTINCT FROM OLD.storage_path AND NEW.status != 'submitted' THEN
    RAISE EXCEPTION 'storage_path ne peut être modifié que lors de la soumission';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS guard_learner_checklist ON public.learner_doc_checklist;
CREATE TRIGGER guard_learner_checklist 
BEFORE UPDATE ON public.learner_doc_checklist 
FOR EACH ROW EXECUTE FUNCTION public.tg_learner_checklist_guard();

-- ============================================================
-- PARTIE 8 : TRIGGER INTÉGRITÉ MULTI-TENANT
-- ============================================================
CREATE OR REPLACE FUNCTION public.tg_check_multi_tenant_consistency() RETURNS trigger AS $$
DECLARE
  v_parent_org uuid;
  v_parent_formation uuid;
  v_req_org uuid;
  v_req_form uuid;
BEGIN
  IF TG_TABLE_NAME = 'cohorts' AND NEW.formation_id IS NOT NULL THEN
    SELECT org_id INTO v_parent_org FROM public.formations WHERE id = NEW.formation_id;
    IF v_parent_org IS NULL THEN RAISE EXCEPTION 'Formation introuvable pour la cohorte'; END IF;
    IF NEW.org_id IS DISTINCT FROM v_parent_org THEN 
      RAISE EXCEPTION 'Cohorte: org_id ne correspond pas a la formation'; 
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'enrollments' AND NEW.cohort_id IS NOT NULL THEN
    SELECT org_id, formation_id INTO v_parent_org, v_parent_formation FROM public.cohorts WHERE id = NEW.cohort_id;
    IF v_parent_org IS NULL THEN RAISE EXCEPTION 'Cohorte introuvable pour linscription'; END IF;
    IF NEW.org_id IS DISTINCT FROM v_parent_org THEN 
      RAISE EXCEPTION 'Inscription: org_id ne correspond pas a la cohorte'; 
    END IF;
    IF v_parent_formation IS NOT NULL AND NEW.formation_id IS DISTINCT FROM v_parent_formation THEN 
      RAISE EXCEPTION 'Inscription: formation_id ne correspond pas a la cohorte'; 
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'formation_doc_requirements' THEN
    SELECT org_id INTO v_parent_org FROM public.formations WHERE id = NEW.formation_id;
    IF v_parent_org IS NULL THEN RAISE EXCEPTION 'Formation introuvable pour le requirement'; END IF;
    IF NEW.org_id IS DISTINCT FROM v_parent_org THEN 
      RAISE EXCEPTION 'Requirement: org_id ne correspond pas a la formation'; 
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'learner_doc_checklist' THEN
    SELECT org_id, formation_id INTO v_parent_org, v_parent_formation FROM public.enrollments WHERE id = NEW.enrollment_id;
    IF v_parent_org IS NULL THEN RAISE EXCEPTION 'Inscription introuvable pour la checklist'; END IF;
    IF NEW.org_id IS DISTINCT FROM v_parent_org THEN 
      RAISE EXCEPTION 'Checklist: org_id ne correspond pas a linscription'; 
    END IF;

    SELECT org_id, formation_id INTO v_req_org, v_req_form FROM public.formation_doc_requirements WHERE id = NEW.requirement_id;
    IF v_req_org IS NULL THEN RAISE EXCEPTION 'Requirement introuvable pour la checklist'; END IF;
    IF NEW.org_id IS DISTINCT FROM v_req_org THEN 
      RAISE EXCEPTION 'Checklist: org_id ne correspond pas au requirement'; 
    END IF;
    IF v_parent_formation IS DISTINCT FROM v_req_form THEN 
      RAISE EXCEPTION 'Checklist: formation du requirement ne correspond pas a linscription'; 
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS check_consistency_cohorts ON public.cohorts;
CREATE TRIGGER check_consistency_cohorts 
BEFORE INSERT OR UPDATE ON public.cohorts 
FOR EACH ROW EXECUTE FUNCTION public.tg_check_multi_tenant_consistency();

DROP TRIGGER IF EXISTS check_consistency_enrollments ON public.enrollments;
CREATE TRIGGER check_consistency_enrollments 
BEFORE INSERT OR UPDATE ON public.enrollments 
FOR EACH ROW EXECUTE FUNCTION public.tg_check_multi_tenant_consistency();

DROP TRIGGER IF EXISTS check_consistency_requirements ON public.formation_doc_requirements;
CREATE TRIGGER check_consistency_requirements 
BEFORE INSERT OR UPDATE ON public.formation_doc_requirements 
FOR EACH ROW EXECUTE FUNCTION public.tg_check_multi_tenant_consistency();

DROP TRIGGER IF EXISTS check_consistency_checklist ON public.learner_doc_checklist;
CREATE TRIGGER check_consistency_checklist 
BEFORE INSERT OR UPDATE ON public.learner_doc_checklist 
FOR EACH ROW EXECUTE FUNCTION public.tg_check_multi_tenant_consistency();
