-- Append inside a single rollback-only transaction AFTER the foundation and cutoff.
-- Fake IDs, fake requests, and an isolated synthetic RLS fixture only.
-- No modifications of auth.users, auth.sessions, membership or billing records.
do $$
begin
  if has_function_privilege('authenticated','public.gallaspy_account_active_v1(uuid)','execute')
     or has_function_privilege('anon','public.gallaspy_account_active_v1(uuid)','execute')
     or not has_function_privilege('service_role','public.gallaspy_account_active_v1(uuid)','execute')
     or has_function_privilege('authenticated','gallaspy_account_access.current_session_active_v1()','execute')
     or has_function_privilege('anon','gallaspy_account_access.current_account_active_v1()','execute')
     or has_schema_privilege('anon','gallaspy_account_access','usage') then
    raise exception 'unsafe access grants';
  end if;
  if (select public.gallaspy_account_active_v1(null)) is distinct from false then
    raise exception 'missing identity incorrectly allowed';
  end if;
end $$;

-- 1=ordinary, 2=before deadline, 3=at deadline, 4=overdue, 5=completed early.
insert into public.gallaspy_account_deletion_requests(user_id, status, requested_at, due_at, completed_at)
values
 ('00000000-0000-4000-8000-000000000002','requested',statement_timestamp()-interval '6 days',statement_timestamp()+interval '1 day',null),
 ('00000000-0000-4000-8000-000000000003','requested',statement_timestamp()-interval '7 days',statement_timestamp(),null),
 ('00000000-0000-4000-8000-000000000004','processing',statement_timestamp()-interval '8 days',statement_timestamp()-interval '1 day',null),
 ('00000000-0000-4000-8000-000000000005','completed',statement_timestamp()-interval '6 days',statement_timestamp()+interval '1 day',statement_timestamp());

set local role service_role;
do $$
begin
  if public.gallaspy_account_active_v1('00000000-0000-4000-8000-000000000001') is distinct from true then raise exception 'ordinary rejected'; end if;
  if public.gallaspy_account_active_v1('00000000-0000-4000-8000-000000000002') is distinct from true then raise exception 'grace rejected'; end if;
  if public.gallaspy_account_active_v1('00000000-0000-4000-8000-000000000003') is distinct from false then raise exception 'boundary allowed'; end if;
  if public.gallaspy_account_active_v1('00000000-0000-4000-8000-000000000004') is distinct from false then raise exception 'overdue allowed'; end if;
  if public.gallaspy_account_active_v1('00000000-0000-4000-8000-000000000005') is distinct from false then raise exception 'completed allowed'; end if;
end $$;
reset role;

-- Verify the real session helper fails closed for a fake/stale JWT before
-- substituting synthetic sessions in the test only.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-9000-000000000001","role":"authenticated"}',true);
do $$ begin
  if gallaspy_account_access.current_account_active_v1() is distinct from false then
    raise exception 'nonexistent session allowed';
  end if;
end $$;
reset role;

-- Replace ONLY the session helper with a synthetic answer for the RLS test.
create or replace function gallaspy_account_access.current_session_active_v1()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'session_id'='00000000-0000-4000-9000-000000000001',false);
$$;

create table public.gallaspy_cutoff_smoke_fixture(id integer primary key);
insert into public.gallaspy_cutoff_smoke_fixture values(1);
alter table public.gallaspy_cutoff_smoke_fixture enable row level security;
revoke all on public.gallaspy_cutoff_smoke_fixture from public, anon, authenticated, service_role;
grant select,insert,update,delete on public.gallaspy_cutoff_smoke_fixture to authenticated;
create policy smoke_permissive on public.gallaspy_cutoff_smoke_fixture for all to authenticated using(true) with check(true);
create policy smoke_deadline on public.gallaspy_cutoff_smoke_fixture as restrictive for all to authenticated
using ((select gallaspy_account_access.current_account_active_v1()))
with check ((select gallaspy_account_access.current_account_active_v1()));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","session_id":"00000000-0000-4000-9000-000000000001","role":"authenticated"}',true);
do $$ begin
  if (select count(*) from public.gallaspy_cutoff_smoke_fixture) <> 1 then raise exception 'grace RLS rejected'; end if;
  insert into public.gallaspy_cutoff_smoke_fixture values(2);
end $$;
reset role;

-- Expire the same case without changing the JWT; prove old tokens cannot restore
-- access even while an existing permissive policy would allow it.
update public.gallaspy_account_deletion_requests set due_at=statement_timestamp()
where user_id='00000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ declare n bigint; begin
  if (select count(*) from public.gallaspy_cutoff_smoke_fixture) <> 0 then raise exception 'stale JWT read allowed'; end if;
  update public.gallaspy_cutoff_smoke_fixture set id=3 where id=1;
  get diagnostics n=row_count; if n<>0 then raise exception 'stale JWT update allowed'; end if;
  delete from public.gallaspy_cutoff_smoke_fixture where id=1;
  get diagnostics n=row_count; if n<>0 then raise exception 'stale JWT delete allowed'; end if;
  begin
    insert into public.gallaspy_cutoff_smoke_fixture values(3);
    raise exception 'stale JWT insert allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","session_id":"00000000-0000-4000-9000-000000000001","role":"authenticated"}',true);
do $$ begin
  if (select count(*) from public.gallaspy_cutoff_smoke_fixture) <> 2 then raise exception 'different account affected'; end if;
end $$;
reset role;
select 'PASS: shared seven-day cutoff, grants, stale-token restrictive RLS, identity isolation' as result;
