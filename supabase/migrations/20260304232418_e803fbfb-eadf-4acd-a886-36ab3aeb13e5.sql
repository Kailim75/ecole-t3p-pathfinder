
-- Add unique constraint on question_flags to prevent duplicate flags
-- First remove any existing duplicates (keep oldest)
DELETE FROM public.question_flags a
USING public.question_flags b
WHERE a.id > b.id
  AND a.user_id = b.user_id
  AND a.question_id = b.question_id;

-- Add unique constraint
ALTER TABLE public.question_flags
ADD CONSTRAINT question_flags_user_question_unique UNIQUE (user_id, question_id);
