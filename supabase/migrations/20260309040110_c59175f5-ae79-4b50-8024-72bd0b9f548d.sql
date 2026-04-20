-- Fix security definer view warning
DROP VIEW IF EXISTS public.v_reminders_to_send;

CREATE OR REPLACE VIEW public.v_reminders_to_send 
WITH (security_invoker = true) AS
SELECT r.*
FROM public.reminders r
WHERE r.status IN ('pending', 'sent')
  AND (r.next_send_at IS NULL OR r.next_send_at <= now());