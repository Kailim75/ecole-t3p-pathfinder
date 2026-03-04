
-- Add unique constraint for upsert on course_progress
ALTER TABLE public.course_progress ADD CONSTRAINT course_progress_user_course_unique UNIQUE (user_id, course_id);

-- Allow users to delete their own progress (for toggle)
CREATE POLICY "Users can delete their own progress" ON public.course_progress FOR DELETE TO authenticated USING (auth.uid() = user_id);
