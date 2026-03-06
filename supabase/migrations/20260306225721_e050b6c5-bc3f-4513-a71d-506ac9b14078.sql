
-- 1) Update handle_new_user to auto-attach to the single org if only one exists
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_org_count int;
BEGIN
  -- Create profile
  INSERT INTO public.profiles (user_id, first_name, last_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'first_name', ''), COALESCE(NEW.raw_user_meta_data->>'last_name', ''));

  -- Create default role
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'apprenant');

  -- Auto-attach: if exactly one org exists, add user as org_learner
  SELECT COUNT(*) INTO v_org_count FROM public.organizations WHERE status = 'active';
  IF v_org_count = 1 THEN
    SELECT id INTO v_org_id FROM public.organizations WHERE status = 'active' LIMIT 1;
    INSERT INTO public.organization_members (org_id, user_id, role)
    VALUES (v_org_id, NEW.id, 'org_learner')
    ON CONFLICT DO NOTHING;

    -- Set active org context
    INSERT INTO public.user_org_context (user_id, active_org_id, updated_at)
    VALUES (NEW.id, v_org_id, now())
    ON CONFLICT (user_id) DO UPDATE SET active_org_id = v_org_id, updated_at = now();
  END IF;

  RETURN NEW;
END;
$$;

-- 2) RPC for admin to attach an orphan user to their org
CREATE OR REPLACE FUNCTION public.attach_user_to_org(p_user_id uuid, p_role text DEFAULT 'org_learner')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
BEGIN
  v_org_id := get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No org context';
  END IF;

  IF NOT (is_org_admin(auth.uid(), v_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Verify user exists in profiles
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Add to org
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (v_org_id, p_user_id, p_role)
  ON CONFLICT DO NOTHING;

  -- Set active org context for the user
  INSERT INTO public.user_org_context (user_id, active_org_id, updated_at)
  VALUES (p_user_id, v_org_id, now())
  ON CONFLICT (user_id) DO UPDATE SET active_org_id = v_org_id, updated_at = now();

  -- Audit
  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, target_user_id, payload)
  VALUES (v_org_id, auth.uid(), 'member_attached', p_user_id, jsonb_build_object('role', p_role));

  RETURN jsonb_build_object('ok', true, 'org_id', v_org_id);
END;
$$;

-- 3) RPC to list orphan profiles (not in any org) - for admin use
CREATE OR REPLACE FUNCTION public.list_orphan_profiles()
RETURNS TABLE(user_id uuid, first_name text, last_name text, phone text, created_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.user_id, p.first_name, p.last_name, p.phone, p.created_at
  FROM public.profiles p
  LEFT JOIN public.organization_members om ON om.user_id = p.user_id
  WHERE om.id IS NULL
  ORDER BY p.created_at DESC;
$$;
