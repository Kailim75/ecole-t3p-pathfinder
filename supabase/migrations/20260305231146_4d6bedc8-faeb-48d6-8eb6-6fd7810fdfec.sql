
-- Table prospects
CREATE TABLE public.prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'new',
  full_name text,
  phone text,
  email text,
  city text,
  notes text,
  assigned_to uuid,
  source text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_prospects_org_created ON public.prospects (org_id, created_at DESC);
CREATE INDEX idx_prospects_org_status ON public.prospects (org_id, status);

-- Trigger updated_at
CREATE TRIGGER set_prospects_updated_at
  BEFORE UPDATE ON public.prospects
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- RLS
ALTER TABLE public.prospects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "prospects_read_member"
  ON public.prospects FOR SELECT TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()) AND public.is_org_member(auth.uid(), org_id));

CREATE POLICY "prospects_insert_admin"
  ON public.prospects FOR INSERT TO authenticated
  WITH CHECK (org_id = public.get_user_org_id(auth.uid()) AND public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "prospects_update_admin"
  ON public.prospects FOR UPDATE TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()) AND public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (org_id = public.get_user_org_id(auth.uid()) AND public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "prospects_delete_admin"
  ON public.prospects FOR DELETE TO authenticated
  USING (org_id = public.get_user_org_id(auth.uid()) AND public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "prospects_super"
  ON public.prospects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'super_admin'::app_role));
