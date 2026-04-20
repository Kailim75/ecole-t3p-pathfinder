
-- org_invites table
CREATE TABLE public.org_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'org_staff',
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  invited_by uuid NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT org_invites_role_check CHECK (role IN ('org_admin','org_trainer','org_staff','org_learner'))
);

CREATE INDEX idx_org_invites_org ON public.org_invites(org_id);
CREATE INDEX idx_org_invites_token ON public.org_invites(token_hash);
CREATE UNIQUE INDEX idx_org_invites_pending ON public.org_invites(org_id, email) WHERE accepted_at IS NULL;

ALTER TABLE public.org_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can manage own invites" ON public.org_invites FOR ALL
  USING (public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "Super admins can manage all invites" ON public.org_invites FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'::app_role));

-- content_packs table
CREATE TABLE public.content_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  scope text NOT NULL DEFAULT 'global' CHECK (scope IN ('global','org')),
  org_id uuid REFERENCES public.organizations(id),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.content_packs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can manage all packs" ON public.content_packs FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Org admins can view global packs" ON public.content_packs FOR SELECT
  USING (scope = 'global');

CREATE POLICY "Org admins can manage own packs" ON public.content_packs FOR ALL
  USING (public.is_org_admin(auth.uid(), org_id));

-- content_pack_items table
CREATE TABLE public.content_pack_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pack_id uuid NOT NULL REFERENCES public.content_packs(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.content_pack_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super admins can manage all pack items" ON public.content_pack_items FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Readable via pack access" ON public.content_pack_items FOR SELECT
  USING (pack_id IN (SELECT id FROM public.content_packs WHERE scope = 'global' OR public.is_org_admin(auth.uid(), org_id)));

-- app_events table
CREATE TABLE public.app_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.organizations(id),
  type text NOT NULL,
  level text NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')),
  message text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_app_events_org ON public.app_events(org_id, created_at DESC);

ALTER TABLE public.app_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins can view own events" ON public.app_events FOR SELECT
  USING (public.is_org_admin(auth.uid(), org_id));

CREATE POLICY "Super admins can manage all events" ON public.app_events FOR ALL
  USING (public.has_role(auth.uid(), 'super_admin'::app_role));

-- RPC accept_org_invite
CREATE OR REPLACE FUNCTION public.accept_org_invite(_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite record;
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_invite FROM public.org_invites
  WHERE token_hash = _token_hash AND accepted_at IS NULL AND expires_at > now()
  LIMIT 1;

  IF v_invite IS NULL THEN
    RAISE EXCEPTION 'Invitation invalide ou expirée';
  END IF;

  -- Add to org members (ignore if already exists)
  INSERT INTO public.organization_members (org_id, user_id, role)
  VALUES (v_invite.org_id, v_user_id, v_invite.role)
  ON CONFLICT DO NOTHING;

  -- Mark accepted
  UPDATE public.org_invites SET accepted_at = now() WHERE id = v_invite.id;

  -- Set active org
  PERFORM public.set_active_org(v_invite.org_id);

  RETURN jsonb_build_object('ok', true, 'org_id', v_invite.org_id);
END;
$$;
