
-- Sprint 2: Vue convergente de progression apprenant + fonction backfill courses.module_id

-- 1. Vue convergente v_learner_progress (security_invoker = on pour RLS)
CREATE OR REPLACE VIEW public.v_learner_progress
WITH (security_invoker = on)
AS
SELECT
  e.id AS enrollment_id,
  e.user_id,
  e.formation_id,
  e.org_id,
  e.cohort_id,
  e.status AS enrollment_status,
  f.name AS formation_name,
  f.code AS formation_code,
  fm.module_id,
  fm.order_index AS module_order,
  fm.is_required,
  m.code AS module_code,
  m.title AS module_title,
  mp.id AS module_progress_id,
  COALESCE(mp.status, 'locked') AS module_status,
  COALESCE(mp.progress_percent, 0) AS module_progress_percent,
  mp.last_seen_at AS module_last_seen,
  -- Lesson stats
  (SELECT count(*) FROM module_lessons ml WHERE ml.module_id = fm.module_id AND ml.org_id = e.org_id AND ml.is_published = true) AS total_lessons,
  (SELECT count(*) FROM lesson_progress lp WHERE lp.enrollment_id = e.id AND lp.module_id = fm.module_id AND lp.status = 'completed') AS completed_lessons,
  -- Quiz stats  
  (SELECT count(*) FROM qcm_quizzes qq WHERE qq.module_id = fm.module_id AND qq.is_published = true) AS total_quizzes,
  (SELECT max(qa.score) FROM qcm_attempts qa 
   JOIN qcm_quizzes qq ON qq.id = qa.exam_id 
   WHERE qq.module_id = fm.module_id AND qa.user_id = e.user_id AND qa.completed_at IS NOT NULL) AS best_quiz_score
FROM enrollments e
JOIN formations f ON f.id = e.formation_id
JOIN formation_modules fm ON fm.formation_id = e.formation_id
JOIN modules m ON m.id = fm.module_id
LEFT JOIN module_progress mp ON mp.enrollment_id = e.id AND mp.module_id = fm.module_id
WHERE e.status = 'active';

-- 2. Fonction backfill idempotente courses.module_id (pour usage futur)
CREATE OR REPLACE FUNCTION public.backfill_courses_module_id()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_matched int := 0;
  v_unmatched int := 0;
  v_skipped int := 0;
  v_course record;
  v_module_id uuid;
BEGIN
  FOR v_course IN
    SELECT c.id, c.module, c.org_id
    FROM courses c
    WHERE c.module_id IS NULL AND c.org_id IS NOT NULL
  LOOP
    -- Try exact title match first, then partial
    SELECT m.id INTO v_module_id
    FROM modules m
    WHERE m.org_id = v_course.org_id
      AND (m.title = v_course.module OR m.code = v_course.module OR m.title ILIKE '%' || v_course.module || '%')
    LIMIT 1;

    IF v_module_id IS NOT NULL THEN
      UPDATE courses SET module_id = v_module_id WHERE id = v_course.id;
      v_matched := v_matched + 1;
    ELSE
      v_unmatched := v_unmatched + 1;
    END IF;
  END LOOP;

  SELECT count(*) INTO v_skipped FROM courses WHERE module_id IS NOT NULL;

  RETURN jsonb_build_object(
    'matched', v_matched,
    'unmatched', v_unmatched,
    'already_mapped', v_skipped
  );
END;
$$;
