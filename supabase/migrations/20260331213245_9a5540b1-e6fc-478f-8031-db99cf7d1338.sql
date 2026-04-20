
CREATE OR REPLACE FUNCTION public.grade_exam_attempt(p_attempt_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt record;
  v_answers jsonb;
  v_total int := 0;
  v_correct int := 0;
  v_details jsonb := '[]'::jsonb;
  v_q record;
  v_correct_ids uuid[];
  v_user_ids uuid[];
  v_is_correct boolean;
  v_score int;
BEGIN
  SELECT * INTO v_attempt FROM public.exam_attempts WHERE id = p_attempt_id;
  IF v_attempt IS NULL THEN
    RAISE EXCEPTION 'Attempt not found';
  END IF;
  IF v_attempt.user_id != auth.uid() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  v_answers := COALESCE(v_attempt.answers, '{}'::jsonb);

  FOR v_q IN SELECT key as question_id, value as user_answer FROM jsonb_each(v_answers) LOOP
    v_total := v_total + 1;

    SELECT array_agg(id ORDER BY id) INTO v_correct_ids
    FROM public.qcm_choices
    WHERE question_id = v_q.question_id::uuid AND is_correct = true;

    SELECT array_agg(elem::uuid ORDER BY elem::uuid) INTO v_user_ids
    FROM jsonb_array_elements_text(v_q.user_answer) elem;

    v_is_correct := (v_correct_ids IS NOT NULL AND v_user_ids IS NOT NULL AND v_correct_ids = v_user_ids);

    IF v_is_correct THEN
      v_correct := v_correct + 1;
    END IF;

    v_details := v_details || jsonb_build_object(
      'question_id', v_q.question_id,
      'correct', v_is_correct,
      'correct_ids', to_jsonb(v_correct_ids),
      'user_ids', to_jsonb(v_user_ids)
    );
  END LOOP;

  v_score := CASE WHEN v_total > 0 THEN ROUND((v_correct::numeric / v_total) * 100) ELSE 0 END;

  UPDATE public.exam_attempts SET
    score = v_score,
    status = 'finished',
    finished_at = now(),
    answers = v_answers
  WHERE id = p_attempt_id;

  RETURN jsonb_build_object('score', v_score, 'correct', v_correct, 'total', v_total, 'details', v_details);
END;
$$;
