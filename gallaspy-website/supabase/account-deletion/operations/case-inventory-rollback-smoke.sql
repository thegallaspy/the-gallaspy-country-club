-- Rollback-only test. All case IDs are synthetic. No real Auth users are created.
create table public.gallaspy_case_inventory_fixture (owner_id uuid not null);
create table public.gallaspy_case_inventory_denied_fixture (owner_id uuid not null);
insert into public.gallaspy_case_inventory_fixture values('77111111-1111-4111-8111-111111111111'),('77222222-2222-4222-8222-222222222222');
-- NOT VALID fixtures deliberately simulate legacy rows without creating real Auth users.
alter table public.gallaspy_case_inventory_fixture add foreign key(owner_id) references auth.users(id) on delete restrict not valid;
alter table public.gallaspy_case_inventory_denied_fixture add foreign key(owner_id) references auth.users(id) on delete cascade not valid;
alter table public.gallaspy_case_inventory_fixture enable row level security;
alter table public.gallaspy_case_inventory_denied_fixture enable row level security;
revoke all on public.gallaspy_case_inventory_fixture,public.gallaspy_case_inventory_denied_fixture from public,anon,authenticated,service_role;
grant select on public.gallaspy_case_inventory_fixture to service_role;
do $$ begin
  if has_function_privilege('anon','public.gallaspy_deletion_case_inventory_v1(uuid,uuid,uuid)','EXECUTE')
    or has_function_privilege('authenticated','public.gallaspy_deletion_case_inventory_v1(uuid,uuid,uuid)','EXECUTE')
    then raise exception 'client RPC grant'; end if;
end $$;
set local role service_role;
do $$
declare u uuid:='77111111-1111-4111-8111-111111111111'; rid uuid; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  l uuid; n bigint; d text; c text;
begin
  insert into public.gallaspy_account_deletion_requests(user_id,due_at) values(u,now()+interval '7 days') returning id into rid;
  l:=public.gallaspy_claim_deletion_v1(rid,a);
  select matched_rows,delete_action,coverage into n,d,c
    from public.gallaspy_deletion_case_inventory_v1(rid,a,l)
    where relation_name='public.gallaspy_case_inventory_fixture' and column_name='owner_id';
  if n is distinct from 1 or d is distinct from 'RESTRICT' or c is distinct from 'direct_fk_count_only'
    then raise exception 'wrong fixture count or disposition: %,%,%',n,d,c; end if;
  select matched_rows,coverage into n,c from public.gallaspy_deletion_case_inventory_v1(rid,a,l)
    where relation_name='public.gallaspy_case_inventory_denied_fixture';
  if n is not null or c is distinct from 'unreadable_requires_review' then raise exception 'unreadable data mistaken for zero';end if;
  begin
    perform public.gallaspy_deletion_case_inventory_v1(rid,b,l);raise exception 'wrong actor accepted';
    exception when insufficient_privilege then null;
  end;
  begin
    perform public.gallaspy_deletion_case_inventory_v1(rid,a,gen_random_uuid());raise exception 'wrong lease accepted';
    exception when insufficient_privilege then null;
  end;
  update public.gallaspy_account_deletion_requests set lease_until=clock_timestamp()-interval '1 second' where id=rid;
  begin
    perform public.gallaspy_deletion_case_inventory_v1(rid,a,l);raise exception 'expired lease accepted';
    exception when insufficient_privilege then null;
  end;
  if (select count(*) from public.gallaspy_case_inventory_fixture)<>2 then raise exception 'fixture data changed'; end if;
  if exists(select 1 from public.gallaspy_account_deletion_requests where status='completed') then raise exception 'false completion'; end if;
end $$;
reset role;
