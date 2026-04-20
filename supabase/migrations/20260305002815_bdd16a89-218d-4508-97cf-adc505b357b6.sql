
-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_badges_user_id ON public.user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_badge_key ON public.user_badges(badge_key);

-- Allow authenticated users to INSERT their own notifications (for client-side badge attribution)
-- Check if policy exists first by using CREATE OR REPLACE pattern
DO $$
BEGIN
  -- Drop the restrictive insert policy if it exists
  BEGIN
    DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END $$;

-- Create a new INSERT policy that allows users to insert their own notifications
CREATE POLICY "Users can insert own notifications" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
