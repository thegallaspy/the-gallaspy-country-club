#!/usr/bin/env bash
# Release-intake PostgreSQL verification against the already-approved V4.5 local sandbox.
# Snapshots: account-deletion review foundation (PR #34), sponsorship baseline
# from c38f2b895dea5bcd76f126a8a102cc0e8b979cd9, inquiry foundation (PR #36).
# Runs all DDL and synthetic records inside one SQL transaction which is rolled back.
# No cloud links, env file values, provider credentials or live data are accessed.
set -euo pipefail
umask 077
DIR="$(cd "$(dirname "$0")" && pwd)"
WORK="$HOME/Developer/gallaspy-championship-sandbox-v45"
[ -f "$WORK/.gallaspy-v45-isolated-local" ] || { echo "STOP: verified local sandbox marker missing"; exit 1; }
for tool in docker python3; do command -v "$tool" >/dev/null || { echo "STOP: $tool missing"; exit 1; }; done
HOST="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
case "$HOST" in unix://*) ;; *) echo "STOP: Docker context is not local"; exit 1;; esac
case "${DOCKER_HOST:-unix://local}" in unix://*) ;; *) echo "STOP: DOCKER_HOST is not local"; exit 1;; esac
# macOS Bash 3.2 compatible: no nested heredoc inside command substitution.
PROJECT="gallaspy-championship-sandbox-v45"
CONFIRMED_NAME=""
CONFIRMED_PORT=""
if [ "$#" -ne 0 ]; then
    [ "$#" -eq 3 ] && [ "$1" = "--confirmed-local-container" ] || { echo "STOP: unexpected verification arguments"; exit 1; }
    CONFIRMED_NAME="$2"
    CONFIRMED_PORT="$3"
fi
TARGET="$(mktemp /tmp/gallaspy-db-target.XXXXXX)"
trap 'rm -f "$TARGET"' EXIT
python3 - "$WORK/supabase" "$PROJECT" "$TARGET" "$CONFIRMED_NAME" "$CONFIRMED_PORT" <<'PYCONFIG'
import json, re, subprocess, sys
from pathlib import Path

root, project, target = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
def stop(message):
    raise SystemExit("STOP: " + message)

# Supabase CLI 3.4+ writes JSONC; JSON/JSONC take precedence over TOML.
json_configs = [p for p in (root/"config.jsonc",root/"config.json") if p.is_file()]
if len(json_configs) > 1:
    stop("ambiguous JSON and JSONC configuration")
if json_configs:
    path = json_configs[0]
    text = path.read_text(encoding="utf-8-sig")
    # Preserve quoted strings (including embedded URLs) while removing comments.
    pattern = r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/'
    text = re.sub(pattern, lambda m: m.group(0) if m.group(0).startswith('"') else " ", text)
    # Remove trailing commas only outside quoted strings.
    text = re.sub(r'"(?:\\.|[^"\\])*"|,\s*(?=[}\]])',
                  lambda m: m.group(0) if m.group(0).startswith('"') else "", text)
    def strict_pairs(items):
        result = {}
        for k, v in items:
            if k in result: stop("duplicate configuration key")
            result[k] = v
        return result
    try:
        cfg = json.loads(text, object_pairs_hook=strict_pairs)
        identifier = cfg.get("project_id")
        db_port = cfg.get("db", {}).get("port")
        api_port = cfg.get("api", {}).get("port")
    except (ValueError, AttributeError, TypeError):
        stop("unable to parse isolated JSON/JSONC configuration")
elif (root/"config.toml").is_file():
    path = root/"config.toml"
    text = path.read_text(encoding="utf-8-sig")
    m = re.search(r'^\s*project_id\s*=\s*["\x27]([A-Za-z0-9_-]+)["\x27]\s*(?:#.*)?$', text, re.M)
    identifier = m.group(1) if m else None
    def section_port(name):
        match = re.search(r'^\s*\['+name+r'\]\s*(?:#.*)?$([\s\S]*?)(?=^\s*\[|\Z)', text, re.M)
        if not match: return None
        port = re.search(r'^\s*port\s*=\s*(\d+)\s*(?:#.*)?$', match.group(1), re.M)
        return int(port.group(1)) if port else None
    db_port, api_port = section_port("db"), section_port("api")
else:
    stop("local Supabase configuration missing")
if identifier != project or db_port != 55322 or api_port != 55321:
    stop("sandbox identifier or isolated V4.5 port mapping does not match")
print("PASS: verified "+path.name+" and isolated API/DB ports 55321/55322", flush=True)

# Match exactly one running PostgreSQL container belonging to the sandbox.
# Capture inspect JSON in memory; never print environment variables or passwords.
def docker(*args):
    try:
        return subprocess.run(["docker",*args],check=True,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True).stdout
    except (OSError,subprocess.CalledProcessError):
        stop("unable to inspect local Docker sandbox")
confirmed_name, confirmed_port = sys.argv[4:6]
if confirmed_name:
    # User's actual docker ps output is authoritative for this explicit
    # local target. Require exact project/database name, exact loopback
    # mapping, a single running match, and use its immutable container ID.
    if not re.fullmatch(r"supabase-"+re.escape(project)+r"-[a-z0-9_-]+-database-[a-f0-9]{12}", confirmed_name):
        stop("confirmed container is not a V4.5 project database")
    if not re.fullmatch(r"[0-9]{4,5}",confirmed_port) or not 1024 <= int(confirmed_port) <= 65535:
        stop("invalid confirmed local port")
    rows = docker("ps","--no-trunc","--filter","name="+project,"--format","{{.Names}}|{{.ID}}|{{.Ports}}").splitlines()
    matches = []
    for row in rows:
        fields = row.split("|",2)
        if len(fields)!=3: stop("unexpected Docker list output")
        name, container_id, exposed = fields
        if name != confirmed_name: continue
        if not re.fullmatch(r"[a-f0-9]{12,64}",container_id):
            stop("unexpected confirmed container ID")
        expected = "127.0.0.1:"+confirmed_port+"->5432/tcp"
        if exposed.strip() != expected:
            stop("confirmed container no longer has the exact private PostgreSQL mapping")
        matches.append(container_id)
    if len(matches)!=1:
        stop("confirmed running V4.5 database not found uniquely")
    target.write_text(matches[0]+"\n",encoding="utf-8")
    print("PASS: matched exact confirmed local Docker database and loopback port "+confirmed_port, flush=True)
    sys.exit(0)
names = docker("ps","--filter","name="+project,"--format","{{.Names}}").splitlines()
candidates = []
legacy_name = "supabase_db_" + project
modern_name = re.compile(r"supabase-"+re.escape(project)+r"-[a-z0-9_-]+-database-[a-f0-9]{12}")
for name in names:
    legacy = name == legacy_name
    modern = bool(modern_name.fullmatch(name))
    if not (legacy or modern): continue
    try:
        info = json.loads(docker("inspect","--type","container",name))[0]
        image = info.get("Config",{}).get("Image","")
        ports = info.get("NetworkSettings",{}).get("Ports",{}).get("5432/tcp") or []
        # Modern CLI service containers publish dynamic loopback ports.
        # The SQL test connects through docker exec, not a host TCP port.
        supabase_image = bool(re.search(r'(^|/)supabase/postgres(?=[:@]|$)', image))
        # Also recognize the official postgres image for the exact modern
        # project/database name, with the schema guard below mandatory.
        official_image = bool(re.fullmatch(r'(?:(?:docker\.io|registry-1\.docker\.io)/)?(?:library/)?postgres(?::[A-Za-z0-9_.-]+|@sha256:[a-f0-9]{64})?', image))
        fixed = legacy and supabase_image and any(p.get("HostPort")==str(db_port) for p in ports)
        dynamic = (modern and (supabase_image or official_image) and len(ports)==1
                   and ports[0].get("HostIp") in ("127.0.0.1","::1")
                   and str(ports[0].get("HostPort","")).isdigit()
                   and 1024 <= int(ports[0]["HostPort"]) <= 65535)
        if (info.get("State",{}).get("Running") is True
            and info.get("Name","").lstrip("/") == name
            and (fixed or dynamic)):
            candidates.append(name)
    except (ValueError,IndexError,AttributeError,TypeError,KeyError):
        stop("Docker container inspection was malformed")
if len(candidates)!=1:
    stop("expected exactly one running isolated V4.5 database (legacy fixed port or modern private dynamic port)")
target.write_text(candidates[0]+"\n",encoding="utf-8")
PYCONFIG
CONTAINER="$(cat "$TARGET")"
echo "PASS: identified running local V4.5 sandbox database"
echo "=== REAL POSTGRESQL INTAKE VERIFICATION (ROLLBACK ONLY) ==="
# Known local Supabase role names only. Probe without a password prompt or any data writes.
DB_ROLE=""
for role in postgres supabase_admin; do
    if docker exec "$CONTAINER" psql -X -w -Atq -v ON_ERROR_STOP=1 -U "$role" -d postgres -c 'select 1' >/dev/null 2>&1; then
        DB_ROLE="$role"
        break
    fi
done
[ -n "$DB_ROLE" ] || { echo "STOP: neither local Supabase database role is available through the container socket"; exit 1; }
docker exec -i "$CONTAINER" psql -X -w -q -v ON_ERROR_STOP=1 -U "$DB_ROLE" -d postgres <<'GALLASPY_ROLLBACK_SQL'
\set ON_ERROR_STOP on
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
do $$
begin
 if to_regclass('public.gallaspy_account_deletion_requests') is not null
 or to_regclass('public.gallaspy_account_deletion_challenges') is not null
 or to_regclass('public.gallaspy_sponsorship_inquiries') is not null then
 raise exception 'STOP: intake tables already exist; do not run the rollback suite against existing intake data';
 end if;
 if to_regclass('auth.users') is null or not exists(select 1 from pg_roles where rolname='service_role') then
 raise exception 'STOP: not the expected local Supabase database';
 end if;
 if to_regclass('public.championship_events') is null
 or to_regclass('public.championship_registration_operations') is null
 or to_regclass('public.championship_players') is null then
 raise exception 'STOP: V4.5 championship sandbox schema missing';
 end if;
 if not exists(select 1 from public.championship_events where event_code='the-gallaspy-2027'
 and square_environment='sandbox' and capacity=24)
 or exists(select 1 from public.championship_events where square_environment='production')
 or exists(select 1 from public.championship_registration_operations where square_environment='production') then
 raise exception 'STOP: existing 24-seat synthetic event is not confirmed as sandbox only';
 end if;
 raise notice 'PASS: existing championship schema and synthetic sandbox event verified';
end $$;

-- THE GALLASPY 2027
-- Sponsorship inquiry storage
-- Additive migration. Existing records remain unchanged.

create table if not exists
public.gallaspy_sponsorship_inquiries (
    id uuid primary key default gen_random_uuid(),

    application_reference text
        generated always as (
            'GAL27-' ||
            upper(replace(id::text, '-', ''))
        ) stored unique,

    submission_key uuid not null unique,

    event_code text not null
        default 'the-gallaspy-2027',

    company_name text not null,
    contact_name text not null,
    email text not null,
    phone text not null,
    website text,
    industry text not null,

    sponsorship_package text not null,
    estimated_budget text not null,
    partnership_type text not null,
    proposed_activation text,
    additional_information text,

    preferred_contact_method text not null
        check (
            preferred_contact_method in
            ('email', 'phone')
        ),

    contact_consent boolean not null
        default false,

    application_status text not null
        default 'new_inquiry'
        check (
            application_status in (
                'new_inquiry',
                'under_review',
                'contacted',
                'negotiating',
                'approved',
                'confirmed',
                'declined',
                'withdrawn'
            )
        ),

    internal_notes text,
    assigned_administrator uuid,
    follow_up_date date,

    notification_status text not null
        default 'pending'
        check (
            notification_status in (
                'pending',
                'sent',
                'failed'
            )
        ),

    created_at timestamptz not null
        default now(),

    updated_at timestamptz not null
        default now()
);

create index if not exists
gallaspy_sponsor_inquiries_status_idx
on public.gallaspy_sponsorship_inquiries
(application_status, created_at desc);

create index if not exists
gallaspy_sponsor_inquiries_email_idx
on public.gallaspy_sponsorship_inquiries
(lower(email));

create index if not exists
gallaspy_sponsor_inquiries_created_idx
on public.gallaspy_sponsorship_inquiries
(created_at desc);

-- No direct public database access.
-- Public submissions will pass through a validated
-- server-side API using privileged server credentials.
-- Administrative access will also be enforced server-side.

alter table public.gallaspy_sponsorship_inquiries
enable row level security;

revoke all on table
public.gallaspy_sponsorship_inquiries
from anon, authenticated;

grant select, insert, update
on table public.gallaspy_sponsorship_inquiries
to service_role;

-- No anon/authenticated RLS policies are created.
-- A public visitor cannot directly read applications.

-- No automatic payments.
-- No automatic sponsor approvals.
-- No changes to existing membership or event tables.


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


-- REVIEW ONLY. Apply after the existing sponsorship inquiry migration in isolated Supabase.
-- Never run on production before tests and operating workflow approval.


alter table public.gallaspy_sponsorship_inquiries
  add column if not exists native_user_id uuid,
  add column if not exists native_fingerprint text;
create unique index if not exists gallaspy_native_inquiry_replay_idx
  on public.gallaspy_sponsorship_inquiries(native_user_id,native_fingerprint)
  where native_user_id is not null;
create index if not exists gallaspy_native_inquiry_rate_idx
  on public.gallaspy_sponsorship_inquiries(native_user_id,created_at desc)
  where native_user_id is not null;

create or replace function public.gallaspy_native_inquiry_ready()
returns boolean language sql stable security invoker set search_path=''
as $$ select true $$;
revoke all on function public.gallaspy_native_inquiry_ready() from public, anon, authenticated;
grant execute on function public.gallaspy_native_inquiry_ready() to service_role;

create or replace function public.gallaspy_submit_native_inquiry(
 p_user_id uuid,p_fingerprint text,p_payload jsonb
) returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_ref text;
begin
 if p_user_id is null or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$'
  or jsonb_typeof(p_payload) is distinct from 'object'
  or p_payload->'contactConsent' is distinct from 'true'::jsonb then
  raise exception 'Invalid inquiry';
 end if;
 -- Serializes concurrent submits by the same identity in the transaction.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gallaspy-native-inquiry:'||p_user_id::text,0));
 select application_reference into v_ref
 from public.gallaspy_sponsorship_inquiries
 where native_user_id=p_user_id and native_fingerprint=p_fingerprint;
 if found then return jsonb_build_object('status','replayed','applicationReference',v_ref); end if;
 if (select count(*) from public.gallaspy_sponsorship_inquiries
  where native_user_id=p_user_id and created_at>=now()-interval '24 hours')>=3 then
  return jsonb_build_object('status','limited');
 end if;
 insert into public.gallaspy_sponsorship_inquiries(
  submission_key,event_code,company_name,contact_name,email,phone,website,industry,
  sponsorship_package,estimated_budget,partnership_type,proposed_activation,additional_information,
  preferred_contact_method,contact_consent,native_user_id,native_fingerprint
 ) values(
  gen_random_uuid(),'the-gallaspy-2027',p_payload->>'companyName',p_payload->>'contactName',
  p_payload->>'email',p_payload->>'phone',nullif(p_payload->>'website',''),p_payload->>'industry',
  p_payload->>'sponsorshipInterest',p_payload->>'estimatedBudget',p_payload->>'partnershipType',
  nullif(p_payload->>'proposedActivation',''),nullif(p_payload->>'message',''),
  p_payload->>'preferredContactMethod',true,p_user_id,p_fingerprint
 ) returning application_reference into v_ref;
 return jsonb_build_object('status','created','applicationReference',v_ref);
end $$;
revoke all on function public.gallaspy_submit_native_inquiry(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.gallaspy_submit_native_inquiry(uuid,text,jsonb) to service_role;


-- Executed only after both uncommitted foundations are installed in a disposable transaction.
do $$
declare r text; t text; sig text;
begin
 foreach t in array array['gallaspy_account_deletion_requests','gallaspy_account_deletion_challenges','gallaspy_sponsorship_inquiries'] loop
  if not exists(select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=t and c.relrowsecurity) then
   raise exception 'RLS not enabled on %',t;
  end if;
  foreach r in array array['anon','authenticated'] loop
   if has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then raise exception 'Unexpected % privilege on %',r,t; end if;
  end loop;
 end loop;
 foreach sig in array array[
  'gallaspy_reserve_deletion_challenge_v1(uuid,text)',
  'gallaspy_take_deletion_attempt_v1(uuid,uuid,text)',
  'gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer)',
  'gallaspy_native_inquiry_ready()',
  'gallaspy_submit_native_inquiry(uuid,text,jsonb)'
 ] loop
  foreach r in array array['anon','authenticated'] loop
   if has_function_privilege(r,'public.'||sig,'EXECUTE') then raise exception 'Unexpected % execute privilege on %',r,sig; end if;
  end loop;
  if not has_function_privilege('service_role','public.'||sig,'EXECUTE') then raise exception 'Missing service-only execute: %',sig; end if;
 end loop;
 raise notice 'PASS: all intake tables have RLS and direct client table/RPC access is denied';
end $$;

-- Call the real functions using the actual service role and random synthetic identifiers.
set local role service_role;
do $$
declare
 a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid;
 email_binding text := repeat('a',64); wrong_binding text := repeat('b',64);
 receipt uuid; first_ref text; req record; i integer;
begin
 c := public.gallaspy_reserve_deletion_challenge_v1(a,email_binding);
 if c is null then raise exception 'Challenge not reserved'; end if;
 if public.gallaspy_reserve_deletion_challenge_v1(a,email_binding) is not null then raise exception 'Cooldown not enforced'; end if;
 if public.gallaspy_take_deletion_attempt_v1(b,c,email_binding) is distinct from false then raise exception 'Wrong-account challenge accepted'; end if;
 if public.gallaspy_take_deletion_attempt_v1(a,c,wrong_binding) is distinct from false then raise exception 'Wrong-email challenge accepted'; end if;
 update public.gallaspy_account_deletion_challenges set expires_at=now()-interval '1 second' where user_id=a;
 if public.gallaspy_take_deletion_attempt_v1(a,c,email_binding) is distinct from false then raise exception 'Expired challenge accepted'; end if;
 update public.gallaspy_account_deletion_challenges set started_at=now()-interval '61 seconds' where user_id=a;
 c := public.gallaspy_reserve_deletion_challenge_v1(a,email_binding);
 if c is null then raise exception 'Challenge not renewed'; end if;
 for i in 1..5 loop
  if public.gallaspy_take_deletion_attempt_v1(a,c,email_binding) is distinct from true then raise exception 'Allowed attempt rejected'; end if;
 end loop;
 if public.gallaspy_take_deletion_attempt_v1(a,c,email_binding) is distinct from false then raise exception 'Sixth attempt accepted'; end if;
 if public.gallaspy_confirm_deletion_request_v1(a,c,email_binding,8) is distinct from false then raise exception 'Unapproved deadline accepted'; end if;
 if public.gallaspy_confirm_deletion_request_v1(b,c,email_binding,7) is distinct from false then raise exception 'Wrong-account confirmed'; end if;
 if public.gallaspy_confirm_deletion_request_v1(a,c,wrong_binding,7) is distinct from false then raise exception 'Wrong-email confirmed'; end if;
 -- Confirmation RPC is server only; this simulates its caller AFTER successful OTP verification.
 if public.gallaspy_confirm_deletion_request_v1(a,c,email_binding,7) is distinct from true then raise exception 'Verified request not queued'; end if;
 select * into strict req from public.gallaspy_account_deletion_requests where user_id=a;
 receipt := req.id;
 if req.status is distinct from 'requested' or req.completed_at is not null or
    (req.due_at at time zone 'America/New_York') is distinct from ((req.requested_at at time zone 'America/New_York')+interval '7 days') then
  raise exception 'Invalid deletion status or due date';
 end if;
 if public.gallaspy_confirm_deletion_request_v1(a,c,email_binding,7) is distinct from true then raise exception 'Receipt retry failed'; end if;
 if (select id from public.gallaspy_account_deletion_requests where user_id=a) is distinct from receipt then raise exception 'Duplicate receipt'; end if;
 if exists(select 1 from public.gallaspy_account_deletion_requests where user_id=b) then raise exception 'Wrong-account request exists'; end if;
 raise notice 'PASS: deletion challenge ownership, expiry, cooldown, five-attempt cap, seven Eastern calendar days and receipt replay';
end $$;

do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); p jsonb; v jsonb; ref text; i integer;
begin
 if public.gallaspy_native_inquiry_ready() is distinct from true then raise exception 'Inquiry readiness failed'; end if;
 p := jsonb_build_object('companyName','Synthetic test club','contactName','Synthetic QA','email','intake@example.test',
  'phone','4045550100','website','https://example.test','industry','Golf','estimatedBudget','Test only',
  'partnershipType','Test only','proposedActivation','','message','','sponsorshipInterest','presenting',
  'preferredContactMethod','email','contactConsent',true);
 v := public.gallaspy_submit_native_inquiry(a,repeat('1',64),p);
 ref := v->>'applicationReference';
 if v->>'status' is distinct from 'created' or ref is null or ref !~ '^GAL27-[A-F0-9]{32}$' then raise exception 'Invalid sponsor receipt'; end if;
 v := public.gallaspy_submit_native_inquiry(a,repeat('1',64),p);
 if v->>'status' is distinct from 'replayed' or v->>'applicationReference' is distinct from ref then raise exception 'Duplicate sponsor retry'; end if;
 p := jsonb_set(p,'{sponsorshipInterest}','"marketplace_vendor"');
 v := public.gallaspy_submit_native_inquiry(a,repeat('2',64),p);
 if v->>'status' is distinct from 'created' then raise exception 'Vendor not accepted'; end if;
 v := public.gallaspy_submit_native_inquiry(a,repeat('3',64),p);
 if v->>'status' is distinct from 'created' then raise exception 'Third inquiry not accepted'; end if;
 v := public.gallaspy_submit_native_inquiry(a,repeat('4',64),p);
 if v->>'status' is distinct from 'limited' then raise exception 'Rate cap not enforced'; end if;
 v := public.gallaspy_submit_native_inquiry(b,repeat('1',64),p);
 if v->>'status' is distinct from 'created' or v->>'applicationReference' is not distinct from ref then raise exception 'Cross-account receipt leak'; end if;
 if (select count(*) from public.gallaspy_sponsorship_inquiries where native_user_id=a) <> 3 then raise exception 'Unexpected persisted inquiry count'; end if;
 if (select count(*) from public.gallaspy_sponsorship_inquiries where native_user_id=b) <> 1 then raise exception 'Unexpected other-user count'; end if;
 raise notice 'PASS: sponsor/vendor storage, account-bound receipt replay, three-per-day limit and synthetic identity isolation';
end $$;
reset role;

rollback;
select 'PASS: both intake foundations and every synthetic row rolled back' as result;
GALLASPY_ROLLBACK_SQL
echo "=== RELEASE INTAKE DATABASE CHECKS PASSED ==="
echo "No application requests, real accounts, or live charges created. No schema or data changes retained."
echo "Next: isolated API/Auth/OTP and fulfillment workflow tests; not production activation."
