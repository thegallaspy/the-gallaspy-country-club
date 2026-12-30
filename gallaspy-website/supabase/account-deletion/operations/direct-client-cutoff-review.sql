-- REVIEW ONLY: not a migration. Requires the account deletion foundation and
-- automatic-access-cutoff.sql. Do not execute in production until integration,
-- native session cleanup and fulfillment verification are complete.
-- Re-check the live catalog for newly exposed tables and functions first.
begin;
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

commit;
