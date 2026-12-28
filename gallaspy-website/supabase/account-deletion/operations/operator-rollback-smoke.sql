-- Rollback-only smoke: concatenate foundation + operator-workflow, remove their
-- transaction boundaries, prepend BEGIN and append ROLLBACK. Synthetic UUIDs only.
do $$
declare r text; f text;
begin
  foreach r in array array['anon','authenticated'] loop
    if has_table_privilege(r,'public.gallaspy_deletion_operator_events','SELECT,INSERT,UPDATE,DELETE') then
      raise exception 'client table grant';
    end if;
    foreach f in array array['public.gallaspy_claim_deletion_v1(uuid,uuid)',
      'public.gallaspy_renew_deletion_v1(uuid,uuid,uuid)',
      'public.gallaspy_release_deletion_v1(uuid,uuid,uuid,text)',
      'public.gallaspy_deletion_queue_summary_v1()'] loop
      if has_function_privilege(r,f,'EXECUTE') then raise exception 'client RPC grant'; end if;
    end loop;
  end loop;
  if not (select relrowsecurity from pg_class where oid='public.gallaspy_deletion_operator_events'::regclass)
    then raise exception 'events RLS missing'; end if;
  if has_table_privilege('service_role','public.gallaspy_deletion_operator_events','UPDATE,DELETE') then
    raise exception 'audit modification grant';
  end if;
end $$;
set local role service_role;
do $$
declare u uuid:=gen_random_uuid(); rid uuid; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  c uuid; c2 uuid; h record; count_events integer; original_due timestamptz:=now()+interval '7 days';
begin
  insert into public.gallaspy_account_deletion_requests(user_id,due_at) values(u,original_due) returning id into rid;
  c:=public.gallaspy_claim_deletion_v1(rid,a);
  if c is null then raise exception 'claim failed'; end if;
  if public.gallaspy_claim_deletion_v1(rid,b) is not null then raise exception 'double claim'; end if;
  if public.gallaspy_renew_deletion_v1(rid,b,c) or public.gallaspy_renew_deletion_v1(rid,a,gen_random_uuid()) then
    raise exception 'wrong operator or lease'; end if;
  if not public.gallaspy_renew_deletion_v1(rid,a,c) then raise exception 'renew failed'; end if;
  if public.gallaspy_release_deletion_v1(rid,b,c,'handoff') or public.gallaspy_release_deletion_v1(rid,a,c,'fake') then
    raise exception 'wrong actor or reason'; end if;
  if not public.gallaspy_release_deletion_v1(rid,a,c,'billing') then raise exception 'release failed'; end if;
  if not exists(select 1 from public.gallaspy_account_deletion_requests where id=rid and status='processing'
    and completed_at is null and due_at=original_due and lease_id is null) then raise exception 'release changed deadline or completion'; end if;
  c2:=public.gallaspy_claim_deletion_v1(rid,b);
  if c2 is null or c2=c then raise exception 'reclaim failed'; end if;
  if public.gallaspy_renew_deletion_v1(rid,a,c) then raise exception 'stale holder'; end if;
  update public.gallaspy_account_deletion_requests set lease_until=clock_timestamp()-interval '1 second' where id=rid;
  if public.gallaspy_release_deletion_v1(rid,b,c2,'handoff') then raise exception 'expired lease'; end if;
  c:=public.gallaspy_claim_deletion_v1(rid,a);
  if c is null or c=c2 then raise exception 'expired claim recovery failed'; end if;
  insert into public.gallaspy_account_deletion_requests(user_id,requested_at,due_at)
    values(gen_random_uuid(),now()-interval '8 days',now()-interval '1 day'),
          (gen_random_uuid(),now()-interval '6 days',now()+interval '12 hours');
  select * into h from public.gallaspy_deletion_queue_summary_v1();
  if h.pending<>3 or h.overdue<>1 or h.due_within_24h<>1 or h.unclaimed<>2 then raise exception 'incorrect SLA summary'; end if;
  select count(*) into count_events from public.gallaspy_deletion_operator_events where request_id=rid;
  if count_events<>5 then raise exception 'unexpected audit events: %',count_events; end if;
  if exists(select 1 from public.gallaspy_account_deletion_requests where status='completed') then raise exception 'false completion'; end if;
end $$;
reset role;
select 'PASS: server-only queue, lease ownership, expiry, reassign, audit, SLA, no false completion' as result;
