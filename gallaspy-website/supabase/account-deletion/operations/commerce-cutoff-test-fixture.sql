-- SYNTHETIC ONLY: append within BEGIN ... ROLLBACK on an empty commerce dev DB.
-- Never execute against a live commerce project. No Auth rows or provider calls.
do $$ begin
 if to_regclass('public.native_apparel_checkout_sessions') is not null or
    to_regclass('public.apparel_payment_attempts') is not null or
    to_regclass('public.gallaspy_points_ledger') is not null or
    to_regprocedure('public.prepare_native_apparel_payment(text,jsonb,text,jsonb,jsonb,integer)') is not null or
    to_regprocedure('public.prepare_rewards_apparel_payment(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer)') is not null or
    to_regprocedure('public.prepare_website_apparel_payment(uuid,text,jsonb,jsonb,integer)') is not null or
    to_regprocedure('public.reserve_apparel_rewards(uuid,uuid,integer)') is not null
 then raise exception 'Commerce fixture requires empty isolated schema'; end if;
end $$;
CREATE TABLE IF NOT EXISTS public.native_apparel_checkout_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  items jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  consumed_at timestamptz,
  payment_state text NOT NULL DEFAULT 'ready',
  payment_attempt_id uuid,
  square_payment_id text,
  payment_started_at timestamptz,
  payment_completed_at timestamptz,
  CONSTRAINT native_checkout_payment_state
    CHECK (
      payment_state IN (
        'ready',
        'processing',
        'completed',
        'needs_review'
      )
    ),
  CONSTRAINT native_checkout_items_array
    CHECK (jsonb_typeof(items) = 'array')
);

CREATE INDEX IF NOT EXISTS native_checkout_expiry_idx
  ON public.native_apparel_checkout_sessions (expires_at);

ALTER TABLE public.native_apparel_checkout_sessions
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.native_apparel_checkout_sessions
  FROM PUBLIC, anon, authenticated;


-- Test the existing owner FK's SET NULL behavior by explicitly clearing a
-- synthetic UUID. No changes to auth.users are made.
alter table public.native_apparel_checkout_sessions add column user_id uuid;
grant select,insert,update on public.native_apparel_checkout_sessions to service_role;
insert into public.native_apparel_checkout_sessions(token_hash,items,user_id) values ('preexisting-owner','[]','00000000-0000-4000-8000-000000000001');
create table public.apparel_payment_attempts(
 id uuid primary key default gen_random_uuid(), native_session_id uuid,
 website_checkout_id uuid, idempotency_key uuid not null unique, order_reference text not null,
 order_payload jsonb not null, order_items jsonb not null, amount_cents integer not null,
 payment_state text not null default 'prepared', rewards_user_id uuid, rewards_points_used integer not null default 0
);
create unique index synthetic_website_checkout_uniq on public.apparel_payment_attempts(website_checkout_id) where website_checkout_id is not null;
create table public.gallaspy_points_ledger(
 user_id uuid not null, points integer not null, transaction_type text,source_type text,source_id text,description text
);
alter table public.apparel_payment_attempts enable row level security;
alter table public.gallaspy_points_ledger enable row level security;
revoke all on public.apparel_payment_attempts,public.gallaspy_points_ledger from public,anon,authenticated;
-- The four function bodies below are the existing read-only inspected commerce
-- definitions from the live schema as of the review date. Only test tables
-- are present in this rollback fixture; production definitions are not altered.
CREATE OR REPLACE FUNCTION public.prepare_native_apparel_payment(p_token_hash text, p_items jsonb, p_order_reference text, p_order_payload jsonb, p_order_items jsonb, p_amount_cents integer)
 RETURNS TABLE(claimed boolean, attempt_id uuid, claim_status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_session public.native_apparel_checkout_sessions%ROWTYPE;
  v_attempt uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized payment preparation';
  END IF;

  SELECT *
  INTO v_session
  FROM public.native_apparel_checkout_sessions
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 'not_found'::text;
    RETURN;
  END IF;

  IF v_session.payment_state <> 'ready' THEN
    RETURN QUERY SELECT false, NULL::uuid, v_session.payment_state;
    RETURN;
  END IF;

  IF v_session.expires_at <= now() THEN
    RETURN QUERY SELECT false, NULL::uuid, 'expired'::text;
    RETURN;
  END IF;

  IF v_session.consumed_at IS NOT NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, 'consumed'::text;
    RETURN;
  END IF;

  IF v_session.items <> p_items THEN
    RETURN QUERY SELECT false, NULL::uuid, 'cart_mismatch'::text;
    RETURN;
  END IF;

  IF p_amount_cents <= 0
     OR p_order_reference IS NULL
     OR length(trim(p_order_reference)) = 0
     OR jsonb_typeof(p_order_payload) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_order_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_order_items) = 0
     OR (p_order_payload->>'total_cents')::integer
        IS DISTINCT FROM p_amount_cents
     OR p_order_payload->>'order_reference'
        IS DISTINCT FROM p_order_reference
  THEN
    RAISE EXCEPTION 'Invalid payment preparation data';
  END IF;

  v_attempt := gen_random_uuid();

  INSERT INTO public.apparel_payment_attempts (
    native_session_id,
    idempotency_key,
    order_reference,
    order_payload,
    order_items,
    amount_cents,
    payment_state
  )
  VALUES (
    v_session.id,
    v_attempt,
    p_order_reference,
    p_order_payload,
    p_order_items,
    p_amount_cents,
    'prepared'
  );

  UPDATE public.native_apparel_checkout_sessions
  SET payment_state = 'processing',
      payment_attempt_id = v_attempt,
      payment_started_at = now()
  WHERE id = v_session.id;

  RETURN QUERY SELECT true, v_attempt, 'processing'::text;
END;
$function$;
CREATE OR REPLACE FUNCTION public.prepare_website_apparel_payment(p_website_checkout_id uuid, p_order_reference text, p_order_payload jsonb, p_order_items jsonb, p_amount_cents integer)
 RETURNS TABLE(claimed boolean, attempt_id uuid, claim_status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_attempt_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized payment preparation';
  END IF;

  IF p_website_checkout_id IS NULL
     OR p_amount_cents <= 0
     OR NULLIF(trim(p_order_reference), '') IS NULL
     OR jsonb_typeof(p_order_payload) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_order_items) IS DISTINCT FROM 'array'
  THEN
    RAISE EXCEPTION 'Invalid website payment preparation';
  END IF;

  IF jsonb_array_length(p_order_items) = 0
     OR (p_order_payload->>'total_cents')::integer
        IS DISTINCT FROM p_amount_cents
     OR p_order_payload->>'order_reference'
        IS DISTINCT FROM p_order_reference
  THEN
    RAISE EXCEPTION 'Website payment data mismatch';
  END IF;

  v_attempt_id := gen_random_uuid();

  INSERT INTO public.apparel_payment_attempts (
    website_checkout_id,
    idempotency_key,
    order_reference,
    order_payload,
    order_items,
    amount_cents,
    payment_state
  )
  VALUES (
    p_website_checkout_id,
    v_attempt_id,
    p_order_reference,
    p_order_payload,
    p_order_items,
    p_amount_cents,
    'prepared'
  )
  ON CONFLICT (website_checkout_id)
    WHERE website_checkout_id IS NOT NULL
  DO NOTHING;

  IF NOT FOUND THEN
    RETURN QUERY
      SELECT false, NULL::uuid, 'already_submitted'::text;
    RETURN;
  END IF;

  RETURN QUERY
    SELECT true, v_attempt_id, 'prepared'::text;
END;
$function$;
CREATE OR REPLACE FUNCTION public.reserve_apparel_rewards(p_attempt_id uuid, p_user_id uuid, p_points integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    v_attempt public.apparel_payment_attempts%ROWTYPE;
    v_native_user uuid;
    v_subtotal integer;
    v_shipping integer;
    v_tax integer;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized rewards reservation';
    END IF;

    IF p_user_id IS NULL
       OR p_attempt_id IS NULL
       OR p_points IS NULL
       OR p_points < 500 THEN
        RAISE EXCEPTION 'Minimum redemption is 500 points';
    END IF;

    SELECT *
    INTO v_attempt
    FROM public.apparel_payment_attempts
    WHERE idempotency_key = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Checkout attempt not found';
    END IF;

    IF v_attempt.payment_state <> 'prepared' THEN
        RAISE EXCEPTION 'Checkout is no longer available';
    END IF;

    IF v_attempt.native_session_id IS NOT NULL THEN
        SELECT user_id
        INTO v_native_user
        FROM public.native_apparel_checkout_sessions
        WHERE id = v_attempt.native_session_id;

        IF v_native_user IS DISTINCT FROM p_user_id THEN
            RAISE EXCEPTION 'Rewards account mismatch';
        END IF;
    END IF;

    IF v_attempt.rewards_points_used > 0 THEN
        IF v_attempt.rewards_user_id = p_user_id
           AND v_attempt.rewards_points_used = p_points THEN
            RETURN true;
        END IF;

        RAISE EXCEPTION 'Rewards already reserved';
    END IF;

    v_subtotal :=
        (v_attempt.order_payload->>'subtotal_cents')::integer;

    v_shipping :=
        (v_attempt.order_payload->>'shipping_cents')::integer;

    v_tax :=
        (v_attempt.order_payload->>'tax_cents')::integer;

    IF v_subtotal IS NULL
       OR v_shipping IS NULL
       OR v_tax IS NULL
       OR v_subtotal < 0
       OR v_shipping < 0
       OR v_tax < 0
       OR p_points > v_subtotal THEN
        RAISE EXCEPTION 'Invalid eligible rewards amount';
    END IF;

    IF v_attempt.amount_cents IS DISTINCT FROM
       v_subtotal + v_shipping + v_tax - p_points THEN
        RAISE EXCEPTION 'Rewards checkout total mismatch';
    END IF;

    INSERT INTO public.gallaspy_points_ledger (
        user_id,
        points,
        transaction_type,
        source_type,
        source_id,
        description
    )
    VALUES (
        p_user_id,
        -p_points,
        'redeem',
        'apparel_rewards_reservation',
        p_attempt_id::text,
        'Pro Shop rewards reservation'
    );

    UPDATE public.apparel_payment_attempts
    SET rewards_user_id = p_user_id,
        rewards_points_used = p_points
    WHERE idempotency_key = p_attempt_id;

    RETURN true;
END;
$function$;
CREATE OR REPLACE FUNCTION public.prepare_rewards_apparel_payment(p_native_token_hash text, p_website_checkout_id uuid, p_user_id uuid, p_points integer, p_items jsonb, p_order_reference text, p_order_payload jsonb, p_order_items jsonb, p_amount_cents integer)
 RETURNS TABLE(claimed boolean, attempt_id uuid, claim_status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_claim record;
  v_user_id uuid;
  v_subtotal integer;
  v_reserved boolean;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized rewards checkout';
  END IF;

  IF p_points IS NULL OR p_points < 500 THEN
    RAISE EXCEPTION 'Minimum redemption is 500 points';
  END IF;

  v_subtotal :=
    (p_order_payload->>'subtotal_cents')::integer;

  IF v_subtotal IS NULL OR p_points >= v_subtotal THEN
    RAISE EXCEPTION
      'Rewards cannot cover the entire merchandise subtotal';
  END IF;

  IF NULLIF(TRIM(p_native_token_hash), '') IS NOT NULL
     AND p_website_checkout_id IS NULL THEN

    SELECT c.*
    INTO v_claim
    FROM public.prepare_native_apparel_payment(
      p_native_token_hash,
      p_items,
      p_order_reference,
      p_order_payload,
      p_order_items,
      p_amount_cents
    ) c;

    IF v_claim.claimed IS DISTINCT FROM true THEN
      RETURN QUERY SELECT
        false,
        NULL::uuid,
        v_claim.claim_status::text;
      RETURN;
    END IF;

    SELECT s.user_id
    INTO v_user_id
    FROM public.apparel_payment_attempts a
    JOIN public.native_apparel_checkout_sessions s
      ON s.id = a.native_session_id
    WHERE a.idempotency_key = v_claim.attempt_id;

    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'Authenticated rewards account required';
    END IF;

    IF p_user_id IS NOT NULL
       AND p_user_id IS DISTINCT FROM v_user_id THEN
      RAISE EXCEPTION 'Rewards account mismatch';
    END IF;

  ELSIF NULLIF(TRIM(p_native_token_hash), '') IS NULL
        AND p_website_checkout_id IS NOT NULL THEN

    IF p_user_id IS NULL THEN
      RAISE EXCEPTION 'Authenticated rewards account required';
    END IF;

    v_user_id := p_user_id;

    SELECT c.*
    INTO v_claim
    FROM public.prepare_website_apparel_payment(
      p_website_checkout_id,
      p_order_reference,
      p_order_payload,
      p_order_items,
      p_amount_cents
    ) c;

    IF v_claim.claimed IS DISTINCT FROM true THEN
      RETURN QUERY SELECT
        false,
        NULL::uuid,
        v_claim.claim_status::text;
      RETURN;
    END IF;

  ELSE
    RAISE EXCEPTION 'Invalid checkout channel';
  END IF;

  v_reserved := public.reserve_apparel_rewards(
    v_claim.attempt_id,
    v_user_id,
    p_points
  );

  IF v_reserved IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Rewards reservation failed';
  END IF;

  RETURN QUERY SELECT
    true,
    v_claim.attempt_id::uuid,
    'rewards_reserved'::text;
END;
$function$;
revoke all on function public.prepare_native_apparel_payment(text,jsonb,text,jsonb,jsonb,integer),public.prepare_website_apparel_payment(uuid,text,jsonb,jsonb,integer),public.reserve_apparel_rewards(uuid,uuid,integer),public.prepare_rewards_apparel_payment(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer) from public,anon,authenticated;
grant execute on function public.prepare_native_apparel_payment(text,jsonb,text,jsonb,jsonb,integer),public.prepare_website_apparel_payment(uuid,text,jsonb,jsonb,integer),public.reserve_apparel_rewards(uuid,uuid,integer),public.prepare_rewards_apparel_payment(text,uuid,uuid,integer,jsonb,text,jsonb,jsonb,integer) to service_role;
