-- Security hardening: stop quiz answer keys leaking to students.
--
-- Enrolled learners could SELECT quiz_questions directly and read
-- correct_answer / explanations / hotspot and drag-drop keys before sitting
-- the quiz. Practice RPCs also returned those keys. Students must use the
-- SECURITY DEFINER readers below; admins keep direct table access.

-- 1) Students no longer read the answer table directly.
DROP POLICY IF EXISTS "Enrolled users can view quiz questions" ON public.quiz_questions;
DROP POLICY IF EXISTS "Quiz questions viewable via secure function only" ON public.quiz_questions;

-- Admins keep direct table access for question management.
DROP POLICY IF EXISTS "Admins can manage quiz questions" ON public.quiz_questions;
CREATE POLICY "Admins can manage quiz questions"
ON public.quiz_questions
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.is_master_admin(auth.uid()))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.is_master_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins can view all quiz questions" ON public.quiz_questions;
CREATE POLICY "Admins can view all quiz questions"
ON public.quiz_questions
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.is_master_admin(auth.uid()));

-- 2) Hide answer-bearing JSON until a review is allowed.
CREATE OR REPLACE FUNCTION public.strip_hotspot_answers(p_regions jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_regions IS NULL THEN NULL
    WHEN jsonb_typeof(p_regions) <> 'array' THEN '[]'::jsonb
    ELSE COALESCE((
      SELECT jsonb_agg(elem - 'isCorrect' - 'is_correct')
      FROM jsonb_array_elements(p_regions) AS elem
    ), '[]'::jsonb)
  END;
$$;

CREATE OR REPLACE FUNCTION public.strip_drag_item_answers(p_items jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_items IS NULL THEN NULL
    WHEN jsonb_typeof(p_items) <> 'array' THEN '[]'::jsonb
    ELSE COALESCE((
      SELECT jsonb_agg(elem - 'correctPosition' - 'correct_position' - 'matchTarget' - 'match_target')
      FROM jsonb_array_elements(p_items) AS elem
    ), '[]'::jsonb)
  END;
$$;

REVOKE ALL ON FUNCTION public.strip_hotspot_answers(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.strip_drag_item_answers(jsonb) FROM PUBLIC, anon, authenticated;

-- 3) Quiz reader: enrolment or admin; answers only after an attempt (or admin).
-- Return columns changed (difficulty_level is text), so drop the old signature first.
DROP FUNCTION IF EXISTS public.get_quiz_questions(uuid);

CREATE FUNCTION public.get_quiz_questions(_quiz_id uuid)
RETURNS TABLE (
  id uuid,
  quiz_id uuid,
  question text,
  options jsonb,
  correct_answer integer,
  correct_answers integer[],
  number_answer numeric,
  number_tolerance numeric,
  question_type text,
  order_index integer,
  explanation text,
  image_url text,
  hotspot_regions jsonb,
  drag_items jsonb,
  drag_targets jsonb,
  difficulty_level text,
  syllabus_area_index integer,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _course_id uuid;
  _is_admin boolean := false;
  _has_access boolean := false;
  _has_attempted boolean := false;
  _reveal boolean := false;
BEGIN
  IF _user_id IS NULL THEN
    RETURN;
  END IF;

  SELECT q.course_id INTO _course_id
  FROM public.quizzes q
  WHERE q.id = _quiz_id;

  IF _course_id IS NULL THEN
    RETURN;
  END IF;

  _is_admin := public.has_role(_user_id, 'admin'::app_role) OR public.is_master_admin(_user_id);
  _has_access := _is_admin OR public.has_course_access(_user_id, _course_id);

  IF NOT _has_access THEN
    RETURN;
  END IF;

  SELECT public.has_attempted_quiz(_user_id, _quiz_id) INTO _has_attempted;
  _reveal := _is_admin OR _has_attempted;

  RETURN QUERY
  SELECT
    qq.id,
    qq.quiz_id,
    qq.question,
    qq.options,
    CASE WHEN _reveal THEN qq.correct_answer ELSE NULL END,
    CASE WHEN _reveal THEN qq.correct_answers ELSE NULL END,
    CASE WHEN _reveal THEN qq.number_answer ELSE NULL END,
    CASE WHEN _reveal THEN qq.number_tolerance ELSE NULL END,
    qq.question_type,
    qq.order_index,
    CASE WHEN _reveal THEN qq.explanation ELSE NULL END,
    qq.image_url,
    CASE WHEN _reveal THEN qq.hotspot_regions ELSE public.strip_hotspot_answers(qq.hotspot_regions) END,
    CASE WHEN _reveal THEN qq.drag_items ELSE public.strip_drag_item_answers(qq.drag_items) END,
    qq.drag_targets,
    qq.difficulty_level,
    qq.syllabus_area_index,
    qq.created_at
  FROM public.quiz_questions qq
  WHERE qq.quiz_id = _quiz_id
  ORDER BY qq.order_index;
END;
$$;

REVOKE ALL ON FUNCTION public.get_quiz_questions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(uuid) TO authenticated, service_role;

-- 4) Practice questions: require course access and never return answer keys.
CREATE OR REPLACE FUNCTION public.get_adaptive_practice_questions(
  p_course_id uuid,
  p_count integer DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  quiz_id uuid,
  question text,
  question_type text,
  options jsonb,
  difficulty_level text,
  syllabus_area_index integer,
  image_url text,
  hotspot_regions jsonb,
  drag_items jsonb,
  drag_targets jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_count integer;
  v_weak_count integer;
  v_medium_count integer;
  v_strong_count integer;
BEGIN
  IF v_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.has_course_access(v_user_id, p_course_id) THEN
    RETURN;
  END IF;

  v_count := GREATEST(1, LEAST(COALESCE(p_count, 10), 50));
  v_weak_count := CEIL(v_count * 0.6);
  v_medium_count := CEIL(v_count * 0.3);
  v_strong_count := v_count - v_weak_count - v_medium_count;

  RETURN QUERY
  WITH mastery_data AS (
    SELECT
      usm.syllabus_area_index,
      usm.mastery_score,
      CASE
        WHEN usm.mastery_score < 50 THEN 'weak'
        WHEN usm.mastery_score < 75 THEN 'medium'
        ELSE 'strong'
      END AS mastery_level
    FROM public.user_syllabus_mastery usm
    WHERE usm.user_id = v_user_id AND usm.course_id = p_course_id
  ),
  recent_attempts AS (
    SELECT uqa.question_id
    FROM public.user_question_attempts uqa
    WHERE uqa.user_id = v_user_id
      AND uqa.course_id = p_course_id
      AND uqa.attempted_at > now() - interval '24 hours'
  ),
  eligible_questions AS (
    SELECT
      qq.*,
      q.course_id,
      COALESCE(md.mastery_level, 'weak') AS mastery_level
    FROM public.quiz_questions qq
    JOIN public.quizzes q ON qq.quiz_id = q.id
    LEFT JOIN mastery_data md ON qq.syllabus_area_index = md.syllabus_area_index
    WHERE q.course_id = p_course_id
      AND qq.is_practice_pool = true
      AND qq.id NOT IN (SELECT ra.question_id FROM recent_attempts ra)
  ),
  prioritized AS (
    (SELECT * FROM eligible_questions WHERE mastery_level = 'weak' ORDER BY random() LIMIT v_weak_count)
    UNION ALL
    (SELECT * FROM eligible_questions WHERE mastery_level = 'medium' ORDER BY random() LIMIT v_medium_count)
    UNION ALL
    (SELECT * FROM eligible_questions WHERE mastery_level = 'strong' ORDER BY random() LIMIT v_strong_count)
  )
  SELECT
    p.id,
    p.quiz_id,
    p.question,
    p.question_type,
    p.options,
    p.difficulty_level,
    p.syllabus_area_index,
    p.image_url,
    public.strip_hotspot_answers(p.hotspot_regions),
    public.strip_drag_item_answers(p.drag_items),
    p.drag_targets
  FROM prioritized p
  ORDER BY random()
  LIMIT v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.get_adaptive_practice_questions(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_adaptive_practice_questions(uuid, integer) TO authenticated, service_role;

-- 5) Counts only: no question text or answers.
CREATE OR REPLACE FUNCTION public.get_practice_pool_stats(p_course_id uuid)
RETURNS TABLE (
  syllabus_area_index integer,
  difficulty_level text,
  question_count integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.has_course_access(v_user_id, p_course_id) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    qq.syllabus_area_index,
    COALESCE(qq.difficulty_level, 'medium'),
    COUNT(*)::integer
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  WHERE q.course_id = p_course_id
    AND qq.is_practice_pool = true
  GROUP BY qq.syllabus_area_index, COALESCE(qq.difficulty_level, 'medium');
END;
$$;

REVOKE ALL ON FUNCTION public.get_practice_pool_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_practice_pool_stats(uuid) TO authenticated, service_role;
