-- Quiz pass marks. Keep in step with supabase/functions/_shared/passMark.ts.
--   non-mock quizzes (and attempts with no quiz): 80 out of 100
--   mock exams, objective-test courses:           100 out of 150 (CIMA standard, applied proportionally)
--   mock exams, case-study courses:               80 out of 150 (CIMA standard, applied proportionally)
-- Whole-number arithmetic only, so no rounding can turn a fail into a pass.
CREATE OR REPLACE FUNCTION public.quiz_attempt_passed(
  p_score integer,
  p_max_score integer,
  p_quiz_type text,
  p_course_slug text
)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path = public
AS $function$
  SELECT CASE
    WHEN p_score IS NULL OR p_max_score IS NULL OR p_max_score <= 0 THEN false
    WHEN p_quiz_type IS NOT DISTINCT FROM 'mock_exam'
      AND p_course_slug IN ('ocs-operational-case-study', 'mcs-management-case-study', 'scs-strategic-case-study')
      THEN p_score::bigint * 150 >= 80 * p_max_score::bigint
    WHEN p_quiz_type IS NOT DISTINCT FROM 'mock_exam'
      THEN p_score::bigint * 150 >= 100 * p_max_score::bigint
    ELSE p_score::bigint * 100 >= 80 * p_max_score::bigint
  END;
$function$;

REVOKE ALL ON FUNCTION public.quiz_attempt_passed(integer, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quiz_attempt_passed(integer, integer, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.evaluate_my_badges()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_awarded integer := 0;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  WITH stats AS (
    SELECT
      (SELECT count(DISTINCT lp.lesson_id) FROM public.lesson_progress lp
        WHERE lp.user_id = v_user AND lp.completed) AS lessons_completed,
      (SELECT count(DISTINCT qa.quiz_id) FROM public.quiz_attempts qa
        LEFT JOIN public.quizzes q ON q.id = qa.quiz_id
        LEFT JOIN public.courses c ON c.id = q.course_id
        WHERE qa.user_id = v_user
          AND public.quiz_attempt_passed(qa.score, qa.max_score, q.quiz_type, c.slug)) AS quizzes_passed,
      (SELECT count(*) FROM public.quiz_attempts qa
        WHERE qa.user_id = v_user AND qa.max_score > 0
          AND qa.score >= qa.max_score) AS perfect_scores,
      (SELECT count(*) FROM public.enrollments e
        WHERE e.user_id = v_user AND e.completed_at IS NOT NULL) AS courses_completed,
      (SELECT coalesce(max(greatest(coalesce(s.longest_streak, 0), coalesce(s.current_streak, 0))), 0)
        FROM public.user_streaks s WHERE s.user_id = v_user) AS streak_days,
      (SELECT count(*) FROM public.discussion_posts dp WHERE dp.user_id = v_user) AS posts_created,
      (SELECT coalesce(sum(dp.upvotes), 0) FROM public.discussion_posts dp
        WHERE dp.user_id = v_user) AS upvotes_received,
      (SELECT coalesce(sum(ss.duration_minutes), 0) / 60 FROM public.study_sessions ss
        WHERE ss.user_id = v_user) AS study_hours
  ),
  earned AS (
    SELECT b.id
    FROM public.badges b
    CROSS JOIN stats s
    WHERE b.requirement_value <= CASE b.requirement_type
      WHEN 'lessons_completed' THEN s.lessons_completed
      WHEN 'quizzes_passed' THEN s.quizzes_passed
      WHEN 'perfect_scores' THEN s.perfect_scores
      WHEN 'courses_completed' THEN s.courses_completed
      WHEN 'streak_days' THEN s.streak_days
      WHEN 'posts_created' THEN s.posts_created
      WHEN 'upvotes_received' THEN s.upvotes_received
      WHEN 'study_hours' THEN s.study_hours
      ELSE NULL
    END
  )
  INSERT INTO public.user_badges (user_id, badge_id)
  SELECT v_user, e.id FROM earned e
  ON CONFLICT (user_id, badge_id) DO NOTHING;

  GET DIAGNOSTICS v_awarded = ROW_COUNT;
  RETURN v_awarded;
END;
$function$;

REVOKE ALL ON FUNCTION public.evaluate_my_badges() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.evaluate_my_badges() TO authenticated, service_role;