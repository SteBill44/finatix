-- 0012: question-level lesson links and chapter notes for practice questions.
-- Idempotent: safe to run more than once.

-- 1. Question-level links -----------------------------------------------------
ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS lesson_id uuid REFERENCES public.lessons(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS chapter_notes_path text,
  ADD COLUMN IF NOT EXISTS chapter_notes_title text;

COMMENT ON COLUMN public.quiz_questions.lesson_id IS
  'Optional lesson this question belongs to; overrides quizzes.lesson_id. Must be in the same course as the quiz.';
COMMENT ON COLUMN public.quiz_questions.chapter_notes_path IS
  'Optional object path in the private resources bucket (not a URL) for the chapter notes PDF.';

CREATE INDEX IF NOT EXISTS quiz_questions_lesson_id_idx
  ON public.quiz_questions (lesson_id) WHERE lesson_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS quiz_questions_chapter_notes_path_idx
  ON public.quiz_questions (chapter_notes_path) WHERE chapter_notes_path IS NOT NULL;

CREATE OR REPLACE FUNCTION public.quiz_question_links_valid()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.lesson_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.quizzes q
    JOIN public.lessons l ON l.course_id = q.course_id
    WHERE q.id = NEW.quiz_id AND l.id = NEW.lesson_id
  ) THEN
    RAISE EXCEPTION 'quiz_questions.lesson_id must be a lesson in the same course as the question''s quiz'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.chapter_notes_path IS NOT NULL
     AND (btrim(NEW.chapter_notes_path) = '' OR NEW.chapter_notes_path LIKE '/%' OR NEW.chapter_notes_path LIKE '%://%') THEN
    RAISE EXCEPTION 'quiz_questions.chapter_notes_path must be an object path inside the resources bucket, not a URL'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.quiz_question_links_valid() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER quiz_question_links_valid_trg
  BEFORE INSERT OR UPDATE OF lesson_id, quiz_id, chapter_notes_path ON public.quiz_questions
  FOR EACH ROW EXECUTE FUNCTION public.quiz_question_links_valid();

-- 2. Lesson of a practice question: only a real, direct link ------------------
CREATE OR REPLACE FUNCTION public.get_practice_question_lesson(p_question_id uuid)
RETURNS TABLE(lesson_id uuid, lesson_title text, is_direct boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT l.id, l.title, true
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  JOIN public.lessons l
    ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
   AND l.course_id = q.course_id
  WHERE qq.id = p_question_id
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_practice_question_lesson(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_practice_question_lesson(uuid) TO service_role;

-- 3. Mastery ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.practice_lesson_mastery(p_user_id uuid, p_course_id uuid)
RETURNS TABLE(lesson_id uuid, answered_attempts integer, correct_attempts integer, distinct_questions integer, mastery_score numeric, last_attempted_at timestamp with time zone)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH answered AS (
    SELECT l.id AS lesson, a.is_correct, a.attempted_at,
           row_number() OVER (
             PARTITION BY l.id, a.question_id
             ORDER BY a.attempted_at DESC, a.id DESC
           ) AS rn
    FROM public.user_question_attempts a
    JOIN public.quiz_questions qq ON qq.id = a.question_id
    JOIN public.quizzes q ON q.id = qq.quiz_id
    JOIN public.lessons l
      ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
     AND l.course_id = q.course_id
    WHERE a.user_id = p_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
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

CREATE OR REPLACE FUNCTION public.practice_topic_mastery(p_user_id uuid, p_course_id uuid)
RETURNS TABLE(source_topic text, syllabus_area_index integer, answered_attempts integer, correct_attempts integer, distinct_questions integer, mastery_score numeric, last_attempted_at timestamp with time zone)
LANGUAGE sql
STABLE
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
    LEFT JOIN public.lessons l
      ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
     AND l.course_id = q.course_id
    WHERE a.user_id = p_user_id
      AND a.course_id = p_course_id
      AND a.was_answered
      -- A question with a lesson counts towards that lesson, not as a topic.
      AND l.id IS NULL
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

REVOKE ALL ON FUNCTION public.practice_lesson_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.practice_topic_mastery(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.practice_lesson_mastery(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.practice_topic_mastery(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.record_practice_answer(
  p_user_id uuid, p_course_id uuid, p_question_id uuid, p_syllabus_area_index integer,
  p_lesson_id uuid, p_is_correct boolean,
  p_time_taken_seconds integer DEFAULT NULL::integer, p_area_title text DEFAULT NULL::text
)
RETURNS uuid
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

  -- The question's own area and lesson are taken from the database: the
  -- question's lesson when it has one, otherwise its quiz's lesson.
  SELECT qq.syllabus_area_index, l.id INTO v_area, v_lesson
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  LEFT JOIN public.lessons l
    ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
   AND l.course_id = q.course_id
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
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lessons uuid[];
  v_total integer;
  v_per_question integer;
  v_inserted integer;
  v_areas integer[];
BEGIN
  IF p_user_id IS NULL OR p_course_id IS NULL OR p_quiz_id IS NULL THEN
    RAISE EXCEPTION 'user, course and quiz are required';
  END IF;
  IF p_outcomes IS NULL OR jsonb_typeof(p_outcomes) <> 'array' THEN
    RAISE EXCEPTION 'outcomes must be a JSON array';
  END IF;

  PERFORM 1 FROM public.quizzes q WHERE q.id = p_quiz_id AND q.course_id = p_course_id;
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
           FILTER (WHERE i.was_answered AND i.syllabus_area_index IS NOT NULL)
  INTO v_inserted, v_areas
  FROM ins i;

  IF v_inserted <> v_total THEN
    RAISE EXCEPTION 'some questions do not belong to this quiz';
  END IF;

  -- Every lesson an answered question belongs to: the question's own lesson
  -- when it has one, otherwise the quiz's lesson.
  SELECT array_agg(DISTINCT l.id)
  INTO v_lessons
  FROM jsonb_array_elements(p_outcomes) e
  JOIN public.quiz_questions qq ON qq.id = (e ->> 'question_id')::uuid AND qq.quiz_id = p_quiz_id
  JOIN public.quizzes q ON q.id = qq.quiz_id
  JOIN public.lessons l
    ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
   AND l.course_id = q.course_id
  WHERE coalesce((e ->> 'was_answered')::boolean, true);

  PERFORM public.refresh_practice_mastery(p_user_id, p_course_id, v_areas, v_lessons, NULL);

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.record_practice_answer(uuid, uuid, uuid, integer, uuid, boolean, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_quiz_submission_details(uuid, uuid, uuid, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_practice_answer(uuid, uuid, uuid, integer, uuid, boolean, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_quiz_submission_details(uuid, uuid, uuid, integer, jsonb) TO service_role;

-- refresh_practice_mastery is unchanged: it reads the two functions above and
-- still refreshes topic mastery on every call.

-- 4. Chapter notes for chapters without a lesson ------------------------------
CREATE TABLE IF NOT EXISTS public.practice_chapter_notes (
  course_id uuid NOT NULL REFERENCES public.courses(id),
  source_topic text NOT NULL,
  chapter_title text NOT NULL,
  storage_path text NOT NULL,
  PRIMARY KEY (course_id, source_topic),
  CONSTRAINT practice_chapter_notes_topic_trimmed
    CHECK (source_topic = btrim(source_topic) AND source_topic <> ''),
  CONSTRAINT practice_chapter_notes_path_is_object_path
    CHECK (btrim(storage_path) <> '' AND storage_path NOT LIKE '/%' AND storage_path NOT LIKE '%://%')
);

CREATE INDEX IF NOT EXISTS practice_chapter_notes_storage_path_idx
  ON public.practice_chapter_notes (storage_path);

REVOKE ALL ON public.practice_chapter_notes FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.practice_chapter_notes TO authenticated;
GRANT ALL ON public.practice_chapter_notes TO service_role;

ALTER TABLE public.practice_chapter_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Chapter notes viewable with course access" ON public.practice_chapter_notes;
-- has_course_access already admits admins and master admins.
CREATE POLICY "Chapter notes viewable with course access"
  ON public.practice_chapter_notes
  FOR SELECT
  TO authenticated
  USING (public.has_course_access((SELECT auth.uid()), course_id));

-- May the signed-in user read this object of the resources bucket as chapter
-- notes? Only when it is listed for a course they can access.
CREATE OR REPLACE FUNCTION public.can_read_practice_notes(p_object_name text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_object_name IS NOT NULL AND auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.practice_chapter_notes n
      WHERE n.storage_path = p_object_name
        AND public.has_course_access(auth.uid(), n.course_id)
    )
    OR EXISTS (
      SELECT 1
      FROM public.quiz_questions qq
      JOIN public.quizzes q ON q.id = qq.quiz_id
      WHERE qq.chapter_notes_path = p_object_name
        AND public.has_course_access(auth.uid(), q.course_id)
    )
  );
$$;

REVOKE ALL ON FUNCTION public.can_read_practice_notes(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_practice_notes(text) TO authenticated, service_role;

-- Existing conditions kept word for word; one condition added at the end.
ALTER POLICY "Enrolled users can view resources" ON storage.objects
  USING (
    bucket_id = 'resources'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin(auth.uid())
      OR EXISTS (
        SELECT 1
        FROM public.lesson_resources lr
        JOIN public.lessons l ON l.id = lr.lesson_id
        JOIN public.enrollments e ON e.course_id = l.course_id
        WHERE e.user_id = auth.uid()
          AND lr.file_url LIKE ('%/' || objects.name)
      )
      OR (
        name LIKE 'lesson-pdfs/%'
        AND EXISTS (
          SELECT 1
          FROM public.lessons l
          WHERE (
              POSITION(('/resources/' || objects.name) IN COALESCE(l.content, '')) > 0
              OR EXISTS (
                SELECT 1
                FROM public.lesson_resources lr
                WHERE lr.lesson_id = l.id
                  AND POSITION(('/resources/' || objects.name) IN lr.file_url) > 0
              )
            )
            AND public.has_course_access(auth.uid(), l.course_id)
        )
      )
      OR public.can_read_practice_notes(objects.name)
    )
  );

-- Chapter notes for a practice question that has no lesson. Never returns answers.
CREATE OR REPLACE FUNCTION public.get_practice_question_notes(p_question_id uuid)
RETURNS TABLE(chapter_title text, storage_path text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(
      nullif(btrim(qq.chapter_notes_title), ''),
      n.chapter_title,
      nullif(btrim(qq.source_topic), ''),
      'Chapter notes'
    ),
    COALESCE(nullif(btrim(qq.chapter_notes_path), ''), n.storage_path)
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  LEFT JOIN public.lessons l
    ON l.id = COALESCE(qq.lesson_id, q.lesson_id)
   AND l.course_id = q.course_id
  LEFT JOIN public.practice_chapter_notes n
    ON n.course_id = q.course_id
   AND n.source_topic = btrim(qq.source_topic)
  WHERE qq.id = p_question_id
    AND l.id IS NULL
    AND COALESCE(nullif(btrim(qq.chapter_notes_path), ''), n.storage_path) IS NOT NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_practice_question_notes(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_practice_question_notes(uuid) TO service_role;