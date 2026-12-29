-- For isolated development ONLY. This file expects the three review-only
-- SQL bodies in the same outer transaction (strip their BEGIN/COMMIT).
-- It checks exact schema/grants and then replaces ONLY the two private
-- verification helpers with fixture-backed equivalents inside this rollback.
-- No actual Auth user, owner role, payment, storage object, or notification is modified.
do $$
declare v_test uuid;
begin
  if has_schema_privilege('service_role','gallaspy_deletion_internal','USAGE')
    or has_schema_privilege('authenticated','gallaspy_deletion_internal','USAGE')
    or has_schema_privilege('anon','gallaspy_deletion_internal','USAGE')
    or has_table_privilege('service_role','gallaspy_deletion_internal.completion_evidence','INSERT')
    or has_function_privilege('service_role','gallaspy_deletion_internal.close_reviewed_case(uuid,uuid,uuid,uuid,uuid,uuid,date)','EXECUTE')
    then raise exception 'Private completion privileges leaked'; end if;
  if not exists (select 1 from pg_class c join pg_namespace n on c.relnamespace=n.oid
    where n.nspname='gallaspy_deletion_internal' and c.relname='completion_evidence' and c.relrowsecurity)
    then raise exception 'Evidence RLS missing'; end if;
  if not exists(select 1 from pg_class c where c.oid='public.gallaspy_account_deletion_operator_grants'::regclass and c.relrowsecurity)
    or not has_table_privilege('service_role','public.gallaspy_account_deletion_operator_grants','SELECT')
    or has_table_privilege('service_role','public.gallaspy_account_deletion_operator_grants','INSERT,UPDATE,DELETE')
    or has_table_privilege('anon','public.gallaspy_account_deletion_operator_grants','SELECT')
    or has_table_privilege('authenticated','public.gallaspy_account_deletion_operator_grants','SELECT')
    then raise exception 'Scoped grant permissions incorrect'; end if;
  select id into v_test from auth.users where id=nullif(current_setting('gallaspy.qa_confirmed_test_user',true),'')::uuid and email_confirmed_at is not null;
  if v_test is null then raise exception 'Expected approved development test identity absent'; end if;
  if gallaspy_deletion_internal.account_absent(v_test) is distinct from false then
    raise exception 'Existing Auth account incorrectly treated as absent'; end if;
  if gallaspy_deletion_internal.eligible_operator(v_test) is distinct from false then
    raise exception 'Unapproved user became operator'; end if;
end $$;

-- Real queue grants: service_role can create a normal request and claim it,
-- but cannot insert a completed request, mutate deadline, or mark it complete.
set local role service_role;
insert into public.gallaspy_account_deletion_requests(user_id,id,due_at)
values ('11111111-1111-4111-8111-111111111111','11111111-1111-4111-8111-111111111112',now()+interval '7 days');
do $$ begin
  begin
    perform public.gallaspy_claim_deletion_v1('11111111-1111-4111-8111-111111111112','22222222-2222-4222-8222-222222222222');
    raise exception 'Unapproved lease permitted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.gallaspy_account_deletion_operator_grants(user_id) values('22222222-2222-4222-8222-222222222222');
    raise exception 'Service role assigned operator';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into public.gallaspy_account_deletion_operator_grants(user_id) values('22222222-2222-4222-8222-222222222222');
set local role service_role;
do $$ declare x uuid;
begin
  x:=public.gallaspy_claim_deletion_v1('11111111-1111-4111-8111-111111111112','22222222-2222-4222-8222-222222222222');
  if x is null then raise exception 'Normal service queue claim failed'; end if;
  begin
    update public.gallaspy_account_deletion_requests set status='completed',completed_at=now(),operator_id=null,lease_id=null,lease_until=null
    where id='11111111-1111-4111-8111-111111111112';
    raise exception 'Service role closed without evidence';
  exception when insufficient_privilege then null; end;
  begin
    update public.gallaspy_account_deletion_requests set due_at=due_at+interval '1 day'
    where id='11111111-1111-4111-8111-111111111112';
    raise exception 'Service role changed deadline';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.gallaspy_account_deletion_requests(user_id,status,due_at,completed_at)
      values ('11111111-1111-4111-8111-111111111113','completed',now()+interval '7 days',now());
    raise exception 'Service role inserted fake completion';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Synthetic fixture models only. Replace the two private read helpers
-- using the exact implementation with table references redirected.
-- The harness injects these statements before the fixture checks below.
create schema gallaspy_closure_qa_mock;
revoke all on schema gallaspy_closure_qa_mock from public,anon,authenticated,service_role;
create table gallaspy_closure_qa_mock.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean,deleted_at timestamptz,banned_until timestamptz);
create table gallaspy_closure_qa_mock.sessions(user_id uuid);
create table gallaspy_closure_qa_mock.objects(owner uuid,owner_id text);
create table gallaspy_closure_qa_mock.admin_users(user_id uuid,role text);
create or replace function gallaspy_deletion_internal.eligible_operator(p_user uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (
    select 1 from public.gallaspy_account_deletion_operator_grants ap
    join gallaspy_closure_qa_mock.users u on u.id=ap.user_id
    where ap.user_id=p_user and ap.active
      and u.email_confirmed_at is not null and u.is_anonymous is false
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  );
$$;
create or replace function gallaspy_deletion_internal.account_absent(p_user uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select p_user is not null
    and not exists (select 1 from gallaspy_closure_qa_mock.users where id=p_user)
    and not exists (select 1 from gallaspy_closure_qa_mock.sessions where user_id=p_user)
    and not exists (select 1 from gallaspy_closure_qa_mock.objects where owner=p_user or owner_id=p_user::text)
    and not exists (select 1 from gallaspy_closure_qa_mock.admin_users where user_id=p_user)
    and not exists (select 1 from public.gallaspy_account_deletion_operator_grants where user_id=p_user and active)
    and not exists (select 1 from public.gallaspy_account_deletion_challenges where user_id=p_user);
$$;

do $$
declare
  p uuid:='22222222-2222-4222-8222-222222222222';
  q uuid:='33333333-3333-4333-8333-333333333333';
  rid uuid:='11111111-1111-4111-8111-111111111112';
  uid uuid:='11111111-1111-4111-8111-111111111111';
  x uuid;
  bad uuid:='44444444-4444-4444-8444-444444444444';
  ev uuid:='55555555-5555-4555-8555-555555555555';
  note uuid:='66666666-6666-4666-8666-666666666666';
  rev date:=(now() at time zone 'America/New_York')::date+30;
begin
  select lease_id into x from public.gallaspy_account_deletion_requests where id=rid;
  insert into public.gallaspy_account_deletion_operator_grants(user_id) values(p),(q) on conflict(user_id) do nothing;
  insert into gallaspy_closure_qa_mock.users(id,email_confirmed_at,is_anonymous) values(p,now(),false),(q,now(),false),(uid,now(),false);

  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) then raise exception 'Live fixture Auth row allowed'; end if;
  delete from gallaspy_closure_qa_mock.users where id=uid;
  insert into gallaspy_closure_qa_mock.sessions(user_id) values(uid);
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) then raise exception 'Remaining fixture session allowed'; end if;
  delete from gallaspy_closure_qa_mock.sessions where user_id=uid;
  insert into gallaspy_closure_qa_mock.objects(owner_id) values(uid::text);
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) then raise exception 'Remaining fixture storage allowed'; end if;
  delete from gallaspy_closure_qa_mock.objects;
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,p,x,ev,note,rev)
    or gallaspy_deletion_internal.close_reviewed_case(rid,p,q,bad,ev,note,rev)
    or gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,ev,rev)
    or gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev-30)
    then raise exception 'Wrong reviewer, lease, evidence or date accepted'; end if;
  update public.gallaspy_account_deletion_operator_grants set active=false where user_id=q;
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) then raise exception 'Revoked reviewer accepted'; end if;
  update public.gallaspy_account_deletion_operator_grants set active=true where user_id=q;
  update public.gallaspy_account_deletion_operator_grants set active=false where user_id=p;
  begin
    perform public.gallaspy_renew_deletion_v1(rid,p,x);
    raise exception 'Revoked processor renewed lease';
  exception when insufficient_privilege then null; end;
  update public.gallaspy_account_deletion_operator_grants set active=true where user_id=p;
  update public.gallaspy_account_deletion_requests set lease_until=now()-interval '1 minute' where id=rid;
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) then raise exception 'Expired lease accepted'; end if;
  update public.gallaspy_account_deletion_requests set lease_until=now()+interval '10 minutes' where id=rid;
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) is distinct from true then raise exception 'Reviewed synthetic closure failed'; end if;
  if not exists(select 1 from public.gallaspy_account_deletion_requests where id=rid and status='completed' and completed_at is not null and lease_id is null)
    or not exists(select 1 from gallaspy_deletion_internal.completion_evidence where request_id=rid)
    then raise exception 'Closure receipt missing'; end if;
  if gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,ev,note,rev) is distinct from true
    or gallaspy_deletion_internal.close_reviewed_case(rid,p,q,x,bad,note,rev)
    then raise exception 'Replay not bound to original evidence'; end if;
  begin
    update public.gallaspy_account_deletion_requests set status='processing',completed_at=null where id=rid;
    raise exception 'Completed receipt reopened';
  exception when insufficient_privilege then null; end;
end $$;
select 'PASS: scoped non-owner permissions, denied self-grant and revoked lease; private closure grants; real existing Auth blocks; real service role lease and false completion guards; synthetic evidence, session, storage, independent review, deadline and replay checks' as result;
