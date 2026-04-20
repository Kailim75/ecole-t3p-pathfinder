
-- RPC: get_platform_health (org-scoped, security definer)
CREATE OR REPLACE FUNCTION public.get_platform_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_result jsonb;
  v_formations_count int;
  v_modules_count int;
  v_mappings_count int;
  v_active_enrollments int;
  v_missing_enrollments int;
  v_modules_with_pdf int;
  v_modules_missing_pdf jsonb;
  v_modules_with_quiz int;
  v_modules_missing_quiz jsonb;
  v_exams_by_formation jsonb;
  v_certs_issued int;
  v_eligible_without_cert int;
  v_strict_mode boolean;
BEGIN
  v_org_id := get_user_org_id(v_user_id);
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'No org context';
  END IF;
  IF NOT is_org_admin(v_user_id, v_org_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  -- SEED
  SELECT count(*) INTO v_formations_count FROM formations WHERE org_id = v_org_id;
  SELECT count(*) INTO v_modules_count FROM modules WHERE org_id = v_org_id;
  SELECT count(*) INTO v_mappings_count FROM formation_modules WHERE org_id = v_org_id;

  -- ENROLLMENTS
  SELECT count(*) INTO v_active_enrollments
  FROM enrollments WHERE org_id = v_org_id AND status = 'active';

  SELECT count(*) INTO v_missing_enrollments
  FROM organization_members om
  WHERE om.org_id = v_org_id AND om.role = 'apprenant' AND om.status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM enrollments e WHERE e.user_id = om.user_id AND e.org_id = v_org_id AND e.status = 'active'
    );

  -- PDF
  SELECT count(DISTINCT ma.module_id) INTO v_modules_with_pdf
  FROM module_assets ma
  JOIN modules m ON m.id = ma.module_id
  WHERE ma.org_id = v_org_id AND ma.asset_type = 'course_pdf' AND ma.status = 'published';

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'title', m.title)), '[]'::jsonb)
  INTO v_modules_missing_pdf
  FROM modules m
  WHERE m.org_id = v_org_id
    AND NOT EXISTS (
      SELECT 1 FROM module_assets ma
      WHERE ma.module_id = m.id AND ma.org_id = v_org_id AND ma.asset_type = 'course_pdf' AND ma.status = 'published'
    );

  -- QCM (quiz = qcm_questions grouped by module)
  SELECT count(DISTINCT q.module_id) INTO v_modules_with_quiz
  FROM qcm_questions q
  WHERE q.org_id = v_org_id AND q.status = 'published';

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', m.id, 'code', m.code, 'title', m.title)), '[]'::jsonb)
  INTO v_modules_missing_quiz
  FROM modules m
  WHERE m.org_id = v_org_id
    AND NOT EXISTS (
      SELECT 1 FROM qcm_questions q
      WHERE q.module_id = m.id AND q.org_id = v_org_id AND q.status = 'published'
    );

  -- EXAMS by formation
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'formation_id', f.id,
    'formation_code', f.code,
    'formation_name', f.name,
    'has_exam', EXISTS (SELECT 1 FROM exams ex WHERE ex.formation_id = f.id AND ex.org_id = v_org_id AND ex.is_published = true),
    'question_count', (SELECT count(*) FROM exam_question_sets eqs JOIN exams ex2 ON ex2.id = eqs.exam_id WHERE ex2.formation_id = f.id AND ex2.org_id = v_org_id),
    'available_questions', (
      SELECT count(*) FROM qcm_questions qq
      JOIN formation_modules fm2 ON fm2.module_id = qq.module_id AND fm2.formation_id = f.id
      WHERE qq.org_id = v_org_id AND qq.status = 'published'
    )
  )), '[]'::jsonb)
  INTO v_exams_by_formation
  FROM formations f
  WHERE f.org_id = v_org_id AND f.is_active = true;

  -- CERTIFICATES
  SELECT count(*) INTO v_certs_issued FROM certificates WHERE org_id = v_org_id AND status = 'issued';

  SELECT count(*) INTO v_eligible_without_cert
  FROM enrollments en
  WHERE en.org_id = v_org_id AND en.status = 'active'
    AND NOT EXISTS (SELECT 1 FROM certificates c WHERE c.enrollment_id = en.id AND c.status = 'issued')
    AND NOT EXISTS (
      SELECT 1 FROM formation_modules fm
      WHERE fm.formation_id = en.formation_id AND fm.is_required = true
        AND NOT EXISTS (
          SELECT 1 FROM module_progress mp WHERE mp.enrollment_id = en.id AND mp.module_id = fm.module_id AND mp.status = 'completed'
        )
    )
    AND EXISTS (
      SELECT 1 FROM exam_attempts ea
      JOIN exams ex ON ex.id = ea.exam_id
      WHERE ex.formation_id = en.formation_id AND ex.org_id = v_org_id
        AND ea.user_id = en.user_id AND ea.status = 'finished' AND ea.score >= ex.pass_score
    );

  -- STRICT MODE
  SELECT lms_strict_mode INTO v_strict_mode FROM organizations WHERE id = v_org_id;

  v_result := jsonb_build_object(
    'seed', jsonb_build_object('formations', v_formations_count, 'modules', v_modules_count, 'mappings', v_mappings_count, 'ok', v_formations_count > 0 AND v_modules_count > 0 AND v_mappings_count > 0),
    'enrollments', jsonb_build_object('active', v_active_enrollments, 'missing', v_missing_enrollments, 'ok', v_missing_enrollments = 0),
    'pdf', jsonb_build_object('modules_with_pdf', v_modules_with_pdf, 'modules_missing_pdf', v_modules_missing_pdf, 'ok', jsonb_array_length(v_modules_missing_pdf) = 0),
    'qcm', jsonb_build_object('modules_with_quiz', v_modules_with_quiz, 'modules_missing_quiz', v_modules_missing_quiz, 'ok', jsonb_array_length(v_modules_missing_quiz) = 0),
    'exams', jsonb_build_object('by_formation', v_exams_by_formation, 'ok', NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_exams_by_formation) el WHERE (el->>'has_exam')::boolean = false)),
    'certificates', jsonb_build_object('issued', v_certs_issued, 'eligible_without_cert', v_eligible_without_cert, 'ok', v_eligible_without_cert = 0),
    'strict_mode', jsonb_build_object('enabled', v_strict_mode)
  );

  RETURN v_result;
END;
$function$;

-- RPC: fix_run_seed
CREATE OR REPLACE FUNCTION public.fix_run_seed()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_org_id uuid;
BEGIN
  v_org_id := get_user_org_id(v_user_id);
  IF NOT is_org_admin(v_user_id, v_org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM seed_t3p_formations_for_org(v_org_id);
  RETURN jsonb_build_object('success', true);
END;
$function$;

-- RPC: fix_generate_missing_exams
CREATE OR REPLACE FUNCTION public.fix_generate_missing_exams(
  p_question_count int DEFAULT 40,
  p_duration_min int DEFAULT 60,
  p_pass_score int DEFAULT 70,
  p_max_attempts int DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_created int := 0;
  v_skipped int := 0;
  v_formation record;
  v_exam_id uuid;
  v_available int;
  v_q record;
  v_idx int;
BEGIN
  v_org_id := get_user_org_id(v_user_id);
  IF NOT is_org_admin(v_user_id, v_org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;

  FOR v_formation IN
    SELECT f.id, f.code, f.name
    FROM formations f
    WHERE f.org_id = v_org_id AND f.is_active = true
      AND NOT EXISTS (SELECT 1 FROM exams ex WHERE ex.formation_id = f.id AND ex.org_id = v_org_id AND ex.is_published = true)
  LOOP
    -- Count available questions for this formation
    SELECT count(*) INTO v_available
    FROM qcm_questions qq
    JOIN formation_modules fm ON fm.module_id = qq.module_id AND fm.formation_id = v_formation.id
    WHERE qq.org_id = v_org_id AND qq.status = 'published';

    IF v_available < p_question_count THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    INSERT INTO exams (org_id, formation_id, title, question_count, duration_min, pass_score, max_attempts, is_published)
    VALUES (v_org_id, v_formation.id, 'Examen blanc — ' || v_formation.name, p_question_count, p_duration_min, p_pass_score, p_max_attempts, true)
    RETURNING id INTO v_exam_id;

    -- Attach random questions
    v_idx := 0;
    FOR v_q IN
      SELECT qq.id
      FROM qcm_questions qq
      JOIN formation_modules fm ON fm.module_id = qq.module_id AND fm.formation_id = v_formation.id
      WHERE qq.org_id = v_org_id AND qq.status = 'published'
      ORDER BY random()
      LIMIT p_question_count
    LOOP
      INSERT INTO exam_question_sets (exam_id, question_id, org_id, order_index)
      VALUES (v_exam_id, v_q.id, v_org_id, v_idx);
      v_idx := v_idx + 1;
    END LOOP;

    v_created := v_created + 1;
  END LOOP;

  RETURN jsonb_build_object('created', v_created, 'skipped_insufficient_questions', v_skipped);
END;
$function$;

-- RPC: fix_issue_missing_certificates
CREATE OR REPLACE FUNCTION public.fix_issue_missing_certificates()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_issued int := 0;
  v_enrollment record;
  v_result jsonb;
BEGIN
  v_org_id := get_user_org_id(v_user_id);
  IF NOT is_org_admin(v_user_id, v_org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;

  FOR v_enrollment IN
    SELECT en.id
    FROM enrollments en
    WHERE en.org_id = v_org_id AND en.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM certificates c WHERE c.enrollment_id = en.id AND c.status = 'issued')
      AND NOT EXISTS (
        SELECT 1 FROM formation_modules fm
        WHERE fm.formation_id = en.formation_id AND fm.is_required = true
          AND NOT EXISTS (
            SELECT 1 FROM module_progress mp WHERE mp.enrollment_id = en.id AND mp.module_id = fm.module_id AND mp.status = 'completed'
          )
      )
      AND EXISTS (
        SELECT 1 FROM exam_attempts ea
        JOIN exams ex ON ex.id = ea.exam_id
        WHERE ex.formation_id = en.formation_id AND ex.org_id = v_org_id
          AND ea.user_id = en.user_id AND ea.status = 'finished' AND ea.score >= ex.pass_score
      )
  LOOP
    SELECT check_and_issue_certificate(v_enrollment.id) INTO v_result;
    IF (v_result->>'issued')::boolean = true OR (v_result->>'already_issued')::boolean = true THEN
      v_issued := v_issued + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('issued', v_issued);
END;
$function$;

-- RPC: toggle_strict_mode
CREATE OR REPLACE FUNCTION public.toggle_strict_mode(p_enabled boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_org_id uuid;
BEGIN
  v_org_id := get_user_org_id(v_user_id);
  IF NOT is_org_admin(v_user_id, v_org_id) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  UPDATE organizations SET lms_strict_mode = p_enabled WHERE id = v_org_id;
  RETURN jsonb_build_object('success', true, 'strict_mode', p_enabled);
END;
$function$;
