-- Run ONLY against the isolated membership development project; requires its baseline schema.
-- Synthetic fixtures, baseline function copies and temporary guards are rolled back.
begin;
do $ begin
  if to_regclass('public.gallaspy_community_posts') is not null or to_regclass('public.gallaspy_account_deletion_requests') is not null then
    raise exception 'Not the empty reviewed development baseline; stop';
  end if;
end $;
-- REVIEW-ONLY foundation. Create a real migration with Supabase CLI and validate locally first.
-- No account data, billing or auth identities are destroyed by this SQL.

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

-- REVIEW ONLY. Requires account-deletion foundation; not a production migration.
-- This predicate does not delete data, change renewal terms, assign privileges,
-- or alter any existing application policy. Integrate every protected path first.

create schema gallaspy_account_access;
revoke all on schema gallaspy_account_access from public, anon, authenticated, service_role;
grant usage on schema gallaspy_account_access to authenticated;

-- Shared, server-only cutoff. The caller must authenticate the same user first.
-- A completed deletion is denied even if completed early. The cutoff is inclusive.
create function public.gallaspy_account_active_v1(p_verified_user uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select p_verified_user is not null and not exists (
    select 1 from public.gallaspy_account_deletion_requests r
    where r.user_id = p_verified_user
      and (r.status = 'completed' or r.due_at <= statement_timestamp())
  );
$$;
revoke all on function public.gallaspy_account_active_v1(uuid) from public, anon, authenticated, service_role;
grant execute on function public.gallaspy_account_active_v1(uuid) to service_role;

-- A private helper reads only the current identity/session; no caller-supplied UUID.
-- Its invocation does not expose any Auth or deletion ledger rows.
create function gallaspy_account_access.current_session_active_v1()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s join auth.users u on u.id = s.user_id
    where s.user_id = (select auth.uid())
      and s.id::text = (select auth.jwt()->>'session_id')
      and (s.not_after is null or s.not_after > statement_timestamp())
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= statement_timestamp())
      and u.is_anonymous is false
  );
$$;
revoke all on function gallaspy_account_access.current_session_active_v1() from public, anon, authenticated, service_role;

-- Use only in an ADDITIONAL restrictive policy alongside existing owner and
-- membership rules. Never treat this predicate as an independent access grant.
-- The private schema must stay outside the Data API's exposed schemas.
create function gallaspy_account_access.current_account_active_v1()
returns boolean language sql stable security definer set search_path = '' as $$
  select (select gallaspy_account_access.current_session_active_v1())
    and (select public.gallaspy_account_active_v1((select auth.uid())));
$$;
revoke all on function gallaspy_account_access.current_account_active_v1() from public, anon, authenticated, service_role;
grant execute on function gallaspy_account_access.current_account_active_v1() to authenticated;

set local check_function_bodies=false;
create table public.gallaspy_community_blocks (id uuid primary key); alter table public.gallaspy_community_blocks enable row level security;
create table public.gallaspy_community_comments (id uuid primary key); alter table public.gallaspy_community_comments enable row level security;
create table public.gallaspy_community_likes (id uuid primary key); alter table public.gallaspy_community_likes enable row level security;
create table public.gallaspy_community_photos (id uuid primary key); alter table public.gallaspy_community_photos enable row level security;
create table public.gallaspy_community_posts (id uuid primary key,user_id uuid,body text,published_at timestamptz,deleted_at timestamptz,updated_at timestamptz); alter table public.gallaspy_community_posts enable row level security;
create table public.gallaspy_community_reports (id uuid primary key); alter table public.gallaspy_community_reports enable row level security;
create table public.gallaspy_membership_applications (id uuid primary key); alter table public.gallaspy_membership_applications enable row level security;
create table public.gallaspy_notification_preferences (id uuid primary key); alter table public.gallaspy_notification_preferences enable row level security;
create table public.gallaspy_points_ledger (id uuid primary key); alter table public.gallaspy_points_ledger enable row level security;
create table public.gallaspy_round_notifications (id uuid primary key); alter table public.gallaspy_round_notifications enable row level security;
create table public.user_bags (id uuid primary key); alter table public.user_bags enable row level security;
CREATE OR REPLACE FUNCTION public.gallaspy_claim_falcon_passcode()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    member_id uuid := auth.uid();
    new_code text;
    issued_code text;
BEGIN
    IF member_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.gallaspy_memberships
        WHERE user_id = member_id
        AND membership_type = 'falcon_society'
        AND membership_status = 'approved'
        AND founder_number IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Falcon Society approval required';
    END IF;

    new_code := replace(gen_random_uuid()::text, '-', '');

    INSERT INTO public.gallaspy_members_locker_codes (
        user_id,
        code_digest
    )
    VALUES (
        member_id,
        encode(
            sha256(convert_to(new_code, 'UTF8')),
            'hex'
        )
    )
    ON CONFLICT (user_id) DO NOTHING
    RETURNING new_code INTO issued_code;

    RETURN issued_code;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_create_community_draft()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid;
  new_post_id uuid;
BEGIN
  actor_id := auth.uid();

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = actor_id
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  -- Prevent excessive unfinished drafts.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 1)
  );

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at IS NULL
      AND deleted_at IS NULL
  ) >= 5 THEN
    RAISE EXCEPTION 'Maximum unfinished drafts reached';
  END IF;

  INSERT INTO public.gallaspy_community_posts (
    user_id,
    body,
    published_at
  )
  VALUES (
    actor_id,
    '',
    NULL
  )
  RETURNING id INTO new_post_id;

  RETURN new_post_id;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_delete_community_comment(target_comment_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.gallaspy_community_comments
  SET deleted_at = now()
  WHERE id = target_comment_id
    AND user_id = (SELECT auth.uid())
    AND deleted_at IS NULL;
  RETURN FOUND;
  END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_delete_community_post(target_post_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.gallaspy_community_posts
  SET deleted_at = now(),
      updated_at = now()
  WHERE id = target_post_id
    AND user_id = (SELECT auth.uid())
    AND deleted_at IS NULL;
  RETURN FOUND;
  END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_my_official_locker_code()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE member_user uuid:=auth.uid(); result text;
BEGIN
 IF member_user IS NULL OR NOT public.gallaspy_official_locker_eligible(member_user) THEN RETURN NULL; END IF;
 PERFORM public.gallaspy_issue_official_locker(member_user);
 SELECT 'GGL-'||upper(replace(locker_code::text,'-','')) INTO result FROM public.gallaspy_official_locker_codes WHERE user_id=member_user;
 RETURN result;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_publish_community_draft(target_post_id uuid, post_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid := auth.uid();
  photo_count integer;
BEGIN
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = actor_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  IF post_body IS NULL OR length(btrim(post_body)) > 3000 THEN
    RAISE EXCEPTION 'Invalid post content';
  END IF;

  -- Serialize publishing attempts across text and photo posts.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 0)
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.gallaspy_community_posts
    WHERE id = target_post_id
      AND user_id = actor_id
      AND published_at IS NULL
      AND deleted_at IS NULL
    FOR UPDATE
  ) THEN
    RAISE EXCEPTION 'Draft not found';
  END IF;

  SELECT count(*) INTO photo_count
  FROM public.gallaspy_community_photos
  WHERE post_id = target_post_id;

  IF photo_count < 1 OR photo_count > 4 THEN
    RAISE EXCEPTION 'A photo post requires 1 to 4 photos';
  END IF;

  -- Recheck every registered photo before publishing.
  IF EXISTS (
    SELECT 1
    FROM public.gallaspy_community_photos photo
    WHERE photo.post_id = target_post_id
      AND NOT public.gallaspy_verify_community_photo(
        target_post_id,
        photo.storage_path
      )
  ) THEN
    RAISE EXCEPTION 'One or more photos could not be verified';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before posting again';
  END IF;

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '24 hours'
  ) >= 20 THEN
    RAISE EXCEPTION 'Daily posting limit reached';
  END IF;

  UPDATE public.gallaspy_community_posts
  SET body = btrim(post_body),
      published_at = now()
  WHERE id = target_post_id
    AND user_id = actor_id
    AND published_at IS NULL
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unable to publish draft';
  END IF;

  RETURN target_post_id;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_publish_community_post(post_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid;
  new_post_id uuid;
BEGIN
  actor_id := auth.uid();

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = actor_id
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  IF post_body IS NULL
     OR length(btrim(post_body)) = 0
     OR length(post_body) > 3000 THEN
    RAISE EXCEPTION 'Invalid post content';
  END IF;

  -- Serialize publishing attempts for this account.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 0)
  );

  IF EXISTS (
    SELECT 1
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before posting again';
  END IF;

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '24 hours'
  ) >= 20 THEN
    RAISE EXCEPTION 'Daily posting limit reached';
  END IF;

  INSERT INTO public.gallaspy_community_posts (
    user_id,
    body,
    published_at
  )
  VALUES (
    actor_id,
    btrim(post_body),
    now()
  )
  RETURNING id INTO new_post_id;

  RETURN new_post_id;
END;
$function$;
CREATE OR REPLACE FUNCTION public.gallaspy_verify_community_photo(target_post_id uuid, target_storage_path text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.gallaspy_community_posts p
      JOIN storage.objects obj
        ON obj.bucket_id = 'gallaspy-community'
       AND obj.name = target_storage_path
      WHERE p.id = target_post_id
        AND p.user_id = auth.uid()
        AND p.published_at IS NULL
        AND p.deleted_at IS NULL
        AND split_part(target_storage_path, '/', 1) = auth.uid()::text
        AND split_part(target_storage_path, '/', 2) = p.id::text
    );
$function$;
-- REVIEW ONLY: not a migration. Requires the account deletion foundation and
-- automatic-access-cutoff.sql. Do not execute in production until integration,
-- native session cleanup and fulfillment verification are complete.
-- Re-check the live catalog for newly exposed tables and functions first.

set local lock_timeout = '5s';

do $verify$
begin
  if to_regprocedure('gallaspy_account_access.current_account_active_v1()') is null then
    raise exception 'Missing account cutoff foundation';
  end if;
  if to_regprocedure('public.gallaspy_claim_falcon_passcode()') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_claim_falcon_passcode()'))) is distinct from '72bd4550b873d3baf68fd2a60fe6ec6a' then
    raise exception 'Reviewed function changed: gallaspy_claim_falcon_passcode';
  end if;
  if to_regprocedure('public.gallaspy_create_community_draft()') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_create_community_draft()'))) is distinct from '07183599e80159523ec8f1d7cb351474' then
    raise exception 'Reviewed function changed: gallaspy_create_community_draft';
  end if;
  if to_regprocedure('public.gallaspy_delete_community_comment(uuid)') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_delete_community_comment(uuid)'))) is distinct from 'e5b37df92010531c954b309e58909c68' then
    raise exception 'Reviewed function changed: gallaspy_delete_community_comment';
  end if;
  if to_regprocedure('public.gallaspy_delete_community_post(uuid)') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_delete_community_post(uuid)'))) is distinct from '85e1b7086b3ff6fe476f7557c7f7037e' then
    raise exception 'Reviewed function changed: gallaspy_delete_community_post';
  end if;
  if to_regprocedure('public.gallaspy_my_official_locker_code()') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_my_official_locker_code()'))) is distinct from 'e8971ee5969dafd44a9bcb21b142450a' then
    raise exception 'Reviewed function changed: gallaspy_my_official_locker_code';
  end if;
  if to_regprocedure('public.gallaspy_publish_community_draft(uuid,text)') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_publish_community_draft(uuid,text)'))) is distinct from '5fa00621671d964c4563d60baf6d8725' then
    raise exception 'Reviewed function changed: gallaspy_publish_community_draft';
  end if;
  if to_regprocedure('public.gallaspy_publish_community_post(text)') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_publish_community_post(text)'))) is distinct from '00df85f4d9eebdb8fe4dcd20b63e8804' then
    raise exception 'Reviewed function changed: gallaspy_publish_community_post';
  end if;
  if to_regprocedure('public.gallaspy_verify_community_photo(uuid,text)') is null or
     md5(pg_get_functiondef(to_regprocedure('public.gallaspy_verify_community_photo(uuid,text)'))) is distinct from 'e0e2529f1b5e23725b6762a3af6b45ee' then
    raise exception 'Reviewed function changed: gallaspy_verify_community_photo';
  end if;
end $verify$;

-- ADDITIVE restrictive policy, never a grant. Leave existing ownership,
-- eligibility, guest routes, service-role reconciliation and payments intact.
do $policies$
declare table_name text;
begin
  foreach table_name in array array['gallaspy_community_blocks', 'gallaspy_community_comments', 'gallaspy_community_likes', 'gallaspy_community_photos', 'gallaspy_community_posts', 'gallaspy_community_reports', 'gallaspy_membership_applications', 'gallaspy_memberships', 'gallaspy_notification_preferences', 'gallaspy_points_ledger', 'gallaspy_round_notifications', 'gallaspy_standard_subscriptions', 'gallaspy_subscription_payments', 'user_bags'] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname='public' and c.relname=table_name and c.relrowsecurity
    ) then raise exception 'Missing RLS table: %', table_name; end if;
    execute format('create policy gallaspy_account_deadline_v1 on public.%I as restrictive for all to authenticated using ((select gallaspy_account_access.current_account_active_v1())) with check ((select gallaspy_account_access.current_account_active_v1()))', table_name);
  end loop;
end $policies$;

-- Preserve any separate public/static storage use. Community videos remain
-- service-only under their existing policy; do not relax that restriction.
create policy gallaspy_community_account_deadline_v1 on storage.objects
  as restrictive for all to authenticated
  using (bucket_id not in ('gallaspy-community','gallaspy-community-videos') or (select gallaspy_account_access.current_account_active_v1()))
  with check (bucket_id not in ('gallaspy-community','gallaspy-community-videos') or (select gallaspy_account_access.current_account_active_v1()));

-- SECURITY DEFINER RPCs cannot rely on the caller's RLS. Preserve function
-- signatures, behavior, ACLs and ownership; insert the additional gate.
CREATE OR REPLACE FUNCTION public.gallaspy_claim_falcon_passcode()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
    member_id uuid := auth.uid();
    new_code text;
    issued_code text;
BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Account access unavailable' USING ERRCODE = '42501';
  END IF;
    IF member_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.gallaspy_memberships
        WHERE user_id = member_id
        AND membership_type = 'falcon_society'
        AND membership_status = 'approved'
        AND founder_number IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'Falcon Society approval required';
    END IF;

    new_code := replace(gen_random_uuid()::text, '-', '');

    INSERT INTO public.gallaspy_members_locker_codes (
        user_id,
        code_digest
    )
    VALUES (
        member_id,
        encode(
            sha256(convert_to(new_code, 'UTF8')),
            'hex'
        )
    )
    ON CONFLICT (user_id) DO NOTHING
    RETURNING new_code INTO issued_code;

    RETURN issued_code;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_create_community_draft()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid;
  new_post_id uuid;
BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Account access unavailable' USING ERRCODE = '42501';
  END IF;
  actor_id := auth.uid();

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = actor_id
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  -- Prevent excessive unfinished drafts.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 1)
  );

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at IS NULL
      AND deleted_at IS NULL
  ) >= 5 THEN
    RAISE EXCEPTION 'Maximum unfinished drafts reached';
  END IF;

  INSERT INTO public.gallaspy_community_posts (
    user_id,
    body,
    published_at
  )
  VALUES (
    actor_id,
    '',
    NULL
  )
  RETURNING id INTO new_post_id;

  RETURN new_post_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_delete_community_comment(target_comment_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RETURN false;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.gallaspy_community_comments
  SET deleted_at = now()
  WHERE id = target_comment_id
    AND user_id = (SELECT auth.uid())
    AND deleted_at IS NULL;
  RETURN FOUND;
  END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_delete_community_post(target_post_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RETURN false;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  UPDATE public.gallaspy_community_posts
  SET deleted_at = now(),
      updated_at = now()
  WHERE id = target_post_id
    AND user_id = (SELECT auth.uid())
    AND deleted_at IS NULL;
  RETURN FOUND;
  END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_my_official_locker_code()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE member_user uuid:=auth.uid(); result text;
BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RETURN NULL;
  END IF;
 IF member_user IS NULL OR NOT public.gallaspy_official_locker_eligible(member_user) THEN RETURN NULL; END IF;
 PERFORM public.gallaspy_issue_official_locker(member_user);
 SELECT 'GGL-'||upper(replace(locker_code::text,'-','')) INTO result FROM public.gallaspy_official_locker_codes WHERE user_id=member_user;
 RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_publish_community_draft(target_post_id uuid, post_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid := auth.uid();
  photo_count integer;
BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Account access unavailable' USING ERRCODE = '42501';
  END IF;
  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE id = actor_id AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  IF post_body IS NULL OR length(btrim(post_body)) > 3000 THEN
    RAISE EXCEPTION 'Invalid post content';
  END IF;

  -- Serialize publishing attempts across text and photo posts.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 0)
  );

  IF NOT EXISTS (
    SELECT 1 FROM public.gallaspy_community_posts
    WHERE id = target_post_id
      AND user_id = actor_id
      AND published_at IS NULL
      AND deleted_at IS NULL
    FOR UPDATE
  ) THEN
    RAISE EXCEPTION 'Draft not found';
  END IF;

  SELECT count(*) INTO photo_count
  FROM public.gallaspy_community_photos
  WHERE post_id = target_post_id;

  IF photo_count < 1 OR photo_count > 4 THEN
    RAISE EXCEPTION 'A photo post requires 1 to 4 photos';
  END IF;

  -- Recheck every registered photo before publishing.
  IF EXISTS (
    SELECT 1
    FROM public.gallaspy_community_photos photo
    WHERE photo.post_id = target_post_id
      AND NOT public.gallaspy_verify_community_photo(
        target_post_id,
        photo.storage_path
      )
  ) THEN
    RAISE EXCEPTION 'One or more photos could not be verified';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before posting again';
  END IF;

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '24 hours'
  ) >= 20 THEN
    RAISE EXCEPTION 'Daily posting limit reached';
  END IF;

  UPDATE public.gallaspy_community_posts
  SET body = btrim(post_body),
      published_at = now()
  WHERE id = target_post_id
    AND user_id = actor_id
    AND published_at IS NULL
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unable to publish draft';
  END IF;

  RETURN target_post_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_publish_community_post(post_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  actor_id uuid;
  new_post_id uuid;
BEGIN
  IF gallaspy_account_access.current_account_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Account access unavailable' USING ERRCODE = '42501';
  END IF;
  actor_id := auth.uid();

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = actor_id
      AND deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Active account required';
  END IF;

  IF post_body IS NULL
     OR length(btrim(post_body)) = 0
     OR length(post_body) > 3000 THEN
    RAISE EXCEPTION 'Invalid post content';
  END IF;

  -- Serialize publishing attempts for this account.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_id::text, 0)
  );

  IF EXISTS (
    SELECT 1
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '60 seconds'
  ) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before posting again';
  END IF;

  IF (
    SELECT count(*)
    FROM public.gallaspy_community_posts
    WHERE user_id = actor_id
      AND published_at > now() - interval '24 hours'
  ) >= 20 THEN
    RAISE EXCEPTION 'Daily posting limit reached';
  END IF;

  INSERT INTO public.gallaspy_community_posts (
    user_id,
    body,
    published_at
  )
  VALUES (
    actor_id,
    btrim(post_body),
    now()
  )
  RETURNING id INTO new_post_id;

  RETURN new_post_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.gallaspy_verify_community_photo(target_post_id uuid, target_storage_path text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    auth.uid() IS NOT NULL
    AND (SELECT gallaspy_account_access.current_account_active_v1())
    AND EXISTS (
      SELECT 1
      FROM public.gallaspy_community_posts p
      JOIN storage.objects obj
        ON obj.bucket_id = 'gallaspy-community'
       AND obj.name = target_storage_path
      WHERE p.id = target_post_id
        AND p.user_id = auth.uid()
        AND p.published_at IS NULL
        AND p.deleted_at IS NULL
        AND split_part(target_storage_path, '/', 1) = auth.uid()::text
        AND split_part(target_storage_path, '/', 2) = p.id::text
    );
$function$;

-- Only fake sessions and fixture rows; rollback all DDL.
revoke all on public.gallaspy_community_posts from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gallaspy_community_posts to authenticated;
create policy fakepermissive on public.gallaspy_community_posts for all to authenticated using (true) with check (true);
insert into public.gallaspy_community_posts(id,user_id,body) values ('00000000-0000-4000-8000-000000001001','00000000-0000-4000-8000-000000001002','synthetic');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000001002","session_id":"00000000-0000-4000-9000-000000001002","role":"authenticated"}',true);
do $test$
begin
  if (select count(*) from public.gallaspy_community_posts) <> 0 then raise exception 'stale session read allowed'; end if;
  if public.gallaspy_delete_community_post('00000000-0000-4000-8000-000000001001') is distinct from false then raise exception 'stale session delete allowed'; end if;
  if public.gallaspy_delete_community_comment('00000000-0000-4000-8000-000000001001') is distinct from false then raise exception 'stale session comment delete allowed'; end if;
  if public.gallaspy_my_official_locker_code() is not null then raise exception 'stale locker allowed'; end if;
  if public.gallaspy_verify_community_photo('00000000-0000-4000-8000-000000001001','synthetic') is distinct from false then raise exception 'stale photo allowed'; end if;
  begin perform public.gallaspy_claim_falcon_passcode(); raise exception 'stale passcode allowed'; exception when insufficient_privilege then null; end;
  begin perform public.gallaspy_create_community_draft(); raise exception 'stale draft allowed'; exception when insufficient_privilege then null; end;
  begin perform public.gallaspy_publish_community_draft('00000000-0000-4000-8000-000000001001','synthetic'); raise exception 'stale draft publish allowed'; exception when insufficient_privilege then null; end;
  begin perform public.gallaspy_publish_community_post('synthetic'); raise exception 'stale post allowed'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
-- Only in this rollback test simulate a valid Auth session.
create or replace function gallaspy_account_access.current_session_active_v1() returns boolean language sql stable security definer set search_path='' as $$select true$$;
insert into public.gallaspy_account_deletion_requests(user_id,status,requested_at,due_at)
values('00000000-0000-4000-8000-000000001002','requested',now()-interval '6 days',now()+interval '1 day');
set local role authenticated;
do $$ begin if (select count(*) from public.gallaspy_community_posts) <> 1 then raise exception 'grace denied'; end if; end $$;
reset role;
update public.gallaspy_account_deletion_requests set due_at=now() where user_id='00000000-0000-4000-8000-000000001002';
set local role authenticated;
do $$ begin
  if (select count(*) from public.gallaspy_community_posts) <> 0 then raise exception 'expired access allowed'; end if;
  if public.gallaspy_delete_community_post('00000000-0000-4000-8000-000000001001') is distinct from false then raise exception 'expired RPC allowed'; end if;
end $$;
reset role;
select 'PASS: direct cutoff SQL, synthetic grace, expired session and eight RPC guards' result;
rollback;