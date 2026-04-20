
-- Add status column to cohorts for publish/unpublish
ALTER TABLE public.cohorts ADD COLUMN status text NOT NULL DEFAULT 'draft';

-- Add status column to training_sessions for publish/unpublish
ALTER TABLE public.training_sessions ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft';
