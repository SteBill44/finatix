-- How many questions each quiz has, and nothing else.
-- Students cannot read public.quiz_questions (admin-only RLS), so the app asks
-- this function which mock and final exams actually have questions. It returns
-- a quiz id and a number only: no question text, options, answers or
-- explanations ever leave the table. The quiz list itself is already public.
CREATE OR REPLACE FUNCTION public.get_quiz_question_counts(p_quiz_ids uuid[])
RETURNS TABLE(quiz_id uuid, question_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id,
         (SELECT count(*)::integer FROM public.quiz_questions qq WHERE qq.quiz_id = q.id)
  FROM public.quizzes q
  WHERE q.id = ANY ((COALESCE(p_quiz_ids, ARRAY[]::uuid[]))[1:200]);
$$;

REVOKE ALL ON FUNCTION public.get_quiz_question_counts(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_question_counts(uuid[]) TO authenticated, service_role;

COMMENT ON FUNCTION public.get_quiz_question_counts(uuid[]) IS
  'Returns (quiz_id, question_count) for up to 200 quizzes. Counts only; never question content.';