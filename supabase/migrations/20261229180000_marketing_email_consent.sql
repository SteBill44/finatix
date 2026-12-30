-- Marketing email consent for UK GDPR and PECR.
-- Existing users have no row and are treated as not opted in.
-- Writes go through SECURITY DEFINER functions so timestamps, wording and
-- audit history cannot be rewritten by the client.

CREATE TABLE public.marketing_email_consent (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  opted_in BOOLEAN NOT NULL DEFAULT false,
  wording_version TEXT NOT NULL,
  wording TEXT NOT NULL,
  source TEXT NOT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  unsubscribe_token TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketing_email_consent_source_check CHECK (
    source IN (
      'signup_email',
      'signup_oauth',
      'complete_profile',
      'account_settings',
      'unsubscribe_link',
      'checkout_account'
    )
  ),
  CONSTRAINT marketing_email_consent_wording_version_check CHECK (
    wording_version IN ('2026-12-29')
  )
);

CREATE TABLE public.marketing_email_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opted_in BOOLEAN NOT NULL,
  wording_version TEXT NOT NULL,
  wording TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketing_email_consent_events_source_check CHECK (
    source IN (
      'signup_email',
      'signup_oauth',
      'complete_profile',
      'account_settings',
      'unsubscribe_link',
      'checkout_account'
    )
  )
);

CREATE INDEX marketing_email_consent_events_user_id_created_at_idx
  ON public.marketing_email_consent_events (user_id, created_at DESC);

ALTER TABLE public.marketing_email_consent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_email_consent_events ENABLE ROW LEVEL SECURITY;

-- No direct table access from the browser. Clients use the RPCs below.
REVOKE ALL ON public.marketing_email_consent FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.marketing_email_consent_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.marketing_email_consent TO service_role;
GRANT ALL ON public.marketing_email_consent_events TO service_role;

CREATE OR REPLACE FUNCTION public.marketing_consent_wording(p_version TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE p_version
    WHEN '2026-12-29' THEN
      'Yes, I want Finatix to email me about courses, offers and study tips. I can unsubscribe at any time. This is optional and is not required to create an account.'
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION public.record_marketing_email_consent(
  p_opted_in BOOLEAN,
  p_wording_version TEXT,
  p_source TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_wording TEXT;
  v_token TEXT;
  v_existing public.marketing_email_consent%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_opted_in IS NULL THEN
    RAISE EXCEPTION 'Consent choice is required';
  END IF;

  IF p_source IS NULL OR p_source NOT IN (
    'signup_email',
    'signup_oauth',
    'complete_profile',
    'account_settings',
    'checkout_account'
  ) THEN
    RAISE EXCEPTION 'Invalid consent source';
  END IF;

  v_wording := public.marketing_consent_wording(p_wording_version);
  IF v_wording IS NULL THEN
    RAISE EXCEPTION 'Unknown consent wording version';
  END IF;

  SELECT * INTO v_existing
  FROM public.marketing_email_consent
  WHERE user_id = v_user_id;

  IF p_opted_in THEN
    v_token := COALESCE(
      v_existing.unsubscribe_token,
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    );
  ELSE
    -- Keep the previous token so older unsubscribe links still work.
    v_token := v_existing.unsubscribe_token;
  END IF;

  INSERT INTO public.marketing_email_consent (
    user_id, opted_in, wording_version, wording, source, decided_at,
    unsubscribe_token, updated_at
  ) VALUES (
    v_user_id, p_opted_in, p_wording_version, v_wording, p_source, now(),
    v_token, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    opted_in = EXCLUDED.opted_in,
    wording_version = EXCLUDED.wording_version,
    wording = EXCLUDED.wording,
    source = EXCLUDED.source,
    decided_at = EXCLUDED.decided_at,
    unsubscribe_token = COALESCE(EXCLUDED.unsubscribe_token, public.marketing_email_consent.unsubscribe_token),
    updated_at = now();

  INSERT INTO public.marketing_email_consent_events (
    user_id, opted_in, wording_version, wording, source
  ) VALUES (
    v_user_id, p_opted_in, p_wording_version, v_wording, p_source
  );

  RETURN jsonb_build_object(
    'opted_in', p_opted_in,
    'wording_version', p_wording_version,
    'wording', v_wording,
    'source', p_source,
    'decided_at', now(),
    'recorded', true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_marketing_email_consent()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_row public.marketing_email_consent%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_row
  FROM public.marketing_email_consent
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'opted_in', false,
      'recorded', false,
      'wording_version', NULL,
      'wording', NULL,
      'source', NULL,
      'decided_at', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'opted_in', v_row.opted_in,
    'recorded', true,
    'wording_version', v_row.wording_version,
    'wording', v_row.wording,
    'source', v_row.source,
    'decided_at', v_row.decided_at
  );
END;
$$;

-- Used by trusted email senders. Missing rows mean not opted in.
CREATE OR REPLACE FUNCTION public.can_send_marketing_email(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT opted_in FROM public.marketing_email_consent WHERE user_id = p_user_id),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.marketing_unsubscribe_token_for_user(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token TEXT;
BEGIN
  SELECT unsubscribe_token INTO v_token
  FROM public.marketing_email_consent
  WHERE user_id = p_user_id AND opted_in = true;

  IF v_token IS NOT NULL THEN
    RETURN v_token;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.marketing_email_consent WHERE user_id = p_user_id AND opted_in = true
  ) THEN
    RETURN NULL;
  END IF;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  UPDATE public.marketing_email_consent
  SET unsubscribe_token = v_token, updated_at = now()
  WHERE user_id = p_user_id AND opted_in = true;

  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.unsubscribe_marketing_email(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.marketing_email_consent%ROWTYPE;
  v_wording TEXT;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_token');
  END IF;

  SELECT * INTO v_row
  FROM public.marketing_email_consent
  WHERE unsubscribe_token = trim(p_token);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_token');
  END IF;

  IF v_row.opted_in = false THEN
    RETURN jsonb_build_object('success', true, 'already_unsubscribed', true);
  END IF;

  v_wording := public.marketing_consent_wording(v_row.wording_version);

  UPDATE public.marketing_email_consent
  SET opted_in = false,
      source = 'unsubscribe_link',
      decided_at = now(),
      updated_at = now()
  WHERE user_id = v_row.user_id;

  INSERT INTO public.marketing_email_consent_events (
    user_id, opted_in, wording_version, wording, source
  ) VALUES (
    v_row.user_id,
    false,
    v_row.wording_version,
    COALESCE(v_wording, v_row.wording),
    'unsubscribe_link'
  );

  RETURN jsonb_build_object('success', true, 'already_unsubscribed', false);
END;
$$;

-- Capture the signup checkbox even when email confirmation means there is no session yet.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_opt_in BOOLEAN := false;
  v_version TEXT;
  v_source TEXT;
  v_wording TEXT;
  v_token TEXT;
BEGIN
  v_full_name := TRIM(COALESCE(new.raw_user_meta_data ->> 'full_name', 'User'));

  IF LENGTH(v_full_name) < 1 OR LENGTH(v_full_name) > 100 THEN
    v_full_name := 'User';
  END IF;

  v_full_name := regexp_replace(v_full_name, '[<>"''\\]', '', 'g');

  INSERT INTO public.profiles (user_id, full_name)
  VALUES (new.id, v_full_name)
  ON CONFLICT (user_id) DO NOTHING;

  v_version := NULLIF(TRIM(COALESCE(new.raw_user_meta_data ->> 'marketing_consent_wording_version', '')), '');
  v_source := NULLIF(TRIM(COALESCE(new.raw_user_meta_data ->> 'marketing_consent_source', '')), '');
  v_wording := public.marketing_consent_wording(v_version);

  IF v_wording IS NOT NULL AND v_source IN ('signup_email', 'signup_oauth', 'checkout_account') THEN
    v_opt_in := lower(COALESCE(new.raw_user_meta_data ->> 'marketing_emails_opt_in', 'false')) IN ('true', 't', '1');

    IF v_opt_in THEN
      v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    END IF;

    INSERT INTO public.marketing_email_consent (
      user_id, opted_in, wording_version, wording, source, decided_at, unsubscribe_token
    ) VALUES (
      new.id, v_opt_in, v_version, v_wording, v_source, now(), v_token
    )
    ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.marketing_email_consent_events (
      user_id, opted_in, wording_version, wording, source
    ) VALUES (
      new.id, v_opt_in, v_version, v_wording, v_source
    );
  END IF;

  RETURN new;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to create profile for user %: %', new.id, SQLERRM;
    RETURN new;
END;
$$;

REVOKE ALL ON FUNCTION public.marketing_consent_wording(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_marketing_email_consent(BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_marketing_email_consent() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_send_marketing_email(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.marketing_unsubscribe_token_for_user(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.unsubscribe_marketing_email(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.record_marketing_email_consent(BOOLEAN, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_marketing_email_consent() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_send_marketing_email(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.marketing_unsubscribe_token_for_user(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.unsubscribe_marketing_email(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.marketing_consent_wording(TEXT) TO service_role;

CREATE TRIGGER update_marketing_email_consent_updated_at
BEFORE UPDATE ON public.marketing_email_consent
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
