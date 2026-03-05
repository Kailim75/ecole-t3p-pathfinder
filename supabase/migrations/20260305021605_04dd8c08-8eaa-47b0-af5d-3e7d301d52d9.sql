
-- =============================================
-- SPRINT 7A: Multi-tenant foundation
-- =============================================

-- 1) Organizations table
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','trial','cancelled')),
  plan_key text NOT NULL DEFAULT 'basic',
  max_learners integer NOT NULL DEFAULT 50,
  max_storage_gb integer NOT NULL DEFAULT 5,
  max_emails_per_day integer NOT NULL DEFAULT 50,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- 2) Organization members
CREATE TABLE public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE NOT NULL,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'org_learner' CHECK (role IN ('org_owner','org_admin','org_trainer','org_staff','org_learner')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(org_id, user_id)
);

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX idx_org_members_org ON public.organization_members(org_id);

-- 3) Organization branding
CREATE TABLE public.org_branding (
  org_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  logo_url text,
  primary_color text DEFAULT '#6366f1',
  email_from_name text,
  email_from_address text,
  reply_to text,
  footer_text text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.org_branding ENABLE ROW LEVEL SECURITY;

-- 4) Helper functions (SECURITY DEFINER to avoid recursion)

-- Get the user's current org_id (first org they belong to)
CREATE OR REPLACE FUNCTION public.get_user_org_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.organization_members
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Check if user is member of a specific org
CREATE OR REPLACE FUNCTION public.is_org_member(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id AND org_id = _org_id
  )
$$;

-- Check if user has a specific org role
CREATE OR REPLACE FUNCTION public.has_org_role(_user_id uuid, _org_id uuid, _role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id AND org_id = _org_id
    AND (role = _role OR role = 'org_owner')
  )
$$;

-- Check if user is org admin or owner for any org
CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = _user_id AND org_id = _org_id
    AND role IN ('org_owner', 'org_admin')
  )
$$;

-- 5) Add org_id to all tenant tables (nullable first for backfill)

ALTER TABLE public.cohorts ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.training_sessions ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.document_templates ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.evaluation_forms ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.evaluation_responses ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.positionnement_tests ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.qcm_exams ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);
ALTER TABLE public.exercises ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.organizations(id);

-- Indexes on org_id
CREATE INDEX IF NOT EXISTS idx_cohorts_org ON public.cohorts(org_id);
CREATE INDEX IF NOT EXISTS idx_profiles_org ON public.profiles(org_id);
CREATE INDEX IF NOT EXISTS idx_training_sessions_org ON public.training_sessions(org_id);
CREATE INDEX IF NOT EXISTS idx_documents_org ON public.documents(org_id);
CREATE INDEX IF NOT EXISTS idx_notifications_org ON public.notifications(org_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_forms_org ON public.evaluation_forms(org_id);
CREATE INDEX IF NOT EXISTS idx_courses_org ON public.courses(org_id);

-- 6) RLS for organizations
CREATE POLICY "Super admins can manage all orgs" ON public.organizations
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Members can view own org" ON public.organizations
  FOR SELECT TO authenticated USING (is_org_member(auth.uid(), id));

-- 7) RLS for organization_members
CREATE POLICY "Super admins can manage all members" ON public.organization_members
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Org admins can manage own org members" ON public.organization_members
  FOR ALL TO authenticated USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Members can view own org members" ON public.organization_members
  FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));

-- 8) RLS for org_branding
CREATE POLICY "Super admins can manage all branding" ON public.org_branding
  FOR ALL TO authenticated USING (has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Org admins can manage own branding" ON public.org_branding
  FOR ALL TO authenticated USING (is_org_admin(auth.uid(), org_id));

CREATE POLICY "Members can view own org branding" ON public.org_branding
  FOR SELECT TO authenticated USING (is_org_member(auth.uid(), org_id));
