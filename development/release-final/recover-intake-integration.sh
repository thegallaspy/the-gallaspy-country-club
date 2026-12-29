#!/usr/bin/env bash
# Recovery for the incomplete synthetic intake cleanup, only on the verified V4.5 local sandbox.
# Snapshots: account-deletion review foundation (PR #34), sponsorship baseline
# from c38f2b895dea5bcd76f126a8a102cc0e8b979cd9, inquiry foundation (PR #36).
# Uses temporary isolated test schema and synthetic accounts, then removes only those test artifacts.
# No cloud links, provider requests, production data, or exposed credentials.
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
echo "=== VERIFYING TEMPORARY TEST ARTIFACTS ==="
# Known local Supabase role names only. Probe without a password prompt or any data writes.
DB_ROLE=""
for role in postgres supabase_admin; do
    if docker exec "$CONTAINER" psql -X -w -Atq -v ON_ERROR_STOP=1 -U "$role" -d postgres -c 'select 1' >/dev/null 2>&1; then
        DB_ROLE="$role"
        break
    fi
done
[ -n "$DB_ROLE" ] || { echo "STOP: neither local Supabase database role is available through the container socket"; exit 1; }

[ -n "$CONFIRMED_NAME" ] || { echo "STOP: explicit confirmed isolated database required"; exit 1; }

# The prior run created a unique proof function/table comments; use this
# marker, never a user-provided arbitrary schema/table name.
TAG="$(docker exec "$CONTAINER" psql -X -w -Atq -v ON_ERROR_STOP=1 -U "$DB_ROLE" -d postgres -c "select obj_description(to_regprocedure('public.gallaspy_intake_qa_probe_v1()'),'pg_proc')")"
if ! [[ "$TAG" =~ ^[0-9a-f]{32}$ ]]; then echo "STOP: exact temporary schema proof marker missing"; exit 1; fi
echo "=== CAPTURED EMAIL FORMAT (NO MESSAGE CONTENT OR CODE DISPLAYED) ==="
python3 - "$TAG" <<'PYMAILFORMAT'
import json,re,sys,urllib.parse,urllib.request
tag=sys.argv[1]
email="intake-"+tag+"-a@example.test"
base="http://127.0.0.1:51697"
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*a,**k): return None
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
def get(path):
 with opener.open(base+path,timeout=5) as r: return json.load(r)
try:
 messages=get("/api/v1/search?query="+urllib.parse.quote("to:"+email,safe="")+"&limit=10")["messages"]
 matches=[m for m in messages if any(v.get("Address","").lower()==email for v in m.get("To",[]))]
 if not matches: print("Captured synthetic message not found; no email contents printed.")
 else:
  ident=matches[0]["ID"]
  if not re.fullmatch(r"[A-Za-z0-9_-]{1,100}",ident): raise ValueError("message identifier")
  msg=get("/api/v1/message/"+urllib.parse.quote(ident,safe=""))
  text=str(msg.get("Text","")); html=str(msg.get("HTML",""))
  cleaned=re.sub(r"https?://[^\s<>]+"," ",text+" "+re.sub(r"<[^>]+>"," ",html),flags=re.I)
  count=len(set(re.findall(r"(?<!\w)\d{6,8}(?!\w)",cleaned)))
  print("PASS: synthetic verification email was received by local Mailpit")
  print("Numeric code candidates:",count)
  print("Contains authentication link:", "yes" if re.search(r"https?://[^\s<>\"]+(?:token=|token_hash=|/verify)",text+" "+html,re.I) else "no")
except Exception:
 print("Captured-mail format inspection unavailable; no contents displayed.")
PYMAILFORMAT

echo "=== REMOVING ONLY PREVIOUS TEMPORARY INTAKE SCHEMA ==="
docker exec -i "$CONTAINER" psql -X -w -q -v ON_ERROR_STOP=1 -v "run_tag=$TAG" -U "$DB_ROLE" -d postgres <<'RECOVERY'
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
select set_config('gallaspy.qa_tag', :'run_tag', true) as tag \gset
do $$
declare t text; expected text:=current_setting('gallaspy.qa_tag'); synthetic_id uuid;
begin
 if expected !~ '^[a-f0-9]{32}$' or obj_description(to_regprocedure('public.gallaspy_intake_qa_probe_v1()'),'pg_proc') is distinct from expected then raise exception 'STOP: missing temporary proof'; end if;
 foreach t in array array['gallaspy_account_deletion_requests','gallaspy_account_deletion_challenges','gallaspy_sponsorship_inquiries'] loop
  if obj_description(to_regclass('public.'||t),'pg_class') is distinct from expected then raise exception 'STOP: temporary table marker mismatch'; end if;
 end loop;
 if to_regclass('public.championship_events') is null
 or not exists(select 1 from public.championship_events where event_code='the-gallaspy-2027' and capacity=24 and square_environment='sandbox')
 or exists(select 1 from public.championship_events where square_environment='production')
 or exists(select 1 from public.championship_registration_operations where square_environment='production') then raise exception 'STOP: synthetic championship sandbox not confirmed'; end if;
 if (select count(*) from public.gallaspy_sponsorship_inquiries)<>3
 or (select count(distinct native_user_id) from public.gallaspy_sponsorship_inquiries)<>1
 or exists(select 1 from public.gallaspy_sponsorship_inquiries where email <> 'intake-'||expected||'-a@example.test' or native_user_id is null) then
 raise exception 'STOP: unexpected inquiry contents; no cleanup performed';
 end if;
 select native_user_id into synthetic_id from public.gallaspy_sponsorship_inquiries limit 1;
 if exists(select 1 from public.gallaspy_account_deletion_requests)
 or exists(select 1 from public.gallaspy_account_deletion_challenges where user_id<>synthetic_id)
 or (select count(*) from public.gallaspy_account_deletion_challenges)>1 then
 raise exception 'STOP: unexpected deletion records; no cleanup performed';
 end if;
 if exists(select 1 from auth.users where lower(email) in ('intake-'||expected||'-a@example.test','intake-'||expected||'-b@example.test')) then
 raise exception 'STOP: prior synthetic Auth accounts still exist; no cleanup performed';
 end if;
 raise notice 'PASS: previous test artifacts verified; synthetic Auth users already removed';
end $$;
drop function public.gallaspy_intake_qa_probe_v1();
drop function public.gallaspy_reserve_deletion_challenge_v1(uuid,text);
drop function public.gallaspy_take_deletion_attempt_v1(uuid,uuid,text);
drop function public.gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer);
drop function public.gallaspy_native_inquiry_ready();
drop function public.gallaspy_submit_native_inquiry(uuid,text,jsonb);
drop table public.gallaspy_account_deletion_requests;
drop table public.gallaspy_account_deletion_challenges;
drop table public.gallaspy_sponsorship_inquiries;
notify pgrst,'reload schema';
commit;
select 'PASS: temporary intake schema removed, existing championship records preserved' as result;
RECOVERY
echo "=== RECOVERY COMPLETE ==="
# Read-only command availability, no restart or config modification yet.
echo "=== LOCAL SUPABASE CLI ==="
supabase --version
