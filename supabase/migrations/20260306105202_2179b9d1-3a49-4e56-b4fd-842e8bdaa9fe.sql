
-- A) Add suspension columns to organizations
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS billing_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS grace_period_end timestamptz NULL,
  ADD COLUMN IF NOT EXISTS suspension_reason text NULL,
  ADD COLUMN IF NOT EXISTS suspension_note text NULL;

-- Add suspension columns to organization_members
ALTER TABLE public.organization_members
  ADD COLUMN IF NOT EXISTS access_status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS suspended_until timestamptz NULL,
  ADD COLUMN IF NOT EXISTS suspended_reason text NULL,
  ADD COLUMN IF NOT EXISTS suspended_note text NULL,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_organizations_billing_status ON public.organizations (billing_status);
CREATE INDEX IF NOT EXISTS idx_org_members_access_status ON public.organization_members (org_id, access_status);

-- Trigger for updated_at on organization_members
CREATE OR REPLACE TRIGGER trg_org_members_updated_at
  BEFORE UPDATE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- B) Security definer functions

-- is_org_billing_active: checks if the org billing is not blocked
CREATE OR REPLACE FUNCTION public.is_org_billing_active(_org_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT
      CASE
        WHEN o.billing_status = 'active' THEN true
        WHEN o.billing_status = 'past_due' THEN (o.grace_period_end IS NOT NULL AND now() <= o.grace_period_end)
        ELSE false
      END
    FROM public.organizations o WHERE o.id = _org_id),
    false
  )
$$;

-- is_member_access_active: checks if member is not suspended
CREATE OR REPLACE FUNCTION public.is_member_access_active(_user_id uuid, _org_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (SELECT
      CASE
        WHEN om.access_status = 'active' THEN true
        WHEN om.access_status = 'suspended' AND om.suspended_until IS NOT NULL AND now() > om.suspended_until THEN true
        ELSE false
      END
    FROM public.organization_members om
    WHERE om.user_id = _user_id AND om.org_id = _org_id
    LIMIT 1),
    false
  )
$$;

-- is_access_allowed: combined check
CREATE OR REPLACE FUNCTION public.is_access_allowed(_user_id uuid, _org_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path TO 'public'
AS $$
  SELECT
    CASE
      WHEN has_role(_user_id, 'super_admin'::app_role) THEN true
      ELSE is_org_member(_user_id, _org_id)
           AND is_org_billing_active(_org_id)
           AND is_member_access_active(_user_id, _org_id)
    END
$$;

-- Audit log table
CREATE TABLE IF NOT EXISTS public.org_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL,
  action text NOT NULL,
  target_user_id uuid NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.org_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org_audit_read_admin" ON public.org_audit_log
  FOR SELECT TO authenticated
  USING (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "org_audit_insert_admin" ON public.org_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (is_org_admin(auth.uid(), org_id) OR has_role(auth.uid(), 'super_admin'::app_role));

-- D) RPCs

-- suspend_organization
CREATE OR REPLACE FUNCTION public.suspend_organization(
  p_org_id uuid,
  p_reason text DEFAULT 'manual',
  p_note text DEFAULT NULL,
  p_grace_days int DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_status text;
BEGIN
  IF NOT (is_org_admin(auth.uid(), p_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_grace_days > 0 THEN
    v_status := 'past_due';
    UPDATE public.organizations SET
      billing_status = 'past_due',
      grace_period_end = now() + make_interval(days => p_grace_days),
      suspension_reason = p_reason,
      suspension_note = p_note,
      updated_at = now()
    WHERE id = p_org_id;
  ELSE
    v_status := 'suspended';
    UPDATE public.organizations SET
      billing_status = 'suspended',
      suspended_at = now(),
      grace_period_end = NULL,
      suspension_reason = p_reason,
      suspension_note = p_note,
      updated_at = now()
    WHERE id = p_org_id;
  END IF;

  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, payload)
  VALUES (p_org_id, auth.uid(), 'org_suspended', jsonb_build_object('status', v_status, 'reason', p_reason, 'note', p_note, 'grace_days', p_grace_days));

  RETURN jsonb_build_object('ok', true, 'status', v_status);
END;
$$;

-- reactivate_organization
CREATE OR REPLACE FUNCTION public.reactivate_organization(
  p_org_id uuid,
  p_note text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (is_org_admin(auth.uid(), p_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.organizations SET
    billing_status = 'active',
    suspended_at = NULL,
    grace_period_end = NULL,
    suspension_reason = NULL,
    suspension_note = p_note,
    updated_at = now()
  WHERE id = p_org_id;

  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, payload)
  VALUES (p_org_id, auth.uid(), 'org_reactivated', jsonb_build_object('note', p_note));

  RETURN jsonb_build_object('ok', true, 'status', 'active');
END;
$$;

-- suspend_member
CREATE OR REPLACE FUNCTION public.suspend_member(
  p_org_id uuid,
  p_user_id uuid,
  p_until timestamptz DEFAULT NULL,
  p_reason text DEFAULT 'manual',
  p_note text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (is_org_admin(auth.uid(), p_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.organization_members SET
    access_status = 'suspended',
    suspended_until = p_until,
    suspended_reason = p_reason,
    suspended_note = p_note,
    updated_at = now()
  WHERE org_id = p_org_id AND user_id = p_user_id;

  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, target_user_id, payload)
  VALUES (p_org_id, auth.uid(), 'member_suspended', p_user_id, jsonb_build_object('until', p_until, 'reason', p_reason, 'note', p_note));

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- reactivate_member
CREATE OR REPLACE FUNCTION public.reactivate_member(
  p_org_id uuid,
  p_user_id uuid,
  p_note text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT (is_org_admin(auth.uid(), p_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE public.organization_members SET
    access_status = 'active',
    suspended_until = NULL,
    suspended_reason = NULL,
    suspended_note = p_note,
    updated_at = now()
  WHERE org_id = p_org_id AND user_id = p_user_id;

  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, target_user_id, payload)
  VALUES (p_org_id, auth.uid(), 'member_reactivated', p_user_id, jsonb_build_object('note', p_note));

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- get_access_status RPC for frontend guard
CREATE OR REPLACE FUNCTION public.get_access_status()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_billing_status text;
  v_grace_end timestamptz;
  v_suspension_reason text;
  v_member_status text;
  v_suspended_until timestamptz;
  v_member_reason text;
BEGIN
  v_org_id := get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'no_org');
  END IF;

  -- super_admin bypass
  IF has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN jsonb_build_object('allowed', true, 'bypass', 'super_admin');
  END IF;

  SELECT billing_status, grace_period_end, suspension_reason
  INTO v_billing_status, v_grace_end, v_suspension_reason
  FROM public.organizations WHERE id = v_org_id;

  SELECT access_status, suspended_until, suspended_reason
  INTO v_member_status, v_suspended_until, v_member_reason
  FROM public.organization_members WHERE org_id = v_org_id AND user_id = auth.uid();

  -- Check org billing
  IF v_billing_status = 'suspended' THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'org_suspended', 'suspension_reason', v_suspension_reason);
  END IF;

  IF v_billing_status = 'past_due' AND (v_grace_end IS NULL OR now() > v_grace_end) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'org_past_due_expired', 'grace_period_end', v_grace_end);
  END IF;

  -- Check member
  IF v_member_status = 'suspended' AND (v_suspended_until IS NULL OR now() <= v_suspended_until) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'member_suspended', 'suspended_until', v_suspended_until, 'suspension_reason', v_member_reason);
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'billing_status', v_billing_status,
    'grace_period_end', v_grace_end
  );
END;
$$;
