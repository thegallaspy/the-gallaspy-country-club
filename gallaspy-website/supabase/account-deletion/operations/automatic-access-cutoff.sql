-- REVIEW ONLY. Requires account-deletion foundation; not a production migration.
-- This predicate does not delete data, change renewal terms, assign privileges,
-- or alter any existing application policy. Integrate every protected path first.
begin;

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

commit;
