
-- 1) Enhance notifications table
ALTER TABLE public.notifications 
  ADD COLUMN IF NOT EXISTS type text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS action_url text,
  ADD COLUMN IF NOT EXISTS metadata jsonb,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'unread';

-- Migrate existing boolean read to status
UPDATE public.notifications SET status = CASE WHEN read = true THEN 'read' ELSE 'unread' END;

-- 2) Create notification_preferences table
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email_enabled boolean NOT NULL DEFAULT true,
  inapp_enabled boolean NOT NULL DEFAULT true,
  digest_mode text NOT NULL DEFAULT 'daily',
  quiet_hours_start integer,
  quiet_hours_end integer,
  types_disabled text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own preferences"
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can upsert own preferences"
  ON public.notification_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON public.notification_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all preferences"
  ON public.notification_preferences FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 3) Create email_notifications_log table
CREATE TABLE IF NOT EXISTS public.email_notifications_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  notification_id uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
  template_key text NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  provider_message_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_notifications_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own email logs"
  ON public.email_notifications_log FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage email logs"
  ON public.email_notifications_log FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 4) Update notifications RLS: formateurs can see their own notifs
CREATE POLICY "Formateurs can view own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'formateur'::app_role) AND auth.uid() = user_id);

-- 5) Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
