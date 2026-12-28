-- TEST SNAPSHOT ONLY: Generated from foundation.sql at the reviewed draft state.
-- Never run in production. Requires empty deletion tables and an isolated development DB.
-- The exercise uses generated UUIDs, not Auth accounts, and intentionally rolls back.
-- REVIEW-ONLY foundation. Create a real migration with Supabase CLI and validate locally first.
-- No account data, billing or auth identities are destroyed by this SQL.
begin;

create table public.gallaspy_account_deletion_requests (
  user_id uuid primary key,
  id uuid not null unique default gen_random_uuid(),
  status text not null default 'requested' check (status in ('requested','processing','completed')),
  requested_at timestamptz not null default now(),
  due_at timestamptz not null,
  completed_at timestamptz,
  constraint deletion_due_valid check (due_at > requested_at),
  constraint deletion_completion_valid check ((status = 'completed') = (completed_at is not null))
);
create index gallaspy_deletion_pending_idx on public.gallaspy_account_deletion_requests (due_at)
where status in ('requested','processing');

create table public.gallaspy_account_deletion_challenges (
  user_id uuid primary key,
  id uuid not null unique default gen_random_uuid(),
  email_binding text not null check (email_binding ~ '^[0-9a-f]{64}$'),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5)
);

alter table public.gallaspy_account_deletion_requests enable row level security;
alter table public.gallaspy_account_deletion_challenges enable row level security;
revoke all on public.gallaspy_account_deletion_requests, public.gallaspy_account_deletion_challenges from public, anon, authenticated, service_role;
grant select,insert,update on public.gallaspy_account_deletion_requests to service_role;
grant select,insert,update,delete on public.gallaspy_account_deletion_challenges to service_role;

create function public.gallaspy_reserve_deletion_challenge_v1(p_user uuid,p_email_binding text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if exists(select 1 from public.gallaspy_account_deletion_requests where user_id = p_user) then return null; end if;
  insert into public.gallaspy_account_deletion_challenges as ch (user_id,email_binding,expires_at)
    values(p_user,p_email_binding,now()+interval '10 minutes')
  on conflict(user_id) do update set id=gen_random_uuid(),email_binding=excluded.email_binding,
    started_at=now(),expires_at=now()+interval '10 minutes',attempts=0
    where ch.started_at <= now()-interval '60 seconds'
  returning ch.id into v_id;
  return v_id;
end; $$;

create function public.gallaspy_take_deletion_attempt_v1(p_user uuid,p_challenge uuid,p_email_binding text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.gallaspy_account_deletion_challenges
     set attempts=attempts+1
   where user_id=p_user and id=p_challenge and email_binding=p_email_binding
     and expires_at>now() and attempts<5;
  return found;
end; $$;

create function public.gallaspy_confirm_deletion_request_v1(p_user uuid,p_challenge uuid,p_email_binding text,p_days integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_days is distinct from 7 then return false; end if;
  -- The server-only caller must have verified the OTP for this same user before calling.
  delete from public.gallaspy_account_deletion_challenges
   where user_id=p_user and id=p_challenge and email_binding=p_email_binding
     and expires_at>now() and attempts between 1 and 5;
  if not found then
    return exists(select 1 from public.gallaspy_account_deletion_requests where user_id=p_user);
  end if;
  insert into public.gallaspy_account_deletion_requests (user_id,due_at)
    values (p_user,((now() at time zone 'America/New_York') + interval '7 days') at time zone 'America/New_York') on conflict(user_id) do nothing;
  return true;
end; $$;

revoke all on function public.gallaspy_reserve_deletion_challenge_v1(uuid,text),
 public.gallaspy_take_deletion_attempt_v1(uuid,uuid,text),
 public.gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallaspy_reserve_deletion_challenge_v1(uuid,text),
 public.gallaspy_take_deletion_attempt_v1(uuid,uuid,text),
 public.gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer) to service_role;
-- Isolated rollback-only SQL exercise; no account deletion or lasting schema changes.
DO $checks$
DECLARE role_name text;
BEGIN
  FOR role_name IN SELECT unnest(array['anon','authenticated']) LOOP
    IF has_table_privilege(role_name,'public.gallaspy_account_deletion_requests','SELECT') OR
       has_table_privilege(role_name,'public.gallaspy_account_deletion_requests','INSERT') OR
       has_table_privilege(role_name,'public.gallaspy_account_deletion_requests','UPDATE') OR
       has_table_privilege(role_name,'public.gallaspy_account_deletion_challenges','SELECT') OR
       has_function_privilege(role_name,'public.gallaspy_reserve_deletion_challenge_v1(uuid,text)','EXECUTE') OR
       has_function_privilege(role_name,'public.gallaspy_take_deletion_attempt_v1(uuid,uuid,text)','EXECUTE') OR
       has_function_privilege(role_name,'public.gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer)','EXECUTE')
    THEN RAISE EXCEPTION 'Client grants unsafe for %',role_name; END IF;
  END LOOP;
  IF (SELECT count(*) FROM pg_class WHERE oid IN (
    'public.gallaspy_account_deletion_requests'::regclass,
    'public.gallaspy_account_deletion_challenges'::regclass
  ) AND relrowsecurity) <> 2 THEN RAISE EXCEPTION 'RLS missing'; END IF;
END $checks$;

SET LOCAL ROLE service_role;
DO $checks$
DECLARE
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  bind_a text := repeat('a',64);
  bind_b text := repeat('b',64);
  challenge uuid;
  stale_challenge uuid;
  receipt uuid;
  i integer;
BEGIN
  challenge := public.gallaspy_reserve_deletion_challenge_v1(a,bind_a);
  IF challenge IS NULL THEN RAISE EXCEPTION 'Reservation failed'; END IF;
  IF public.gallaspy_reserve_deletion_challenge_v1(a,bind_a) IS NOT NULL THEN
    RAISE EXCEPTION 'Resend limit failed'; END IF;
  IF public.gallaspy_take_deletion_attempt_v1(b,challenge,bind_a) OR
     public.gallaspy_take_deletion_attempt_v1(a,challenge,bind_b) THEN
    RAISE EXCEPTION 'Cross identity or email binding accepted'; END IF;
  IF public.gallaspy_confirm_deletion_request_v1(a,challenge,bind_a,7) THEN
    RAISE EXCEPTION 'Confirmation without attempt accepted'; END IF;
  FOR i IN 1..5 LOOP
    IF NOT public.gallaspy_take_deletion_attempt_v1(a,challenge,bind_a) THEN
      RAISE EXCEPTION 'Legitimate attempt declined'; END IF;
  END LOOP;
  IF public.gallaspy_take_deletion_attempt_v1(a,challenge,bind_a) THEN
    RAISE EXCEPTION 'Attempt limit failed'; END IF;
  IF public.gallaspy_confirm_deletion_request_v1(a,challenge,bind_a,8) THEN
    RAISE EXCEPTION 'Invalid processing deadline accepted'; END IF;
  IF NOT public.gallaspy_confirm_deletion_request_v1(a,challenge,bind_a,7) THEN
    RAISE EXCEPTION 'Service-role confirmation failed'; END IF;
  SELECT id INTO receipt FROM public.gallaspy_account_deletion_requests
   WHERE user_id=a AND status='requested' AND
     (due_at AT TIME ZONE 'America/New_York')-(requested_at AT TIME ZONE 'America/New_York')=interval '7 days';
  IF receipt IS NULL THEN RAISE EXCEPTION 'Seven-calendar-day receipt missing'; END IF;
  IF NOT public.gallaspy_confirm_deletion_request_v1(a,challenge,bind_a,7) OR
     (SELECT id FROM public.gallaspy_account_deletion_requests WHERE user_id=a) <> receipt THEN
    RAISE EXCEPTION 'Idempotent replay failed'; END IF;
  IF public.gallaspy_reserve_deletion_challenge_v1(a,bind_a) IS NOT NULL THEN
    RAISE EXCEPTION 'Existing request permitted a new challenge'; END IF;
  stale_challenge := public.gallaspy_reserve_deletion_challenge_v1(b,bind_b);
  UPDATE public.gallaspy_account_deletion_challenges
    SET expires_at=now()-interval '1 second', started_at=now()-interval '61 seconds'
    WHERE user_id=b;
  IF public.gallaspy_take_deletion_attempt_v1(b,stale_challenge,bind_b) OR
     public.gallaspy_confirm_deletion_request_v1(b,stale_challenge,bind_b,7) THEN
    RAISE EXCEPTION 'Expired challenge accepted'; END IF;
  IF public.gallaspy_reserve_deletion_challenge_v1(b,bind_b) IS NULL THEN
    RAISE EXCEPTION 'Resend after cooldown failed'; END IF;
END $checks$;
RESET ROLE;
ROLLBACK;
SELECT 'PASS: rollback-only schema and challenge exercise' AS result,
 to_regclass('public.gallaspy_account_deletion_requests') IS NULL AS no_request_table_left,
 to_regclass('public.gallaspy_account_deletion_challenges') IS NULL AS no_challenge_table_left;
