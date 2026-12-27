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

-- Practice attempts and syllabus mastery are written only by trusted server
-- functions (validate-practice-answer, submit-quiz) using the service role.
-- Students keep SELECT on their own rows so dashboards and mastery views work.

DROP POLICY IF EXISTS "Users can insert their own attempts" ON public.user_question_attempts;
DROP POLICY IF EXISTS "Users can delete their own attempts" ON public.user_question_attempts;

DROP POLICY IF EXISTS "Users can insert their own mastery" ON public.user_syllabus_mastery;
DROP POLICY IF EXISTS "Users can update their own mastery" ON public.user_syllabus_mastery;
DROP POLICY IF EXISTS "Users can delete their own mastery" ON public.user_syllabus_mastery;

REVOKE INSERT, UPDATE, DELETE ON public.user_question_attempts FROM authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_syllabus_mastery FROM authenticated, anon;

GRANT SELECT ON public.user_question_attempts TO authenticated;
GRANT SELECT ON public.user_syllabus_mastery TO authenticated;
GRANT ALL ON public.user_question_attempts TO service_role;
GRANT ALL ON public.user_syllabus_mastery TO service_role;

-- Mastery updates accept a caller-supplied is_correct flag, so students must
-- not invoke this routine directly. Edge functions use the service role.
REVOKE ALL ON FUNCTION public.update_syllabus_mastery(uuid, uuid, integer, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_syllabus_mastery(uuid, uuid, integer, text, boolean) TO service_role;