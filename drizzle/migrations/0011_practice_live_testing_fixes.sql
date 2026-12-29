-- Idempotent: every statement is CREATE OR REPLACE or a repeatable grant.

-- 1. Shuffle drag-and-drop items server-side while stripping their answer keys.
CREATE OR REPLACE FUNCTION public.shuffle_and_strip_drag_items(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SET search_path TO 'public'
AS $function$
DECLARE
  v_n integer;
  v_shuffled jsonb;
  v_all_positions boolean;
  v_unchanged boolean;
BEGIN
  IF p_items IS NULL THEN
    RETURN NULL;
  END IF;
  IF jsonb_typeof(p_items) <> 'array' THEN
    RETURN '[]'::jsonb;
  END IF;

  v_n := jsonb_array_length(p_items);
  IF v_n = 0 THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT jsonb_agg(e.elem ORDER BY random())
  INTO v_shuffled
  FROM jsonb_array_elements(p_items) AS e(elem);

  IF v_n >= 2 THEN
    -- Ordering questions carry a numeric correctPosition on every item.
    SELECT bool_and(jsonb_typeof(coalesce(e.elem -> 'correctPosition', e.elem -> 'correct_position')) = 'number')
    INTO v_all_positions
    FROM jsonb_array_elements(p_items) AS e(elem);

    IF coalesce(v_all_positions, false) THEN
      -- Never hand out the correct order.
      SELECT bool_and((coalesce(e.elem -> 'correctPosition', e.elem -> 'correct_position') #>> '{}')::numeric = e.ord - 1)
      INTO v_unchanged
      FROM jsonb_array_elements(v_shuffled) WITH ORDINALITY AS e(elem, ord);
    ELSE
      -- No answer positions to compare: at least never repeat the stored order.
      v_unchanged := (v_shuffled = p_items);
    END IF;

    IF coalesce(v_unchanged, false) THEN
      -- Rotate by one: the first item moves to the end.
      v_shuffled := (v_shuffled - 0) || jsonb_build_array(v_shuffled -> 0);
    END IF;
  END IF;

  RETURN public.strip_drag_item_answers(v_shuffled);
END;
$function$;

REVOKE ALL ON FUNCTION public.shuffle_and_strip_drag_items(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shuffle_and_strip_drag_items(jsonb) TO service_role;

-- 2. A lesson link only when the question really belongs to that lesson.
--    A question-level lesson_id column is honoured if one is ever added.
CREATE OR REPLACE FUNCTION public.get_practice_question_lesson(p_question_id uuid)
RETURNS TABLE(lesson_id uuid, lesson_title text, is_direct boolean)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT l.id, l.title, true
  FROM public.quiz_questions qq
  JOIN public.quizzes q ON q.id = qq.quiz_id
  JOIN public.lessons l
    ON l.id = COALESCE(nullif(to_jsonb(qq) ->> 'lesson_id', '')::uuid, q.lesson_id)
   AND l.course_id = q.course_id
  WHERE qq.id = p_question_id
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_practice_question_lesson(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_practice_question_lesson(uuid) TO service_role;

-- 3. Quiz questions: shuffle drag items whenever the answers are hidden.
CREATE OR REPLACE FUNCTION public.get_quiz_questions(_quiz_id uuid)
RETURNS TABLE(id uuid, quiz_id uuid, question text, options jsonb, correct_answer integer, correct_answers integer[], number_answer numeric, number_tolerance numeric, question_type text, order_index integer, explanation text, image_url text, hotspot_regions jsonb, drag_items jsonb, drag_targets jsonb, difficulty_level text, syllabus_area_index integer, created_at timestamp with time zone)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
    CASE WHEN _reveal THEN qq.drag_items ELSE public.shuffle_and_strip_drag_items(qq.drag_items) END,
    qq.drag_targets,
    qq.difficulty_level,
    qq.syllabus_area_index,
    qq.created_at
  FROM public.quiz_questions qq
  WHERE qq.quiz_id = _quiz_id
  ORDER BY qq.order_index;
END;
$function$;

-- 4. Practice selection: same plan and review order, plus a share of
--    interactive questions and shuffled drag items.
CREATE OR REPLACE FUNCTION public.get_adaptive_practice_questions(p_course_id uuid, p_count integer DEFAULT 10, p_syllabus_area_index integer DEFAULT NULL::integer, p_difficulty_level text DEFAULT NULL::text)
RETURNS TABLE(id uuid, quiz_id uuid, question text, question_type text, options jsonb, difficulty_level text, syllabus_area_index integer, image_url text, hotspot_regions jsonb, drag_items jsonb, drag_targets jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
#variable_conflict use_column
DECLARE
  v_user_id uuid := auth.uid();
  v_count integer;
  v_diff text := nullif(lower(btrim(p_difficulty_level)), '');
  v_now timestamptz := now();
  v_interactive_slots integer;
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

  -- Sessions of 5 or more aim for up to a fifth interactive questions.
  v_interactive_slots := CASE WHEN v_count >= 5 THEN floor(v_count * 0.2)::integer ELSE 0 END;

  RETURN QUERY
  WITH plan AS (
    SELECT pl.area_key, pl.weight, pl.allocation
    FROM public.practice_session_plan(v_user_id, p_course_id, v_count, p_syllabus_area_index, v_diff) pl
  ),
  pool AS (
    SELECT qq.id, qq.quiz_id, qq.question, qq.question_type, qq.options, qq.difficulty_level,
           qq.syllabus_area_index, qq.image_url, qq.hotspot_regions, qq.drag_items, qq.drag_targets,
           coalesce(qq.syllabus_area_index, -1) AS area_key,
           coalesce(qq.question_type, 'multiple_choice') IN ('drag_drop', 'multiple_response', 'number_entry') AS interactive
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
  ),
  need AS (
    SELECT GREATEST(0, v_interactive_slots - (SELECT count(*) FROM chosen c WHERE c.interactive))::integer AS n
  ),
  -- Interactive questions that are due or unseen (tiers 1-3) and not yet picked.
  swap_in AS (
    SELECT ps.id, ps.area_key, ps.tier, ps.weight,
           row_number() OVER (PARTITION BY ps.area_key ORDER BY ps.tier, ps.area_rank) AS k
    FROM passes ps
    WHERE ps.interactive
      AND ps.tier <= 3
      AND NOT EXISTS (SELECT 1 FROM chosen c WHERE c.id = ps.id)
  ),
  -- The picked multiple-choice questions with the lowest review priority in each area.
  swap_out AS (
    SELECT c.id, c.area_key, c.tier,
           row_number() OVER (PARTITION BY c.area_key ORDER BY c.pass DESC, c.tier DESC, c.area_rank DESC) AS k
    FROM chosen c
    WHERE NOT c.interactive
  ),
  -- Swap within the same area, and never displace a higher review priority.
  swaps AS (
    SELECT i.id AS in_id, o.id AS out_id
    FROM swap_in i
    JOIN swap_out o ON o.area_key = i.area_key AND o.k = i.k AND o.tier >= i.tier
    ORDER BY i.tier, i.weight DESC, random()
    LIMIT (SELECT n.n FROM need n)
  ),
  final AS (
    SELECT c.id, c.quiz_id, c.question, c.question_type, c.options, c.difficulty_level,
           c.syllabus_area_index, c.image_url, c.hotspot_regions, c.drag_items, c.drag_targets
    FROM chosen c
    WHERE NOT EXISTS (SELECT 1 FROM swaps s WHERE s.out_id = c.id)
    UNION ALL
    SELECT ps.id, ps.quiz_id, ps.question, ps.question_type, ps.options, ps.difficulty_level,
           ps.syllabus_area_index, ps.image_url, ps.hotspot_regions, ps.drag_items, ps.drag_targets
    FROM passes ps
    JOIN swaps s ON s.in_id = ps.id
  )
  SELECT f.id, f.quiz_id, f.question, f.question_type, f.options, f.difficulty_level,
         f.syllabus_area_index, f.image_url,
         public.strip_hotspot_answers(f.hotspot_regions),
         public.shuffle_and_strip_drag_items(f.drag_items),
         f.drag_targets
  FROM final f
  ORDER BY random();
END;
$function$;