-- ============================================================
-- Adaptive practice: answered flag, lesson mastery, smoothed
-- mastery, weighted selection with spaced review, and
-- transactional recording. Safe to run more than once.
-- ============================================================

-- 1. Unanswered vs wrong ------------------------------------------------
ALTER TABLE public.user_question_attempts
  ADD COLUMN IF NOT EXISTS was_answered boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_user_question_attempts_user_course_question
  ON public.user_question_attempts (user_id, course_id, question_id, attempted_at DESC);

-- 2. Lesson mastery -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_lesson_mastery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  questions_attempted integer NOT NULL DEFAULT 0,
  questions_correct integer NOT NULL DEFAULT 0,
  mastery_score numeric NOT NULL DEFAULT 0,
  last_attempted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_lesson_mastery_user_id_lesson_id_key UNIQUE (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_user_lesson_mastery_user_course ON public.user_lesson_mastery (user_id, course_id);
CREATE INDEX IF NOT EXISTS idx_user_lesson_mastery_lesson ON public.user_lesson_mastery (lesson_id);
CREATE INDEX IF NOT EXISTS idx_user_lesson_mastery_course ON public.user_lesson_mastery (course_id);

REVOKE ALL ON public.user_lesson_mastery FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_lesson_mastery TO authenticated;
GRANT ALL ON public.user_lesson_mastery TO service_role;

ALTER TABLE public.user_lesson_mastery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own lesson mastery" ON public.user_lesson_mastery;
CREATE POLICY "Users can view their own lesson mastery"
  ON public.user_lesson_mastery
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Re-state the existing lockdown (no change): students read only.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_question_attempts FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_syllabus_mastery FROM PUBLIC, anon, authenticated;

-- 3. Pure rules ---------------------------------------------------------
-- Smoothed mastery: a neutral prior worth 4 answers at 50%, blended
-- 70% last seven days / 30% all time. Counts are distinct questions.
CREATE OR REPLACE FUNCTION public.smoothed_mastery(
  p_recent_total integer, p_recent_correct integer, p_all_total integer, p_all_correct integer
) RETURNS numeric
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT round(100 * CASE
    WHEN coalesce(p_all_total, 0) <= 0 THEN 0.5
    WHEN coalesce(p_recent_total, 0) > 0 THEN
      0.7 * ((coalesce(p_recent_correct, 0) + 2.0) / (p_recent_total + 4.0))
      + 0.3 * ((coalesce(p_all_correct, 0) + 2.0) / (p_all_total + 4.0))
    ELSE (coalesce(p_all_correct, 0) + 2.0) / (p_all_total + 4.0)
  END, 1);
$$;

-- Weight of a syllabus area in a tailored session: weaker areas weigh
-- more, and areas with few answers get a small exploration boost.
CREATE OR REPLACE FUNCTION public.practice_area_weight(p_mastery numeric, p_distinct_answered integer)
RETURNS numeric
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT round(
    0.1
    + (1 - least(greatest(coalesce(p_mastery, 50), 0), 100) / 100.0)
    + 0.3 * (4.0 / (greatest(coalesce(p_distinct_answered, 0), 0) + 4.0)),
  4);
$$;

-- Spaced-review tier of a question for one student (lower comes first):
-- 1 missed last time and due, 2 never answered, 3 right over 7 days ago,
-- 4 right 1-7 days ago, 5 missed 4-24 hours ago, 6 answered in the last 24 hours.
-- Tiers 5 and 6 are only used to fill a session that would otherwise be short.
CREATE OR REPLACE FUNCTION public.practice_review_tier(
  p_last_correct boolean, p_last_at timestamptz, p_now timestamptz
) RETURNS integer
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_last_at IS NULL THEN 2
    WHEN p_last_at > p_now - interval '24 hours' THEN
      CASE WHEN NOT coalesce(p_last_correct, false) AND p_last_at <= p_now - interval '4 hours' THEN 5 ELSE 6 END
    WHEN NOT coalesce(p_last_correct, false) THEN 1
    WHEN p_last_at <= p_now - interval '7 days' THEN 3
    ELSE 4
  END;
$$;

-- 4. Mastery from the answer log ---------------------------------------
CREATE OR REPLACE FUNCTION public.practice_area_mastery(p_user_id uuid, p_course_id uuid)
RETURNS TABLE(
  syllabus_area_index integer, answered_attempts integer, correct_attempts integer,
  distinct_questions integer, mastery_score numeric, last_attempted_at timestamptz
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  WITH answered AS (
    SELECT a.syllabus_area_index AS area, a.is_correct, a.attempted_at,
           row_number() OVER (
             PARTITION BY a.syllabus_area_index, a.question_id
             ORDER BY a.attempted_at DESC, a.id DESC
           ) AS rn
    FROM public.user_question_attempts a
    WHERE a.user_id = p_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
      AND a.syllabus_area_index IS NOT NULL
  )
  SELECT
    s.area,
    count(*)::integer,
    (count(*) FILTER (WHERE s.is_correct))::integer,
    (count(*) FILTER (WHERE s.rn = 1))::integer,
    public.smoothed_mastery(
      (count(*) FILTER (WHERE s.rn = 1 AND s.attempted_at > now() - interval '7 days'))::integer,
      (count(*) FILTER (WHERE s.rn = 1 AND s.is_correct AND s.attempted_at > now() - interval '7 days'))::integer,
      (count(*) FILTER (WHERE s.rn = 1))::integer,
      (count(*) FILTER (WHERE s.rn = 1 AND s.is_correct))::integer
    ),
    max(s.attempted_at)
  FROM answered s
  GROUP BY s.area;
$$;

CREATE OR REPLACE FUNCTION public.practice_lesson_mastery(p_user_id uuid, p_course_id uuid)
RETURNS TABLE(
  lesson_id uuid, answered_attempts integer, correct_attempts integer,
  distinct_questions integer, mastery_score numeric, last_attempted_at timestamptz
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  WITH answered AS (
    SELECT q.lesson_id AS lesson, a.is_correct, a.attempted_at,
           row_number() OVER (
             PARTITION BY q.lesson_id, a.question_id
             ORDER BY a.attempted_at DESC, a.id DESC
           ) AS rn
    FROM public.user_question_attempts a
    JOIN public.quiz_questions qq ON qq.id = a.question_id
    JOIN public.quizzes q ON q.id = qq.quiz_id
    WHERE a.user_id = p_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
      AND q.lesson_id IS NOT NULL
  )
  SELECT
    s.lesson,
    count(*)::integer,
    (count(*) FILTER (WHERE s.is_correct))::integer,
    (count(*) FILTER (WHERE s.rn = 1))::integer,
    public.smoothed_mastery(
      (count(*) FILTER (WHERE s.rn = 1 AND s.attempted_at > now() - interval '7 days'))::integer,
      (count(*) FILTER (WHERE s.rn = 1 AND s.is_correct AND s.attempted_at > now() - interval '7 days'))::integer,
      (count(*) FILTER (WHERE s.rn = 1))::integer,
      (count(*) FILTER (WHERE s.rn = 1 AND s.is_correct))::integer
    ),
    max(s.attempted_at)
  FROM answered s
  GROUP BY s.lesson;
$$;

-- Rewrites the stored mastery rows for the given areas and lessons from the answer log.
CREATE OR REPLACE FUNCTION public.refresh_practice_mastery(
  p_user_id uuid, p_course_id uuid, p_area_indexes integer[], p_lesson_ids uuid[], p_area_title text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;

  IF coalesce(cardinality(p_area_indexes), 0) > 0 THEN
    INSERT INTO public.user_syllabus_mastery AS usm (
      user_id, course_id, syllabus_area_index, syllabus_area_title,
      questions_attempted, questions_correct, mastery_score, last_attempted_at, updated_at
    )
    SELECT
      p_user_id, p_course_id, m.syllabus_area_index,
      coalesce(
        CASE WHEN cardinality(p_area_indexes) = 1 THEN nullif(btrim(p_area_title), '') END,
        nullif(btrim(t.title), ''),
        'Area ' || (m.syllabus_area_index + 1)
      ),
      m.answered_attempts, m.correct_attempts, m.mastery_score, m.last_attempted_at, now()
    FROM public.practice_area_mastery(p_user_id, p_course_id) m
    LEFT JOIN LATERAL (
      SELECT CASE WHEN jsonb_typeof(cs.syllabus_areas) = 'array' AND m.syllabus_area_index >= 0
                  THEN cs.syllabus_areas -> m.syllabus_area_index ->> 'title' END AS title
      FROM public.course_syllabuses cs
      WHERE cs.course_id = p_course_id
      LIMIT 1
    ) t ON true
    WHERE m.syllabus_area_index = ANY (p_area_indexes)
    ON CONFLICT (user_id, course_id, syllabus_area_index) DO UPDATE SET
      syllabus_area_title = coalesce(EXCLUDED.syllabus_area_title, usm.syllabus_area_title),
      questions_attempted = EXCLUDED.questions_attempted,
      questions_correct = EXCLUDED.questions_correct,
      mastery_score = EXCLUDED.mastery_score,
      last_attempted_at = EXCLUDED.last_attempted_at,
      updated_at = now();
  END IF;

  IF coalesce(cardinality(p_lesson_ids), 0) > 0 THEN
    INSERT INTO public.user_lesson_mastery AS ulm (
      user_id, course_id, lesson_id, questions_attempted, questions_correct,
      mastery_score, last_attempted_at, updated_at
    )
    SELECT p_user_id, p_course_id, m.lesson_id, m.answered_attempts, m.correct_attempts,
           m.mastery_score, m.last_attempted_at, now()
    FROM public.practice_lesson_mastery(p_user_id, p_course_id) m
    WHERE m.lesson_id = ANY (p_lesson_ids)
    ON CONFLICT (user_id, lesson_id) DO UPDATE SET
      course_id = EXCLUDED.course_id,
      questions_attempted = EXCLUDED.questions_attempted,
      questions_correct = EXCLUDED.questions_correct,
      mastery_score = EXCLUDED.mastery_score,
      last_attempted_at = EXCLUDED.last_attempted_at,
      updated_at = now();
  END IF;
END;
$$;

-- Existing signature kept for the server functions already deployed. The
-- caller records the answer first; this now recalculates from the log.
CREATE OR REPLACE FUNCTION public.update_syllabus_mastery(
  p_user_id uuid, p_course_id uuid, p_syllabus_area_index integer, p_syllabus_area_title text, p_is_correct boolean
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  IF p_syllabus_area_index IS NULL THEN
    RETURN;
  END IF;
  PERFORM public.refresh_practice_mastery(
    p_user_id, p_course_id, ARRAY[p_syllabus_area_index], NULL::uuid[], p_syllabus_area_title
  );
END;
$$;

-- 5. Transactional recording -------------------------------------------
CREATE OR REPLACE FUNCTION public.record_practice_answer(
  p_user_id uuid, p_course_id uuid, p_question_id uuid, p_syllabus_area_index integer,
  p_lesson_id uuid, p_is_correct boolean, p_time_taken_seconds integer DEFAULT NULL,
  p_area_title text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_area integer;
  v_lesson uuid;
  v_attempt uuid;
BEGIN
  IF p_user_id IS NULL OR p_course_id IS NULL OR p_question_id IS NULL OR p_is_correct IS NULL THEN
    RAISE EXCEPTION 'user, course, question and result are required';
  END IF;

  -- The question's own area and lesson are taken from the database.
  SELECT qq.syllabus_area_index, q.lesson_id INTO v_area, v_lesson
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  WHERE qq.id = p_question_id AND q.course_id = p_course_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'question does not belong to this course';
  END IF;

  INSERT INTO public.user_question_attempts (
    user_id, question_id, course_id, syllabus_area_index, is_correct, was_answered, time_taken_seconds
  ) VALUES (
    p_user_id, p_question_id, p_course_id, v_area, p_is_correct, true,
    CASE WHEN p_time_taken_seconds >= 0 THEN p_time_taken_seconds END
  )
  RETURNING id INTO v_attempt;

  UPDATE public.quiz_questions qq
  SET times_shown = coalesce(qq.times_shown, 0) + 1,
      times_correct = coalesce(qq.times_correct, 0) + CASE WHEN p_is_correct THEN 1 ELSE 0 END
  WHERE qq.id = p_question_id;

  PERFORM public.refresh_practice_mastery(
    p_user_id, p_course_id,
    CASE WHEN v_area IS NOT NULL THEN ARRAY[v_area] END,
    CASE WHEN v_lesson IS NOT NULL THEN ARRAY[v_lesson] END,
    p_area_title
  );

  RETURN v_attempt;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_quiz_submission_details(
  p_user_id uuid, p_course_id uuid, p_quiz_id uuid, p_time_taken_seconds integer, p_outcomes jsonb
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lesson uuid;
  v_total integer;
  v_per_question integer;
  v_inserted integer;
  v_areas integer[];
  v_any_answered boolean;
BEGIN
  IF p_user_id IS NULL OR p_course_id IS NULL OR p_quiz_id IS NULL THEN
    RAISE EXCEPTION 'user, course and quiz are required';
  END IF;
  IF p_outcomes IS NULL OR jsonb_typeof(p_outcomes) <> 'array' THEN
    RAISE EXCEPTION 'outcomes must be a JSON array';
  END IF;

  SELECT q.lesson_id INTO v_lesson
  FROM public.quizzes q
  WHERE q.id = p_quiz_id AND q.course_id = p_course_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'quiz does not belong to this course';
  END IF;

  v_total := jsonb_array_length(p_outcomes);
  IF v_total = 0 THEN
    RETURN 0;
  END IF;
  v_per_question := CASE WHEN coalesce(p_time_taken_seconds, 0) > 0 THEN p_time_taken_seconds / v_total END;

  WITH o AS (
    SELECT (e ->> 'question_id')::uuid AS question_id,
           coalesce((e ->> 'was_answered')::boolean, true) AS was_answered,
           coalesce((e ->> 'is_correct')::boolean, false) AS is_correct
    FROM jsonb_array_elements(p_outcomes) e
  ),
  ins AS (
    INSERT INTO public.user_question_attempts (
      user_id, question_id, course_id, syllabus_area_index, is_correct, was_answered, time_taken_seconds
    )
    SELECT p_user_id, qq.id, p_course_id, qq.syllabus_area_index,
           (o.is_correct AND o.was_answered), o.was_answered, v_per_question
    FROM o
    JOIN public.quiz_questions qq ON qq.id = o.question_id AND qq.quiz_id = p_quiz_id
    RETURNING question_id, syllabus_area_index, is_correct, was_answered
  ),
  upd AS (
    UPDATE public.quiz_questions qq
    SET times_shown = coalesce(qq.times_shown, 0) + s.shown,
        times_correct = coalesce(qq.times_correct, 0) + s.correct
    FROM (
      SELECT i.question_id, count(*)::integer AS shown,
             (count(*) FILTER (WHERE i.is_correct))::integer AS correct
      FROM ins i
      GROUP BY i.question_id
    ) s
    WHERE qq.id = s.question_id
    RETURNING 1
  )
  SELECT count(*)::integer,
         array_agg(DISTINCT i.syllabus_area_index)
           FILTER (WHERE i.was_answered AND i.syllabus_area_index IS NOT NULL),
         coalesce(bool_or(i.was_answered), false)
  INTO v_inserted, v_areas, v_any_answered
  FROM ins i;

  IF v_inserted <> v_total THEN
    RAISE EXCEPTION 'some questions do not belong to this quiz';
  END IF;

  PERFORM public.refresh_practice_mastery(
    p_user_id, p_course_id, v_areas,
    CASE WHEN v_any_answered AND v_lesson IS NOT NULL THEN ARRAY[v_lesson] END,
    NULL
  );

  RETURN v_inserted;
END;
$$;

-- Lesson to revise for a practice question: its own lesson, otherwise the
-- first lesson whose lesson quiz covers the same syllabus area.
CREATE OR REPLACE FUNCTION public.get_practice_question_lesson(p_question_id uuid)
RETURNS TABLE(lesson_id uuid, lesson_title text, is_direct boolean)
LANGUAGE sql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH src AS (
    SELECT qq.syllabus_area_index AS area, q.course_id, q.lesson_id
    FROM public.quiz_questions qq
    JOIN public.quizzes q ON q.id = qq.quiz_id
    WHERE qq.id = p_question_id
  ),
  candidates AS (
    SELECT l.id, l.title, true AS direct, 0 AS pri, l.order_index
    FROM src s
    JOIN public.lessons l ON l.id = s.lesson_id
    UNION ALL
    SELECT l.id, l.title, false, 1, l.order_index
    FROM src s
    JOIN public.lessons l ON l.course_id = s.course_id
    WHERE s.area IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.quizzes lq
        JOIN public.quiz_questions lqq ON lqq.quiz_id = lq.id
        WHERE lq.lesson_id = l.id
          AND lq.quiz_type = 'lesson_quiz'
          AND lqq.syllabus_area_index = s.area
      )
  )
  SELECT c.id, c.title, c.direct
  FROM candidates c
  ORDER BY c.pri, c.order_index, c.id
  LIMIT 1;
$$;

-- 6. Session plan -------------------------------------------------------
-- One row per covered syllabus area: its weight and how many of the
-- session's questions it is allocated. session_mode is 'focused' (one
-- area chosen), 'diagnostic' (fewer than 2 answers per covered area so
-- far: an even spread) or 'tailored' (weighted to weak and unpractised areas).
CREATE OR REPLACE FUNCTION public.practice_session_plan(
  p_user_id uuid, p_course_id uuid, p_count integer, p_syllabus_area_index integer, p_difficulty_level text
) RETURNS TABLE(
  area_key integer, pool_count integer, distinct_answered integer, mastery_score numeric,
  weight numeric, allocation integer, session_mode text
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  WITH pool AS (
    SELECT coalesce(qq.syllabus_area_index, -1) AS area_key, count(*)::integer AS pool_count
    FROM public.quiz_questions qq
    JOIN public.quizzes q ON q.id = qq.quiz_id
    WHERE q.course_id = p_course_id
      AND qq.is_practice_pool = true
      AND (p_syllabus_area_index IS NULL OR qq.syllabus_area_index = p_syllabus_area_index)
      AND (p_difficulty_level IS NULL OR coalesce(qq.difficulty_level, 'medium') = p_difficulty_level)
    GROUP BY 1
  ),
  ctx AS (
    SELECT
      (SELECT count(*) FROM pool)::integer AS n_areas,
      (SELECT count(*) FROM public.user_question_attempts a
        WHERE a.user_id = p_user_id AND a.course_id = p_course_id AND a.was_answered)::integer AS answered,
      greatest(1, least(coalesce(p_count, 10), 50)) AS n
  ),
  mode AS (
    SELECT CASE
      WHEN p_syllabus_area_index IS NOT NULL THEN 'focused'
      WHEN c.answered < 2 * c.n_areas THEN 'diagnostic'
      ELSE 'tailored'
    END AS session_mode
    FROM ctx c
  ),
  weighted AS (
    SELECT p.area_key, p.pool_count,
           coalesce(m.distinct_questions, 0) AS distinct_answered,
           coalesce(m.mastery_score, 50) AS mastery_score,
           CASE WHEN (SELECT mo.session_mode FROM mode mo) = 'tailored'
                THEN public.practice_area_weight(coalesce(m.mastery_score, 50), coalesce(m.distinct_questions, 0))
                ELSE 1 END::numeric AS weight
    FROM pool p
    LEFT JOIN public.practice_area_mastery(p_user_id, p_course_id) m ON m.syllabus_area_index = p.area_key
  ),
  shares AS (
    SELECT w.*, c.n,
           CASE WHEN c.n >= c.n_areas THEN 1 ELSE 0 END AS base,
           (c.n - CASE WHEN c.n >= c.n_areas THEN c.n_areas ELSE 0 END) * w.weight / sum(w.weight) OVER () AS share
    FROM weighted w
    CROSS JOIN ctx c
  ),
  floored AS (
    SELECT s.*, s.base + floor(s.share)::integer AS fl, s.share - floor(s.share) AS frac
    FROM shares s
  )
  SELECT f.area_key, f.pool_count, f.distinct_answered, f.mastery_score, round(f.weight, 4),
         (f.fl + CASE WHEN row_number() OVER (ORDER BY f.frac DESC, f.weight DESC, f.area_key)
                          <= f.n - sum(f.fl) OVER () THEN 1 ELSE 0 END)::integer,
         (SELECT mo.session_mode FROM mode mo)
  FROM floored f;
$$;

-- What the student's next session will focus on, for the on-screen summary.
CREATE OR REPLACE FUNCTION public.get_practice_session_focus(
  p_course_id uuid, p_count integer DEFAULT 10,
  p_syllabus_area_index integer DEFAULT NULL, p_difficulty_level text DEFAULT NULL
) RETURNS TABLE(
  syllabus_area_index integer, pool_count integer, distinct_answered integer, mastery_score numeric,
  weight numeric, allocation integer, session_mode text
)
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_user_id uuid := auth.uid();
  v_diff text := nullif(lower(btrim(p_difficulty_level)), '');
BEGIN
  IF v_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;
  IF NOT public.has_course_access(v_user_id, p_course_id) THEN
    RETURN;
  END IF;
  IF v_diff = 'all' THEN
    v_diff := NULL;
  END IF;

  RETURN QUERY
  SELECT pl.area_key, pl.pool_count, pl.distinct_answered, pl.mastery_score,
         pl.weight, pl.allocation, pl.session_mode
  FROM public.practice_session_plan(v_user_id, p_course_id, p_count, p_syllabus_area_index, v_diff) pl
  ORDER BY pl.area_key;
END;
$$;

-- 7. Question selection -------------------------------------------------
-- The two-argument version is replaced by one with two extra optional
-- arguments; existing calls with (p_course_id, p_count) keep working and
-- the returned columns are identical.
DROP FUNCTION IF EXISTS public.get_adaptive_practice_questions(uuid, integer);

CREATE OR REPLACE FUNCTION public.get_adaptive_practice_questions(
  p_course_id uuid, p_count integer DEFAULT 10,
  p_syllabus_area_index integer DEFAULT NULL, p_difficulty_level text DEFAULT NULL
) RETURNS TABLE(
  id uuid, quiz_id uuid, question text, question_type text, options jsonb, difficulty_level text,
  syllabus_area_index integer, image_url text, hotspot_regions jsonb, drag_items jsonb, drag_targets jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
#variable_conflict use_column
DECLARE
  v_user_id uuid := auth.uid();
  v_count integer;
  v_diff text := nullif(lower(btrim(p_difficulty_level)), '');
  v_now timestamptz := now();
BEGIN
  IF v_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;

  IF NOT public.has_course_access(v_user_id, p_course_id) THEN
    RETURN;
  END IF;

  v_count := GREATEST(1, LEAST(COALESCE(p_count, 10), 50));
  IF v_diff = 'all' THEN
    v_diff := NULL;
  END IF;

  RETURN QUERY
  WITH plan AS (
    SELECT pl.area_key, pl.weight, pl.allocation
    FROM public.practice_session_plan(v_user_id, p_course_id, v_count, p_syllabus_area_index, v_diff) pl
  ),
  pool AS (
    SELECT qq.id, qq.quiz_id, qq.question, qq.question_type, qq.options, qq.difficulty_level,
           qq.syllabus_area_index, qq.image_url, qq.hotspot_regions, qq.drag_items, qq.drag_targets,
           coalesce(qq.syllabus_area_index, -1) AS area_key
    FROM public.quiz_questions qq
    JOIN public.quizzes q ON q.id = qq.quiz_id
    WHERE q.course_id = p_course_id
      AND qq.is_practice_pool = true
      AND (p_syllabus_area_index IS NULL OR qq.syllabus_area_index = p_syllabus_area_index)
      AND (v_diff IS NULL OR coalesce(qq.difficulty_level, 'medium') = v_diff)
  ),
  hist AS (
    -- Only answered attempts count; a question skipped in a quiz is still unseen.
    SELECT a.question_id,
           max(a.attempted_at) AS last_at,
           count(*) FILTER (WHERE NOT a.is_correct) AS wrong_count,
           (array_agg(a.is_correct ORDER BY a.attempted_at DESC, a.id DESC))[1] AS last_correct
    FROM public.user_question_attempts a
    WHERE a.user_id = v_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
    GROUP BY a.question_id
  ),
  tiered AS (
    SELECT p.*, h.last_at, coalesce(h.wrong_count, 0) AS wrong_count,
           public.practice_review_tier(h.last_correct, h.last_at, v_now) AS tier
    FROM pool p
    LEFT JOIN hist h ON h.question_id = p.id
  ),
  ranked AS (
    SELECT t.*, pl.weight, pl.allocation,
           row_number() OVER (
             PARTITION BY t.area_key
             ORDER BY t.tier,
                      CASE WHEN t.tier IN (1, 5) THEN -t.wrong_count ELSE 0 END,
                      CASE WHEN t.tier >= 5 THEN t.last_at END ASC NULLS LAST,
                      random()
           ) AS area_rank
    FROM tiered t
    JOIN plan pl ON pl.area_key = t.area_key
  ),
  passes AS (
    -- 0: the area's own allocation; 1: other questions outside the 24-hour
    -- cooldown; 2: recently answered questions, used only to fill the session.
    SELECT r.*,
           CASE
             WHEN r.area_rank <= r.allocation
              AND (r.tier <= 4 OR (r.area_rank = 1 AND v_count >= (SELECT count(*) FROM plan))) THEN 0
             WHEN r.tier <= 4 THEN 1
             ELSE 2
           END AS pass
    FROM ranked r
  ),
  chosen AS (
    SELECT ps.*
    FROM passes ps
    ORDER BY ps.pass,
             CASE WHEN ps.pass = 1 THEN ps.area_rank - ps.allocation END ASC NULLS LAST,
             CASE WHEN ps.pass = 2 THEN ps.tier END ASC NULLS LAST,
             CASE WHEN ps.pass = 2 THEN ps.last_at END ASC NULLS LAST,
             ps.weight DESC,
             random()
    LIMIT v_count
  )
  SELECT c.id, c.quiz_id, c.question, c.question_type, c.options, c.difficulty_level,
         c.syllabus_area_index, c.image_url,
         public.strip_hotspot_answers(c.hotspot_regions),
         public.strip_drag_item_answers(c.drag_items),
         c.drag_targets
  FROM chosen c
  ORDER BY random();
END;
$$;

-- 8. Who may call what --------------------------------------------------
REVOKE ALL ON FUNCTION public.get_adaptive_practice_questions(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_adaptive_practice_questions(uuid, integer, integer, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_practice_session_focus(uuid, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_practice_session_focus(uuid, integer, integer, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.smoothed_mastery(integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_area_weight(numeric, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_review_tier(boolean, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_area_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_lesson_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_session_plan(uuid, uuid, integer, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refresh_practice_mastery(uuid, uuid, integer[], uuid[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_syllabus_mastery(uuid, uuid, integer, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_practice_answer(uuid, uuid, uuid, integer, uuid, boolean, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_quiz_submission_details(uuid, uuid, uuid, integer, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_practice_question_lesson(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.smoothed_mastery(integer, integer, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_area_weight(numeric, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_review_tier(boolean, timestamptz, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_area_mastery(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_lesson_mastery(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_session_plan(uuid, uuid, integer, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refresh_practice_mastery(uuid, uuid, integer[], uuid[], text) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_syllabus_mastery(uuid, uuid, integer, text, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_practice_answer(uuid, uuid, uuid, integer, uuid, boolean, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_quiz_submission_details(uuid, uuid, uuid, integer, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_practice_question_lesson(uuid) TO service_role;

NOTIFY pgrst, 'reload schema';