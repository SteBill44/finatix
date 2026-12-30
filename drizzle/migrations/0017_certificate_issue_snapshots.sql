-- Snapshot the holder name, course title, template version and final-exam
-- result at issue time so later profile or catalogue edits cannot rewrite an
-- issued certificate. Existing rows are backfilled from the live joins.
-- Apply this migration before deploying the matching app and
-- generate-certificate function.

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS holder_name text,
  ADD COLUMN IF NOT EXISTS course_title text,
  ADD COLUMN IF NOT EXISTS template_version text,
  ADD COLUMN IF NOT EXISTS passed_final_exam boolean;

COMMENT ON COLUMN public.certificates.holder_name IS
  'Student name frozen when the certificate was issued.';
COMMENT ON COLUMN public.certificates.course_title IS
  'Course title frozen when the certificate was issued.';
COMMENT ON COLUMN public.certificates.template_version IS
  'Visual template used for this certificate, e.g. sidebar-1.';
COMMENT ON COLUMN public.certificates.passed_final_exam IS
  'True when the certificate was issued after a passed final exam.';

UPDATE public.certificates c
SET
  holder_name = COALESCE(
    NULLIF(btrim(c.holder_name), ''),
    NULLIF(btrim(p.full_name), ''),
    NULLIF(btrim(concat_ws(' ', p.first_name, p.last_name)), '')
  ),
  course_title = COALESCE(NULLIF(btrim(c.course_title), ''), co.title),
  template_version = COALESCE(NULLIF(btrim(c.template_version), ''), 'sidebar-1')
FROM public.certificates src
LEFT JOIN public.profiles p ON p.user_id = src.user_id
LEFT JOIN public.courses co ON co.id = src.course_id
WHERE c.id = src.id
  AND (
    c.holder_name IS NULL
    OR c.course_title IS NULL
    OR c.template_version IS NULL
  );

UPDATE public.certificates c
SET passed_final_exam = EXISTS (
  SELECT 1
  FROM public.quizzes q
  JOIN public.courses co ON co.id = c.course_id
  JOIN public.quiz_attempts qa
    ON qa.quiz_id = q.id
   AND qa.user_id = c.user_id
  WHERE q.course_id = c.course_id
    AND q.quiz_type = 'final_exam'
    AND EXISTS (
      SELECT 1 FROM public.quiz_questions qq WHERE qq.quiz_id = q.id
    )
    AND public.quiz_attempt_passed(qa.score, qa.max_score, q.quiz_type, co.slug)
)
WHERE c.passed_final_exam IS NULL;

-- verify_certificate stays SECURITY DEFINER and callable by anon, but now
-- prefers the snapshot and falls back to the live profile and course title.
DROP FUNCTION IF EXISTS public.verify_certificate(text);

CREATE FUNCTION public.verify_certificate(p_certificate_number text)
RETURNS TABLE(
  certificate_number text,
  issued_at timestamptz,
  course_title text,
  holder_name text,
  passed_final_exam boolean,
  template_version text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.certificate_number,
    c.issued_at,
    COALESCE(NULLIF(btrim(c.course_title), ''), co.title) AS course_title,
    COALESCE(
      NULLIF(btrim(c.holder_name), ''),
      NULLIF(btrim(p.full_name), ''),
      NULLIF(btrim(concat_ws(' ', p.first_name, p.last_name)), '')
    ) AS holder_name,
    COALESCE(c.passed_final_exam, false) AS passed_final_exam,
    COALESCE(NULLIF(btrim(c.template_version), ''), 'sidebar-1') AS template_version
  FROM public.certificates c
  LEFT JOIN public.courses co ON co.id = c.course_id
  LEFT JOIN public.profiles p ON p.user_id = c.user_id
  WHERE c.certificate_number = p_certificate_number
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.verify_certificate(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate(text) TO anon, authenticated;
