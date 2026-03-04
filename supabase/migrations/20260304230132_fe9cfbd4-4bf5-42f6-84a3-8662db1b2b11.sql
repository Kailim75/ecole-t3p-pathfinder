
-- Step 1: Create tables first
CREATE TABLE public.cohorts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  formation_type public.formation_type NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cohort_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_in_cohort text NOT NULL DEFAULT 'learner',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cohort_id, user_id)
);

-- Step 2: Enable RLS
ALTER TABLE public.cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cohort_members ENABLE ROW LEVEL SECURITY;

-- Step 3: Indexes
CREATE INDEX idx_cohort_members_cohort_id ON public.cohort_members(cohort_id);
CREATE INDEX idx_cohort_members_user_id ON public.cohort_members(user_id);
CREATE INDEX idx_cohorts_formation_type ON public.cohorts(formation_type);

-- Step 4: RLS policies for cohorts
CREATE POLICY "Admins can manage cohorts" ON public.cohorts FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Formateurs can view assigned cohorts" ON public.cohorts FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'formateur') AND EXISTS (
    SELECT 1 FROM public.cohort_members cm WHERE cm.cohort_id = cohorts.id AND cm.user_id = auth.uid() AND cm.role_in_cohort = 'trainer'
  )
);
CREATE POLICY "Learners can view own cohort" ON public.cohorts FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.cohort_members cm WHERE cm.cohort_id = cohorts.id AND cm.user_id = auth.uid() AND cm.role_in_cohort = 'learner'
  )
);

-- Step 5: RLS policies for cohort_members
CREATE POLICY "Admins can manage cohort members" ON public.cohort_members FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Formateurs can view their cohort members" ON public.cohort_members FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'formateur') AND (
    user_id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.cohort_members cm2 WHERE cm2.cohort_id = cohort_members.cohort_id AND cm2.user_id = auth.uid() AND cm2.role_in_cohort = 'trainer'
    )
  )
);
CREATE POLICY "Learners can view own cohort members" ON public.cohort_members FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.cohort_members cm2 WHERE cm2.cohort_id = cohort_members.cohort_id AND cm2.user_id = auth.uid() AND cm2.role_in_cohort = 'learner'
  )
);

-- Step 6: Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('submissions', 'submissions', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('course-assets', 'course-assets', true);

-- Step 7: Storage policies
CREATE POLICY "Users upload own submissions" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users view own submissions" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Formateurs view all submissions" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'submissions' AND (public.has_role(auth.uid(), 'formateur') OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Admins manage all submissions" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'submissions' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Anyone can view course assets" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'course-assets');
CREATE POLICY "Admins manage course assets" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'course-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update course assets" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'course-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete course assets" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'course-assets' AND public.has_role(auth.uid(), 'admin'));
