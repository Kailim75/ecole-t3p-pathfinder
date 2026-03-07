
-- Add graded_by column to exercise_submissions to track who graded
ALTER TABLE public.exercise_submissions 
ADD COLUMN IF NOT EXISTS graded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Remove duplicate unique constraints (cleanup)
ALTER TABLE public.course_progress DROP CONSTRAINT IF EXISTS course_progress_user_course_unique;
ALTER TABLE public.question_flags DROP CONSTRAINT IF EXISTS question_flags_user_question_unique;
