-- Phase 3: Legacy cleanup — safe DROP sequence
-- Prerequisites verified: 0 rows in both tables, 0 code references, 0 edge function references

-- Step 1: Drop exercises.course_id FK and column (0 data uses it)
ALTER TABLE public.exercises DROP CONSTRAINT IF EXISTS exercises_course_id_fkey;
ALTER TABLE public.exercises DROP COLUMN IF EXISTS course_id;

-- Step 2: Drop legacy backfill function
DROP FUNCTION IF EXISTS public.backfill_courses_module_id();

-- Step 3: Drop course_progress (remove its FK constraints first)
ALTER TABLE public.course_progress DROP CONSTRAINT IF EXISTS course_progress_course_id_fkey;
ALTER TABLE public.course_progress DROP CONSTRAINT IF EXISTS course_progress_enrollment_id_fkey;
ALTER TABLE public.course_progress DROP CONSTRAINT IF EXISTS course_progress_user_id_fkey;
DROP TABLE IF EXISTS public.course_progress;

-- Step 4: Drop courses (remove its FK constraints first)
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_module_id_fkey;
ALTER TABLE public.courses DROP CONSTRAINT IF EXISTS courses_org_id_fkey;
DROP TABLE IF EXISTS public.courses;