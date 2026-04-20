
-- RPC: Remove a member from the organization (soft removal)
CREATE OR REPLACE FUNCTION public.remove_org_member(p_org_id uuid, p_user_id uuid, p_note text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Only org admin/owner or super_admin
  IF NOT (is_org_admin(auth.uid(), p_org_id) OR has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- Prevent removing yourself
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot remove yourself';
  END IF;

  -- Prevent removing org_owner
  IF EXISTS (SELECT 1 FROM public.organization_members WHERE org_id = p_org_id AND user_id = p_user_id AND role = 'org_owner') THEN
    RAISE EXCEPTION 'Cannot remove the organization owner';
  END IF;

  -- Delete enrollments for this user in this org
  DELETE FROM public.enrollments WHERE user_id = p_user_id AND org_id = p_org_id;

  -- Delete user_training_context if org matches
  DELETE FROM public.user_training_context WHERE user_id = p_user_id AND org_id = p_org_id;

  -- Remove from organization_members
  DELETE FROM public.organization_members WHERE org_id = p_org_id AND user_id = p_user_id;

  -- Audit log
  INSERT INTO public.org_audit_log (org_id, actor_user_id, action, target_user_id, payload)
  VALUES (p_org_id, auth.uid(), 'member_removed', p_user_id, jsonb_build_object('note', p_note));

  RETURN jsonb_build_object('ok', true);
END;
$$;
