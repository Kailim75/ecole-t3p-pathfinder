
-- Trigger: when exercise_submissions is updated to graded, create notification for apprenant
CREATE OR REPLACE FUNCTION public.notify_correction_posted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_exercise_title text;
BEGIN
  -- Only fire when status changes to something other than 'en_attente' and grade is set
  IF NEW.grade IS NOT NULL AND (OLD.grade IS NULL OR OLD.grade != NEW.grade) THEN
    SELECT title INTO v_exercise_title FROM public.exercises WHERE id = NEW.exercise_id;
    
    INSERT INTO public.notifications (user_id, type, title, message, action_url, metadata, status, read)
    VALUES (
      NEW.user_id,
      'correction_posted',
      'Correction disponible',
      'Votre exercice "' || COALESCE(v_exercise_title, '') || '" a été corrigé. Note: ' || NEW.grade || '/20',
      '/apprenant/exercices',
      jsonb_build_object('exercise_id', NEW.exercise_id, 'grade', NEW.grade, 'feedback', COALESCE(NEW.feedback, '')),
      'unread',
      false
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_correction_posted
AFTER UPDATE ON public.exercise_submissions
FOR EACH ROW
EXECUTE FUNCTION public.notify_correction_posted();

-- Trigger: after quiz/exam completed with score, create notification
CREATE OR REPLACE FUNCTION public.notify_exam_result()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_msg text;
  v_title text;
  v_recent_low_count integer;
BEGIN
  IF NEW.completed_at IS NOT NULL AND NEW.score IS NOT NULL AND (OLD.completed_at IS NULL) THEN
    IF NEW.score >= 70 THEN
      v_title := 'Bravo, vous êtes sur la bonne voie !';
      v_msg := 'Score de ' || ROUND(NEW.score) || '% - Continuez comme ça !';
    ELSE
      -- Check if 3 recent attempts below 70
      SELECT COUNT(*) INTO v_recent_low_count
      FROM public.qcm_attempts
      WHERE user_id = NEW.user_id AND score < 70 AND completed_at IS NOT NULL
      ORDER BY completed_at DESC
      LIMIT 3;
      
      v_title := 'Plan de rattrapage recommandé';
      v_msg := 'Score de ' || ROUND(NEW.score) || '% - Révisez vos erreurs pour progresser.';
    END IF;
    
    INSERT INTO public.notifications (user_id, type, title, message, action_url, status, read)
    VALUES (
      NEW.user_id,
      'exam_ready',
      v_title,
      v_msg,
      CASE WHEN NEW.score < 70 THEN '/apprenant/erreurs' ELSE '/apprenant/quiz' END,
      'unread',
      false
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_exam_result
AFTER UPDATE ON public.qcm_attempts
FOR EACH ROW
EXECUTE FUNCTION public.notify_exam_result();
