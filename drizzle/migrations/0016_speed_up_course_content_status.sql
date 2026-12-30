-- Speed up get_course_content_status() with a set-based rewrite, and add indexes
-- on quiz_questions(quiz_id), quizzes(course_id) and lessons(course_id).
-- Same signature, SECURITY DEFINER, STABLE, search_path and sale rules as before.

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON public.quiz_questions (quiz_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_quizzes_course_id ON public.quizzes (course_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_lessons_course_id ON public.lessons (course_id);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.get_course_content_status()
 RETURNS TABLE(course_id uuid, is_free boolean, lesson_records integer, substantive_lessons integer, videos integer, questions integer, downloads integer, placeholder_downloads integer, mock_exams integer, usable_mocks integer, editorially_approved boolean, prerequisites_met boolean, on_sale boolean, taught_lessons integer, is_case_study boolean, blocked_reason text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
with lesson_stats as (
  select l.course_id,
    count(*)::int as lesson_records,
    (count(*) filter (where length(coalesce(l.content,'')) >= 1500))::int as substantive_lessons,
    (count(*) filter (where coalesce(l.video_url,'') <> '' and l.video_url not ilike '%example.com%'))::int as videos,
    (count(distinct l.id) filter (where public.lesson_is_taught(l.content, l.video_url)))::int as taught_lessons
  from lessons l
  group by l.course_id
), question_stats as (
  select z.course_id, count(*)::int as questions
  from quiz_questions q
  join quizzes z on z.id = q.quiz_id
  group by z.course_id
), resource_stats as (
  select l.course_id,
    (count(*) filter (where r.file_url not ilike '%example.com%' and coalesce(r.file_url,'') <> ''))::int as downloads,
    (count(*) filter (where r.file_url ilike '%example.com%' or coalesce(r.file_url,'') = ''))::int as placeholder_downloads
  from lesson_resources r
  join lessons l on l.id = r.lesson_id
  group by l.course_id
), quiz_question_counts as (
  select q.quiz_id, count(*) as n
  from quiz_questions q
  group by q.quiz_id
), mock_stats as (
  select z.course_id,
    count(*)::int as mock_exams,
    (count(*) filter (where coalesce(qc.n, 0) >= 20))::int as usable_mocks
  from quizzes z
  left join quiz_question_counts qc on qc.quiz_id = z.id
  where z.quiz_type = 'mock_exam'
  group by z.course_id
), base as (
  select c.id, (c.price = 0) as is_free,
    (c.slug ilike '%case-study%') as is_case_study,
    coalesce(ls.lesson_records, 0) as lesson_records,
    coalesce(ls.substantive_lessons, 0) as substantive_lessons,
    coalesce(ls.videos, 0) as videos,
    coalesce(ls.taught_lessons, 0) as taught_lessons,
    coalesce(qs.questions, 0) as questions,
    coalesce(rs.downloads, 0) as downloads,
    coalesce(rs.placeholder_downloads, 0) as placeholder_downloads,
    coalesce(ms.mock_exams, 0) as mock_exams,
    coalesce(ms.usable_mocks, 0) as usable_mocks,
    coalesce(a.approved, false) as editorially_approved
  from courses c
  left join lesson_stats ls on ls.course_id = c.id
  left join question_stats qs on qs.course_id = c.id
  left join resource_stats rs on rs.course_id = c.id
  left join mock_stats ms on ms.course_id = c.id
  left join course_editorial_approvals a on a.course_id = c.id
), ev as (
  select b.*, public.evaluate_course_readiness(b.lesson_records, b.taught_lessons, b.questions, b.usable_mocks, b.is_case_study) as prereq
  from base b
)
select id as course_id, is_free, lesson_records, substantive_lessons, videos, questions, downloads, placeholder_downloads,
  mock_exams, usable_mocks, editorially_approved, prereq as prerequisites_met, (editorially_approved and prereq) as on_sale,
  taught_lessons, is_case_study,
  case when is_case_study then 'case_study_policy_pending' end as blocked_reason
from ev
$function$;
