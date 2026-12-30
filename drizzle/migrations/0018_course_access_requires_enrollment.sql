-- Course material requires both an enrollment and a current right to that
-- course. Admins keep unrestricted access. Lifetime (Unlimited Bundle) buyers
-- are enrolled in every course, including courses added later.

CREATE OR REPLACE FUNCTION public.has_lifetime_access(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  active_env text;
BEGIN
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;

  active_env := public.active_payments_environment();

  RETURN EXISTS (
    SELECT 1
    FROM public.course_purchases p
    WHERE p.user_id = _user_id
      AND p.price_id = 'complete_cima_bundle_onetime'
      AND p.status IN ('paid', 'complete', 'completed')
      AND p.refunded_at IS NULL
      AND p.disputed_at IS NULL
      AND (p.environment = active_env OR p.environment = 'live')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.has_lifetime_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_lifetime_access(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_in_date_membership(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  active_env text;
BEGIN
  IF _user_id IS NULL THEN
    RETURN false;
  END IF;

  active_env := public.active_payments_environment();

  RETURN EXISTS (
    SELECT 1
    FROM public.subscriptions s
    WHERE s.user_id = _user_id
      AND (s.environment = active_env OR s.environment = 'live')
      AND (
        (s.status IN ('active', 'trialing')
          AND (s.current_period_end IS NULL OR s.current_period_end > now()))
        OR (s.status = 'canceled' AND s.current_period_end > now())
      )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.has_in_date_membership(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_in_date_membership(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_paid_entitlement(_user_id uuid, _course_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result boolean;
  active_env text;
BEGIN
  IF _user_id IS NULL OR _course_id IS NULL THEN
    RETURN false;
  END IF;

  active_env := public.active_payments_environment();

  SELECT
    EXISTS (
      SELECT 1 FROM public.course_purchases p
      WHERE p.user_id = _user_id
        AND p.course_id = _course_id
        AND p.status IN ('paid', 'complete', 'completed')
        AND p.refunded_at IS NULL
        AND p.disputed_at IS NULL
        AND (p.environment = active_env OR p.environment = 'live')
    )
    OR EXISTS (
      SELECT 1 FROM public.enrollments e
      WHERE e.user_id = _user_id
        AND e.course_id = _course_id
        AND e.granted_by_admin
    )
    OR public.has_lifetime_access(_user_id)
    OR public.has_in_date_membership(_user_id)
  INTO result;

  RETURN coalesce(result, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.has_course_access(_user_id uuid, _course_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result boolean;
BEGIN
  IF _user_id IS NULL OR _course_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT
    public.has_role(_user_id, 'admin'::app_role)
    OR public.is_master_admin(_user_id)
    OR (
      EXISTS (
        SELECT 1 FROM public.enrollments e
        WHERE e.user_id = _user_id AND e.course_id = _course_id
      )
      AND (
        public.is_free_course(_course_id)
        OR public.has_paid_entitlement(_user_id, _course_id)
      )
    )
  INTO result;

  RETURN coalesce(result, false);
END;
$$;

-- Existing paid buyers and lifetime members keep access: restore any missing
-- enrollment rows without touching lesson progress or quiz history.
INSERT INTO public.enrollments (user_id, course_id)
SELECT DISTINCT p.user_id, p.course_id
FROM public.course_purchases p
WHERE p.user_id IS NOT NULL
  AND p.course_id IS NOT NULL
  AND p.status IN ('paid', 'complete', 'completed')
  AND p.refunded_at IS NULL
  AND p.disputed_at IS NULL
  AND (p.environment = public.active_payments_environment() OR p.environment = 'live')
ON CONFLICT (user_id, course_id) DO NOTHING;

INSERT INTO public.enrollments (user_id, course_id)
SELECT DISTINCT p.user_id, c.id
FROM public.course_purchases p
CROSS JOIN public.courses c
WHERE p.user_id IS NOT NULL
  AND p.price_id = 'complete_cima_bundle_onetime'
  AND p.status IN ('paid', 'complete', 'completed')
  AND p.refunded_at IS NULL
  AND p.disputed_at IS NULL
  AND (p.environment = public.active_payments_environment() OR p.environment = 'live')
ON CONFLICT (user_id, course_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.enroll_lifetime_members_in_new_course()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.enrollments (user_id, course_id)
  SELECT DISTINCT p.user_id, NEW.id
  FROM public.course_purchases p
  WHERE p.user_id IS NOT NULL
    AND p.price_id = 'complete_cima_bundle_onetime'
    AND p.status IN ('paid', 'complete', 'completed')
    AND p.refunded_at IS NULL
    AND p.disputed_at IS NULL
    AND (p.environment = public.active_payments_environment() OR p.environment = 'live')
  ON CONFLICT (user_id, course_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enroll_lifetime_members_on_course_insert ON public.courses;
CREATE TRIGGER enroll_lifetime_members_on_course_insert
AFTER INSERT ON public.courses
FOR EACH ROW
EXECUTE FUNCTION public.enroll_lifetime_members_in_new_course();

CREATE OR REPLACE FUNCTION public.enroll_user_in_course(p_user_id uuid, p_course_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user_id IS NULL OR p_course_id IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO public.enrollments (user_id, course_id)
  VALUES (p_user_id, p_course_id)
  ON CONFLICT (user_id, course_id) DO NOTHING;
END;
$$;

REVOKE ALL ON FUNCTION public.enroll_user_in_course(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enroll_user_in_course(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_guest_purchases()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_email text;
  v_claimed integer := 0;
  v_lifetime boolean := false;
  r record;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN 0;
  END IF;

  SELECT lower(email) INTO v_email FROM auth.users WHERE id = v_user_id;
  IF v_email IS NULL THEN
    RETURN 0;
  END IF;

  FOR r IN
    UPDATE public.course_purchases
    SET user_id = v_user_id
    WHERE user_id IS NULL
      AND status = 'paid'
      AND lower(customer_email) = v_email
    RETURNING course_id, price_id
  LOOP
    v_claimed := v_claimed + 1;
    IF r.price_id = 'complete_cima_bundle_onetime' THEN
      v_lifetime := true;
    END IF;
    IF r.course_id IS NOT NULL THEN
      PERFORM public.enroll_user_in_course(v_user_id, r.course_id);
    END IF;
  END LOOP;

  IF v_lifetime OR public.has_lifetime_access(v_user_id) THEN
    INSERT INTO public.enrollments (user_id, course_id)
    SELECT v_user_id, c.id
    FROM public.courses c
    ON CONFLICT (user_id, course_id) DO NOTHING;
  END IF;

  RETURN v_claimed;
END;
$$;

-- Full membership refunds end access immediately. Course purchases are
-- revoked separately by revoke_purchase_access.
CREATE OR REPLACE FUNCTION public.revoke_membership_access(
  p_environment text,
  p_subscription_id text
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_affected integer := 0;
BEGIN
  IF p_subscription_id IS NULL OR p_environment IS NULL THEN
    RETURN 0;
  END IF;

  UPDATE public.subscriptions
  SET status = 'canceled',
      current_period_end = now(),
      cancel_at_period_end = true,
      updated_at = now()
  WHERE stripe_subscription_id = p_subscription_id
    AND environment = p_environment;

  GET DIAGNOSTICS v_affected = ROW_COUNT;
  RETURN v_affected;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_membership_access(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_membership_access(text, text) TO service_role;

-- Lesson videos follow the same enrollment-and-right rule as lesson rows.
DROP POLICY IF EXISTS "Enrolled users can view lesson videos" ON storage.objects;
CREATE POLICY "Enrolled users can view lesson videos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'lesson-videos'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.is_master_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.lessons l
      WHERE l.id::text = (storage.foldername(name))[1]
        AND public.has_course_access(auth.uid(), l.course_id)
    )
  )
);

-- Resource files no longer open from an enrollment row alone.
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
      WHERE lr.file_url LIKE ('%/' || objects.name)
        AND public.has_course_access(auth.uid(), l.course_id)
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
