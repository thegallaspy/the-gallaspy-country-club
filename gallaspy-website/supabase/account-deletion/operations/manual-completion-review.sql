-- REVIEW ONLY. Foundation + operator workflow required. Not an automatic migration.
-- DB-owner-only evidence/closure safeguard. Does not erase data, cancel billing,
-- issue refunds, send mail, assign real operators, or provide a public endpoint.
begin;
create schema gallaspy_deletion_internal;
revoke all on schema gallaspy_deletion_internal from public,anon,authenticated,service_role;
create table public.gallaspy_account_deletion_operator_grants (
  user_id uuid primary key,
  approved_at timestamptz not null default clock_timestamp(),
  active boolean not null default true
);
create table gallaspy_deletion_internal.completion_evidence (
  request_id uuid primary key references public.gallaspy_account_deletion_requests(id) on delete restrict,
  processor_id uuid not null,
  reviewer_id uuid not null,
  case_evidence_ref uuid unique not null,
  completion_notice_ref uuid unique not null,
  recorded_at timestamptz not null default clock_timestamp(),
  retention_review_on date not null,
  check (processor_id <> reviewer_id),
  check (case_evidence_ref <> completion_notice_ref),
  check (retention_review_on > (recorded_at at time zone 'America/New_York')::date)
);
alter table public.gallaspy_account_deletion_operator_grants enable row level security;
revoke all on public.gallaspy_account_deletion_operator_grants from public,anon,authenticated,service_role;
grant select on public.gallaspy_account_deletion_operator_grants to service_role;
-- No initial grants. Only a database owner may provision or revoke approved UUIDs.
alter table gallaspy_deletion_internal.completion_evidence enable row level security;
revoke all on all tables in schema gallaspy_deletion_internal from public,anon,authenticated,service_role;

-- Only called by the database owner (not through PostgREST). A separate
-- case file must hold authenticated independent approval and verified
-- provider/retention/content cleanup evidence. Opaque references alone
-- do not prove those facts; the owner must inspect the case file.
create function gallaspy_deletion_internal.eligible_operator(p_user uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select exists (
    select 1 from public.gallaspy_account_deletion_operator_grants ap
    join auth.users u on u.id=ap.user_id
    where ap.user_id=p_user and ap.active
      and u.email_confirmed_at is not null and u.is_anonymous is false
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  );
$$;

-- Necessary but not sufficient removal checks: any Auth row (including a
-- soft-deleted row), Auth session, directly owned Storage object, lingering
-- owner role or deletion challenge blocks closure. Indirect media offsets,
-- JSON, provider obligations and non-FK data require the manual case review.
create function gallaspy_deletion_internal.account_absent(p_user uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select p_user is not null
    and not exists (select 1 from auth.users where id=p_user)
    and not exists (select 1 from auth.sessions where user_id=p_user)
    and not exists (select 1 from storage.objects where owner=p_user or owner_id=p_user::text)
    and not exists (select 1 from public.gallaspy_admin_users where user_id=p_user)
    and not exists (select 1 from public.gallaspy_account_deletion_operator_grants where user_id=p_user and active)
    and not exists (select 1 from public.gallaspy_account_deletion_challenges where user_id=p_user);
$$;

-- The previous queue service_role has broad UPDATE privilege for leasing.
-- Prevent changing receipt identity/deadline or falsely closing/reopening.
-- On completion only the database owner can read the restricted evidence.
create function gallaspy_deletion_internal.guard_request_update()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' then
    if new.status<>'requested' or new.completed_at is not null or new.operator_id is not null then
      raise exception 'New request must be unclaimed and requested' using errcode='42501';
    end if;
    return new;
  end if;
  if (new.id,new.user_id,new.requested_at,new.due_at) is distinct from
     (old.id,old.user_id,old.requested_at,old.due_at)
    then raise exception 'Immutable receipt' using errcode='42501'; end if;
  if old.status='completed' and new is distinct from old
    then raise exception 'Completed receipt is immutable' using errcode='42501'; end if;
  if new.status='processing' and new.operator_id is not null and (
    not exists(select 1 from public.gallaspy_account_deletion_operator_grants
      where user_id=new.operator_id and active)
    or new.operator_id=new.user_id
    or exists(select 1 from public.gallaspy_admin_users where user_id=new.user_id)
    or exists(select 1 from public.gallaspy_account_deletion_operator_grants where user_id=new.user_id and active)
  ) then raise exception 'Scoped lease denied' using errcode='42501'; end if;
  if new.status='completed' and old.status<>'completed' then
    if not exists (
      select 1 from gallaspy_deletion_internal.completion_evidence e
        where e.request_id=new.id and e.processor_id=old.operator_id
          and new.completed_at=e.recorded_at
    ) or not gallaspy_deletion_internal.account_absent(old.user_id)
      then raise exception 'Completion evidence unavailable' using errcode='42501'; end if;
  end if;
  return new;
end; $$;
-- CREATE TRIGGER resolves a private function as owner at install time.
-- On ordinary service-role queue updates the trigger needs no private read.
create trigger gallaspy_deletion_completion_guard
before insert or update on public.gallaspy_account_deletion_requests
for each row execute function gallaspy_deletion_internal.guard_request_update();

create function gallaspy_deletion_internal.close_reviewed_case(
  p_request uuid,p_processor uuid,p_reviewer uuid,p_lease uuid,
  p_case_evidence uuid,p_notice uuid,p_retention_review_on date
) returns boolean language plpgsql security invoker set search_path='' as $$
declare r public.gallaspy_account_deletion_requests%rowtype; v_recorded timestamptz;
begin
  if p_request is null or p_processor is null or p_reviewer is null
    or p_processor=p_reviewer or p_lease is null or p_case_evidence is null
    or p_notice is null or p_case_evidence=p_notice or p_retention_review_on is null
    then return false; end if;
  select * into r from public.gallaspy_account_deletion_requests where id=p_request for update;
  if not found or r.user_id in (p_processor,p_reviewer) then return false; end if;
  if not gallaspy_deletion_internal.eligible_operator(p_processor)
    or not gallaspy_deletion_internal.eligible_operator(p_reviewer) then return false; end if;
  -- Idempotent replay matches the already-verified references; cannot alter evidence.
  if r.status='completed' then
    return exists(select 1 from gallaspy_deletion_internal.completion_evidence e
      where e.request_id=p_request and e.processor_id=p_processor and e.reviewer_id=p_reviewer
        and e.case_evidence_ref=p_case_evidence and e.completion_notice_ref=p_notice
        and e.retention_review_on=p_retention_review_on);
  end if;
  if r.status<>'processing' or r.operator_id is distinct from p_processor
    or r.lease_id is distinct from p_lease or r.lease_until<=clock_timestamp()
    or p_retention_review_on<=(clock_timestamp() at time zone 'America/New_York')::date
    or not gallaspy_deletion_internal.account_absent(r.user_id) then return false; end if;
  insert into gallaspy_deletion_internal.completion_evidence
    (request_id,processor_id,reviewer_id,case_evidence_ref,completion_notice_ref,retention_review_on)
    values(p_request,p_processor,p_reviewer,p_case_evidence,p_notice,p_retention_review_on)
    returning recorded_at into v_recorded;
  update public.gallaspy_account_deletion_requests
    set status='completed',completed_at=v_recorded,operator_id=null,lease_id=null,lease_until=null
    where id=p_request;
  return true;
end; $$;
revoke all on all functions in schema gallaspy_deletion_internal from public,anon,authenticated,service_role;
-- PostgreSQL triggers are invoked via the installed trigger binding, not
-- exposed as a callable RPC. Normal queue writes do not read private evidence.
commit;
