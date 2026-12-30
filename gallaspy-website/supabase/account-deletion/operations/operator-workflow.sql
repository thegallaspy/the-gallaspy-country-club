-- REVIEW ONLY. Install after reviewed foundation in an isolated database.
-- Server-only queue coordination; no user data deletion, billing, or completion function.
begin;
alter table public.gallaspy_account_deletion_requests
  add column operator_id uuid,
  add column lease_id uuid,
  add column lease_until timestamptz,
  add constraint deletion_lease_consistent check (
    (operator_id is null and lease_id is null and lease_until is null) or
    (operator_id is not null and lease_id is not null and lease_until is not null and status = 'processing')
  );

create table public.gallaspy_deletion_operator_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.gallaspy_account_deletion_requests(id) on delete restrict,
  operator_id uuid not null,
  event text not null check (event in ('claim','renew','release')),
  reason text check (reason in ('handoff','billing','identity','storage','retention','other')),
  occurred_at timestamptz not null default clock_timestamp(),
  check ((event = 'release') = (reason is not null))
);
alter table public.gallaspy_deletion_operator_events enable row level security;
revoke all on public.gallaspy_deletion_operator_events from public,anon,authenticated,service_role;
grant select,insert on public.gallaspy_deletion_operator_events to service_role;
create index gallaspy_deletion_operator_events_request_idx
  on public.gallaspy_deletion_operator_events(request_id,occurred_at);

-- The caller must supply the immutable identity of a server-verified authorized operator.
-- Never expose these RPCs in the mobile app or an unverified staff endpoint.
create function public.gallaspy_claim_deletion_v1(p_request uuid,p_operator uuid)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_lease uuid;
begin
  if p_operator is null then return null; end if;
  update public.gallaspy_account_deletion_requests
     set status='processing',operator_id=p_operator,lease_id=gen_random_uuid(),
         lease_until=clock_timestamp()+interval '15 minutes'
   where id=p_request and status in ('requested','processing')
     and (lease_id is null or lease_until<=clock_timestamp())
  returning lease_id into v_lease;
  if not found then return null; end if;
  insert into public.gallaspy_deletion_operator_events(request_id,operator_id,event)
  values(p_request,p_operator,'claim');
  return v_lease;
end; $$;

create function public.gallaspy_renew_deletion_v1(p_request uuid,p_operator uuid,p_lease uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  update public.gallaspy_account_deletion_requests
     set lease_until=clock_timestamp()+interval '15 minutes'
   where id=p_request and status='processing' and operator_id=p_operator
     and lease_id=p_lease and lease_until>clock_timestamp();
  if not found then return false; end if;
  insert into public.gallaspy_deletion_operator_events(request_id,operator_id,event)
  values(p_request,p_operator,'renew');
  return true;
end; $$;

create function public.gallaspy_release_deletion_v1(p_request uuid,p_operator uuid,p_lease uuid,p_reason text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if p_reason is null or p_reason not in ('handoff','billing','identity','storage','retention','other') then
    return false;
  end if;
  update public.gallaspy_account_deletion_requests
     set operator_id=null,lease_id=null,lease_until=null
   where id=p_request and status='processing' and operator_id=p_operator
     and lease_id=p_lease and lease_until>clock_timestamp();
  if not found then return false; end if;
  insert into public.gallaspy_deletion_operator_events(request_id,operator_id,event,reason)
  values(p_request,p_operator,'release',p_reason);
  return true;
end; $$;

-- Aggregate SLA monitoring only. Reporting is not a notification or scheduled job.
create function public.gallaspy_deletion_queue_summary_v1()
returns table(pending bigint,unclaimed bigint,due_within_24h bigint,overdue bigint,next_due timestamptz)
language sql stable security invoker set search_path='' as $$
  select count(*),count(*) filter(where lease_id is null or lease_until<=now()),
    count(*) filter(where due_at>now() and due_at<=now()+interval '24 hours'),
    count(*) filter(where due_at<=now()),min(due_at)
  from public.gallaspy_account_deletion_requests
  where status in ('requested','processing');
$$;

revoke all on function public.gallaspy_claim_deletion_v1(uuid,uuid),
  public.gallaspy_renew_deletion_v1(uuid,uuid,uuid),
  public.gallaspy_release_deletion_v1(uuid,uuid,uuid,text),
  public.gallaspy_deletion_queue_summary_v1()
  from public,anon,authenticated,service_role;
grant execute on function public.gallaspy_claim_deletion_v1(uuid,uuid),
  public.gallaspy_renew_deletion_v1(uuid,uuid,uuid),
  public.gallaspy_release_deletion_v1(uuid,uuid,uuid,text),
  public.gallaspy_deletion_queue_summary_v1()
  to service_role;
commit;
