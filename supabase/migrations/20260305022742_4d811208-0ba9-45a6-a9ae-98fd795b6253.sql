
-- A) user_org_context table
CREATE TABLE public.user_org_context (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  active_org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_org_context ENABLE ROW LEVEL SECURITY;

-- Users can read/update their own context
CREATE POLICY "Users can view own org context"
  ON public.user_org_context FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own org context"
  ON public.user_org_context FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own org context"
  ON public.user_org_context FOR UPDATE
  USING (auth.uid() = user_id);

-- Admins can view all
CREATE POLICY "Admins can view all org context"
  ON public.user_org_context FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- B) RPC set_active_org
CREATE OR REPLACE FUNCTION public.set_active_org(_org_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_name text;
BEGIN
  -- Check membership
  SELECT om.role INTO v_role
  FROM public.organization_members om
  WHERE om.user_id = auth.uid() AND om.org_id = _org_id;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Not a member of this organization';
  END IF;

  -- Check org is active
  SELECT o.name INTO v_name
  FROM public.organizations o
  WHERE o.id = _org_id AND o.status = 'active';

  IF v_name IS NULL THEN
    RAISE EXCEPTION 'Organization not found or suspended';
  END IF;

  -- Upsert context
  INSERT INTO public.user_org_context (user_id, active_org_id, updated_at)
  VALUES (auth.uid(), _org_id, now())
  ON CONFLICT (user_id)
  DO UPDATE SET active_org_id = EXCLUDED.active_org_id, updated_at = now();

  RETURN jsonb_build_object(
    'active_org_id', _org_id,
    'org_name', v_name,
    'role', v_role
  );
END;
$$;

-- C) Update get_user_org_id to use user_org_context first
CREATE OR REPLACE FUNCTION public.get_user_org_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT active_org_id FROM public.user_org_context WHERE user_id = _user_id),
    (SELECT org_id FROM public.organization_members WHERE user_id = _user_id LIMIT 1)
  )
$$;
