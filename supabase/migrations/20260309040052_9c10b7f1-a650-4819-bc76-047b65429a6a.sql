-- Table de relances automatiques intelligentes
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  reminder_type text NOT NULL, -- 'doc_missing', 'doc_rejected', 'module_abandoned', 'learner_inactive', 'admin_docs_pending', 'admin_blocked_learners'
  target_type text NOT NULL CHECK (target_type IN ('learner', 'admin')),
  target_user_id uuid NOT NULL,
  enrollment_id uuid REFERENCES public.enrollments(id) ON DELETE CASCADE,
  checklist_item_id uuid REFERENCES public.learner_doc_checklist(id) ON DELETE CASCADE,
  module_id uuid REFERENCES public.modules(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'resolved', 'cancelled')),
  payload jsonb NOT NULL DEFAULT '{}',
  send_count int NOT NULL DEFAULT 0,
  last_sent_at timestamptz,
  next_send_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index pour les lookups fréquents
CREATE INDEX idx_reminders_org_status ON public.reminders(org_id, status);
CREATE INDEX idx_reminders_target ON public.reminders(target_user_id, reminder_type, status);
CREATE INDEX idx_reminders_next_send ON public.reminders(next_send_at) WHERE status IN ('pending', 'sent');
CREATE INDEX idx_reminders_enrollment ON public.reminders(enrollment_id) WHERE enrollment_id IS NOT NULL;
CREATE INDEX idx_reminders_checklist ON public.reminders(checklist_item_id) WHERE checklist_item_id IS NOT NULL;

-- Contrainte d'unicité pour éviter les doublons actifs
CREATE UNIQUE INDEX idx_reminders_no_duplicate 
ON public.reminders(org_id, reminder_type, target_user_id, COALESCE(enrollment_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(checklist_item_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(module_id, '00000000-0000-0000-0000-000000000000'::uuid))
WHERE status IN ('pending', 'sent');

-- Trigger updated_at
CREATE TRIGGER tg_reminders_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- RLS
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

-- Policy: admins org peuvent tout voir
CREATE POLICY "Org admins can view org reminders"
  ON public.reminders FOR SELECT
  USING (public.is_org_admin(auth.uid(), org_id));

-- Policy: admins org peuvent modifier
CREATE POLICY "Org admins can manage org reminders"
  ON public.reminders FOR ALL
  USING (public.is_org_admin(auth.uid(), org_id));

-- Policy: learners voient leurs propres relances
CREATE POLICY "Learners can view own reminders"
  ON public.reminders FOR SELECT
  USING (target_user_id = auth.uid() AND target_type = 'learner');

-- Vue pour les relances à envoyer
CREATE OR REPLACE VIEW public.v_reminders_to_send AS
SELECT r.*
FROM public.reminders r
WHERE r.status IN ('pending', 'sent')
  AND (r.next_send_at IS NULL OR r.next_send_at <= now());

-- Fonction RPC pour marquer comme résolue
CREATE OR REPLACE FUNCTION public.resolve_reminder(p_reminder_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reminder record;
BEGIN
  SELECT * INTO v_reminder FROM public.reminders WHERE id = p_reminder_id;
  IF v_reminder IS NULL THEN RAISE EXCEPTION 'Reminder not found'; END IF;
  IF NOT is_org_admin(auth.uid(), v_reminder.org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;

  UPDATE public.reminders
  SET status = 'resolved', resolved_at = now(), updated_at = now()
  WHERE id = p_reminder_id;

  RETURN jsonb_build_object('ok', true, 'reminder_id', p_reminder_id);
END;
$$;

-- Fonction pour annuler une relance
CREATE OR REPLACE FUNCTION public.cancel_reminder(p_reminder_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reminder record;
BEGIN
  SELECT * INTO v_reminder FROM public.reminders WHERE id = p_reminder_id;
  IF v_reminder IS NULL THEN RAISE EXCEPTION 'Reminder not found'; END IF;
  IF NOT is_org_admin(auth.uid(), v_reminder.org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;

  UPDATE public.reminders
  SET status = 'cancelled', updated_at = now()
  WHERE id = p_reminder_id;

  RETURN jsonb_build_object('ok', true, 'reminder_id', p_reminder_id);
END;
$$;