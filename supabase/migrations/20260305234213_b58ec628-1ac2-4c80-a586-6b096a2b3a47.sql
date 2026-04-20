
-- ============================================================
-- 1) TABLES
-- ============================================================

-- formations
CREATE TABLE IF NOT EXISTS public.formations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, code)
);

-- modules
CREATE TABLE IF NOT EXISTS public.modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  code text NOT NULL,
  title text NOT NULL,
  description text,
  order_index int NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, code)
);

-- formation_modules (mapping)
CREATE TABLE IF NOT EXISTS public.formation_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  formation_id uuid NOT NULL REFERENCES public.formations(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  order_index int NOT NULL DEFAULT 0,
  is_required boolean NOT NULL DEFAULT true,
  prereq_module_id uuid REFERENCES public.modules(id) ON DELETE SET NULL,
  UNIQUE (formation_id, module_id)
);

-- enrollments
CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  formation_id uuid NOT NULL REFERENCES public.formations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, formation_id)
);

-- user_training_context
CREATE TABLE IF NOT EXISTS public.user_training_context (
  user_id uuid PRIMARY KEY,
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  active_enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- module_progress
CREATE TABLE IF NOT EXISTS public.module_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  module_id uuid NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'locked',
  progress_percent int NOT NULL DEFAULT 0,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, module_id)
);

-- ============================================================
-- 2) INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_enrollments_user_org ON public.enrollments(user_id, org_id);
CREATE INDEX IF NOT EXISTS idx_formation_modules_formation ON public.formation_modules(formation_id);
CREATE INDEX IF NOT EXISTS idx_module_progress_enrollment ON public.module_progress(enrollment_id);

-- ============================================================
-- 3) TRIGGERS (updated_at)
-- ============================================================
CREATE TRIGGER set_updated_at_formations BEFORE UPDATE ON public.formations FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER set_updated_at_modules BEFORE UPDATE ON public.modules FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER set_updated_at_enrollments BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER set_updated_at_user_training_context BEFORE UPDATE ON public.user_training_context FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE TRIGGER set_updated_at_module_progress BEFORE UPDATE ON public.module_progress FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ============================================================
-- 4) RLS
-- ============================================================
ALTER TABLE public.formations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.formation_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_training_context ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_progress ENABLE ROW LEVEL SECURITY;

-- formations: org members can read, org admins can manage
CREATE POLICY "formations_read" ON public.formations FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()) AND is_org_member(auth.uid(), org_id));
CREATE POLICY "formations_manage" ON public.formations FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id)) WITH CHECK (is_org_admin(auth.uid(), org_id));
CREATE POLICY "formations_super" ON public.formations FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- modules: org members can read, org admins can manage
CREATE POLICY "modules_read" ON public.modules FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()) AND is_org_member(auth.uid(), org_id));
CREATE POLICY "modules_manage" ON public.modules FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id)) WITH CHECK (is_org_admin(auth.uid(), org_id));
CREATE POLICY "modules_super" ON public.modules FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- formation_modules: org members can read, org admins can manage
CREATE POLICY "fm_read" ON public.formation_modules FOR SELECT TO authenticated
  USING (org_id = get_user_org_id(auth.uid()) AND is_org_member(auth.uid(), org_id));
CREATE POLICY "fm_manage" ON public.formation_modules FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id)) WITH CHECK (is_org_admin(auth.uid(), org_id));
CREATE POLICY "fm_super" ON public.formation_modules FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- enrollments: user can read own, org admins can manage
CREATE POLICY "enrollments_read_own" ON public.enrollments FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND org_id = get_user_org_id(auth.uid()));
CREATE POLICY "enrollments_manage" ON public.enrollments FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id)) WITH CHECK (is_org_admin(auth.uid(), org_id));
CREATE POLICY "enrollments_super" ON public.enrollments FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- user_training_context: user can read/upsert own, org admins can manage
CREATE POLICY "utc_read_own" ON public.user_training_context FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "utc_upsert_own" ON public.user_training_context FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "utc_update_own" ON public.user_training_context FOR UPDATE TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "utc_manage" ON public.user_training_context FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id));
CREATE POLICY "utc_super" ON public.user_training_context FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- module_progress: user can read/manage own enrollment's progress, org admins can manage all
CREATE POLICY "mp_read_own" ON public.module_progress FOR SELECT TO authenticated
  USING (enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid()));
CREATE POLICY "mp_insert_own" ON public.module_progress FOR INSERT TO authenticated
  WITH CHECK (enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid()));
CREATE POLICY "mp_update_own" ON public.module_progress FOR UPDATE TO authenticated
  USING (enrollment_id IN (SELECT id FROM public.enrollments WHERE user_id = auth.uid()));
CREATE POLICY "mp_manage" ON public.module_progress FOR ALL TO authenticated
  USING (is_org_admin(auth.uid(), org_id));
CREATE POLICY "mp_super" ON public.module_progress FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'super_admin'::app_role));

-- ============================================================
-- 5) RPCs
-- ============================================================

-- get_active_enrollment_id: returns active enrollment for current user
CREATE OR REPLACE FUNCTION public.get_active_enrollment_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT utc.active_enrollment_id
     FROM public.user_training_context utc
     JOIN public.enrollments e ON e.id = utc.active_enrollment_id
     WHERE utc.user_id = auth.uid() AND e.status = 'active'),
    (SELECT id FROM public.enrollments
     WHERE user_id = auth.uid() AND status = 'active'
     ORDER BY created_at DESC LIMIT 1)
  )
$$;

-- set_active_enrollment: switches active enrollment
CREATE OR REPLACE FUNCTION public.set_active_enrollment(p_enrollment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_enrollment record;
BEGIN
  SELECT * INTO v_enrollment
  FROM public.enrollments
  WHERE id = p_enrollment_id
    AND user_id = auth.uid()
    AND status = 'active';

  IF v_enrollment IS NULL THEN
    RAISE EXCEPTION 'Enrollment not found or not active';
  END IF;

  INSERT INTO public.user_training_context (user_id, org_id, active_enrollment_id, updated_at)
  VALUES (auth.uid(), v_enrollment.org_id, p_enrollment_id, now())
  ON CONFLICT (user_id)
  DO UPDATE SET active_enrollment_id = EXCLUDED.active_enrollment_id, org_id = EXCLUDED.org_id, updated_at = now();

  RETURN jsonb_build_object('ok', true, 'enrollment_id', p_enrollment_id, 'formation_id', v_enrollment.formation_id);
END;
$$;
