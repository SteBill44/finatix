-- ============================================================
-- Source-topic (textbook chapter) mastery for practice questions
-- that have no lesson of their own. Safe to run more than once.
-- ============================================================

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS source_topic text;

CREATE TABLE IF NOT EXISTS public.user_topic_mastery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  source_topic text NOT NULL,
  syllabus_area_index integer,
  questions_attempted integer NOT NULL DEFAULT 0,
  questions_correct integer NOT NULL DEFAULT 0,
  mastery_score numeric NOT NULL DEFAULT 0,
  last_attempted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_topic_mastery_user_id_course_id_source_topic_key UNIQUE (user_id, course_id, source_topic)
);

CREATE INDEX IF NOT EXISTS idx_user_topic_mastery_course ON public.user_topic_mastery (course_id);

REVOKE ALL ON public.user_topic_mastery FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_topic_mastery TO authenticated;
GRANT ALL ON public.user_topic_mastery TO service_role;

ALTER TABLE public.user_topic_mastery ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own topic mastery" ON public.user_topic_mastery;
CREATE POLICY "Users can view their own topic mastery"
  ON public.user_topic_mastery
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Mastery per source topic, from the answer log. Same rule as syllabus
-- and lesson mastery: answered attempts only, each question judged by its
-- latest answer, smoothed and blended by public.smoothed_mastery. Only
-- questions with a source topic and no lesson of their own are counted.
CREATE OR REPLACE FUNCTION public.practice_topic_mastery(p_user_id uuid, p_course_id uuid)
RETURNS TABLE(
  source_topic text, syllabus_area_index integer, answered_attempts integer, correct_attempts integer,
  distinct_questions integer, mastery_score numeric, last_attempted_at timestamptz
)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  WITH answered AS (
    SELECT btrim(qq.source_topic) AS topic, qq.syllabus_area_index AS area, a.is_correct, a.attempted_at,
           row_number() OVER (
             PARTITION BY btrim(qq.source_topic), a.question_id
             ORDER BY a.attempted_at DESC, a.id DESC
           ) AS rn
    FROM public.user_question_attempts a
    JOIN public.quiz_questions qq ON qq.id = a.question_id
    JOIN public.quizzes q ON q.id = qq.quiz_id
    WHERE a.user_id = p_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
      AND q.lesson_id IS NULL
      AND nullif(btrim(qq.source_topic), '') IS NOT NULL
  )
  SELECT
    s.topic,
    min(s.area),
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
  GROUP BY s.topic;
$$;

REVOKE ALL ON FUNCTION public.practice_topic_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.practice_topic_mastery(uuid, uuid) TO service_role;

-- Same signature as before; now also keeps topic mastery up to date.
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

  -- Source topics: recalculated from the answer log for every topic this
  -- student has answered in the course; rows that would not change are left alone.
  INSERT INTO public.user_topic_mastery AS utm (
    user_id, course_id, source_topic, syllabus_area_index, questions_attempted, questions_correct,
    mastery_score, last_attempted_at, updated_at
  )
  SELECT p_user_id, p_course_id, m.source_topic, m.syllabus_area_index, m.answered_attempts,
         m.correct_attempts, m.mastery_score, m.last_attempted_at, now()
  FROM public.practice_topic_mastery(p_user_id, p_course_id) m
  ON CONFLICT (user_id, course_id, source_topic) DO UPDATE SET
    syllabus_area_index = EXCLUDED.syllabus_area_index,
    questions_attempted = EXCLUDED.questions_attempted,
    questions_correct = EXCLUDED.questions_correct,
    mastery_score = EXCLUDED.mastery_score,
    last_attempted_at = EXCLUDED.last_attempted_at,
    updated_at = now()
  WHERE utm.last_attempted_at IS DISTINCT FROM EXCLUDED.last_attempted_at
     OR utm.mastery_score IS DISTINCT FROM EXCLUDED.mastery_score
     OR utm.questions_attempted IS DISTINCT FROM EXCLUDED.questions_attempted
     OR utm.syllabus_area_index IS DISTINCT FROM EXCLUDED.syllabus_area_index;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_practice_mastery(uuid, uuid, integer[], uuid[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_practice_mastery(uuid, uuid, integer[], uuid[], text) TO service_role;

NOTIFY pgrst, 'reload schema';