-- Ledger of lessons that have already counted towards a streak (trigger-written only).
CREATE TABLE IF NOT EXISTS public.streak_lesson_credits (
  user_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  credited_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
REVOKE ALL ON public.streak_lesson_credits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.streak_lesson_credits TO service_role;
ALTER TABLE public.streak_lesson_credits ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS streak_lesson_credits_lesson_id_idx ON public.streak_lesson_credits (lesson_id);

-- Lessons completed before this change have already had their chance to count.
INSERT INTO public.streak_lesson_credits (user_id, lesson_id, credited_at)
SELECT lp.user_id, lp.lesson_id, coalesce(lp.completed_at, now())
FROM public.lesson_progress lp
WHERE lp.completed
ON CONFLICT (user_id, lesson_id) DO NOTHING;

-- One advance per Europe/London calendar day.
CREATE OR REPLACE FUNCTION public.record_study_day(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/London')::date;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.user_streaks AS s (user_id, current_streak, longest_streak, last_activity_date)
  VALUES (p_user_id, 1, 1, v_today)
  ON CONFLICT (user_id) DO UPDATE SET
    current_streak = CASE
      WHEN s.last_activity_date = v_today - 1 THEN coalesce(s.current_streak, 0) + 1
      ELSE 1
    END,
    longest_streak = greatest(
      coalesce(s.longest_streak, 0),
      CASE
        WHEN s.last_activity_date = v_today - 1 THEN coalesce(s.current_streak, 0) + 1
        ELSE 1
      END
    ),
    last_activity_date = v_today
  WHERE s.last_activity_date IS DISTINCT FROM v_today;
END;
$$;
REVOKE ALL ON FUNCTION public.record_study_day(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_study_day(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.streak_on_lesson_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_course_id uuid;
  v_new integer;
BEGIN
  IF NEW.completed IS TRUE AND (TG_OP = 'INSERT' OR OLD.completed IS DISTINCT FROM TRUE) THEN
    BEGIN
      SELECT l.course_id INTO v_course_id FROM public.lessons l WHERE l.id = NEW.lesson_id;
      IF v_course_id IS NOT NULL AND public.has_course_access(NEW.user_id, v_course_id) THEN
        INSERT INTO public.streak_lesson_credits (user_id, lesson_id)
        VALUES (NEW.user_id, NEW.lesson_id)
        ON CONFLICT (user_id, lesson_id) DO NOTHING;
        GET DIAGNOSTICS v_new = ROW_COUNT;
        IF v_new > 0 THEN
          PERFORM public.record_study_day(NEW.user_id);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      -- Never block a lesson being marked complete because of the streak.
      RAISE WARNING 'Streak update failed for user %: %', NEW.user_id, SQLERRM;
    END;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.streak_on_lesson_completed() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.streak_on_quiz_submitted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    PERFORM public.record_study_day(NEW.user_id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Streak update failed for user %: %', NEW.user_id, SQLERRM;
  END;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.streak_on_quiz_submitted() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS streak_on_lesson_completed_trg ON public.lesson_progress;
CREATE TRIGGER streak_on_lesson_completed_trg
AFTER INSERT OR UPDATE OF completed ON public.lesson_progress
FOR EACH ROW EXECUTE FUNCTION public.streak_on_lesson_completed();

DROP TRIGGER IF EXISTS streak_on_quiz_submitted_trg ON public.quiz_attempts;
CREATE TRIGGER streak_on_quiz_submitted_trg
AFTER INSERT ON public.quiz_attempts
FOR EACH ROW EXECUTE FUNCTION public.streak_on_quiz_submitted();

-- The streak is server-owned: students read their own row, nothing more.
DROP POLICY IF EXISTS "Users can manage their own streaks" ON public.user_streaks;
DROP POLICY IF EXISTS "Users can update their own streaks" ON public.user_streaks;
DROP POLICY IF EXISTS "Users can delete their own streaks" ON public.user_streaks;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.user_streaks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_streaks TO authenticated;
GRANT ALL ON public.user_streaks TO service_role;