
-- Fix infinite recursion: cohort_members policies reference cohorts which reference cohort_members
-- Solution: create a SECURITY DEFINER helper to check cohort membership without triggering RLS

CREATE OR REPLACE FUNCTION public.is_cohort_member(_user_id uuid, _cohort_id uuid, _role text DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cohort_members
    WHERE user_id = _user_id
      AND cohort_id = _cohort_id
      AND (_role IS NULL OR role_in_cohort = _role)
  )
$$;

-- Drop problematic policies on cohort_members
DROP POLICY IF EXISTS "Learners can view own cohort members" ON public.cohort_members;
DROP POLICY IF EXISTS "Formateurs can view their cohort members" ON public.cohort_members;

-- Recreate without recursion using SECURITY DEFINER function
CREATE POLICY "Learners can view own cohort members"
ON public.cohort_members FOR SELECT
TO authenticated
USING (
  is_cohort_member(auth.uid(), cohort_id, 'learner')
);

CREATE POLICY "Formateurs can view their cohort members"
ON public.cohort_members FOR SELECT
TO authenticated
USING (
  is_cohort_member(auth.uid(), cohort_id, 'trainer')
);

-- Also fix cohorts policies that reference cohort_members (causing the other side of recursion)
DROP POLICY IF EXISTS "Learners can view own cohort" ON public.cohorts;
DROP POLICY IF EXISTS "Formateurs can view assigned cohorts" ON public.cohorts;

CREATE POLICY "Learners can view own cohort"
ON public.cohorts FOR SELECT
TO authenticated
USING (
  is_cohort_member(auth.uid(), id, 'learner')
);

CREATE POLICY "Formateurs can view assigned cohorts"
ON public.cohorts FOR SELECT
TO authenticated
USING (
  is_cohort_member(auth.uid(), id, 'trainer')
);
