
-- RPC: create_enrollment_and_set_active (for learners)
CREATE OR REPLACE FUNCTION public.create_enrollment_and_set_active(p_formation_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_enrollment_id uuid;
BEGIN
  v_org_id := get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No org context';
  END IF;

  -- Verify formation exists, belongs to org, is active
  IF NOT EXISTS (
    SELECT 1 FROM public.formations
    WHERE id = p_formation_id AND org_id = v_org_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Formation not found or inactive';
  END IF;

  -- Check if already enrolled in this formation
  SELECT id INTO v_enrollment_id
  FROM public.enrollments
  WHERE user_id = auth.uid() AND formation_id = p_formation_id AND org_id = v_org_id AND status = 'active'
  LIMIT 1;

  IF v_enrollment_id IS NOT NULL THEN
    -- Idempotent: just set it active
    PERFORM public.set_active_enrollment(v_enrollment_id);
    RETURN v_enrollment_id;
  END IF;

  -- Create enrollment
  INSERT INTO public.enrollments (org_id, user_id, formation_id, status)
  VALUES (v_org_id, auth.uid(), p_formation_id, 'active')
  RETURNING id INTO v_enrollment_id;

  -- Set as active
  PERFORM public.set_active_enrollment(v_enrollment_id);

  RETURN v_enrollment_id;
END;
$$;

-- RPC: create_enrollment_for_user (for admins)
CREATE OR REPLACE FUNCTION public.create_enrollment_for_user(p_user_id uuid, p_formation_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_org_id uuid;
  v_enrollment_id uuid;
BEGIN
  v_org_id := get_user_org_id(auth.uid());
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No org context';
  END IF;

  -- Only org admins or super_admin
  IF NOT (is_org_admin(auth.uid(), v_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Verify formation exists in org
  IF NOT EXISTS (
    SELECT 1 FROM public.formations
    WHERE id = p_formation_id AND org_id = v_org_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Formation not found or inactive';
  END IF;

  -- Check user is member of org
  IF NOT is_org_member(p_user_id, v_org_id) THEN
    RAISE EXCEPTION 'User is not a member of this organization';
  END IF;

  -- Check existing enrollment
  SELECT id INTO v_enrollment_id
  FROM public.enrollments
  WHERE user_id = p_user_id AND formation_id = p_formation_id AND org_id = v_org_id AND status = 'active'
  LIMIT 1;

  IF v_enrollment_id IS NOT NULL THEN
    RETURN v_enrollment_id;
  END IF;

  INSERT INTO public.enrollments (org_id, user_id, formation_id, status)
  VALUES (v_org_id, p_user_id, p_formation_id, 'active')
  RETURNING id INTO v_enrollment_id;

  RETURN v_enrollment_id;
END;
$$;
