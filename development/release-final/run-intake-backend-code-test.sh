#!/usr/bin/env bash
# Backend-only intake verification against the approved V4.5 local sandbox.
# Numeric mail delivery is not presumed; the stack may only deliver a magic link.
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
# The already-running experimental CLI stack cannot apply custom
# content_path templates. Restore the original config, not database data.
python3 - "$WORK" <<'PYRESTORECONFIG'
from pathlib import Path
import re,json,sys,copy,os,tempfile
work=Path(sys.argv[1])
p=work/'supabase/config.jsonc'
backup=work/'.gallaspy-local-otp-backup-20261228-214025-712662'/'config.jsonc'
def stop(m):raise SystemExit("STOP: "+m)
def parse(raw):
 s=raw.decode('utf-8-sig')
 s=re.sub(r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/',lambda m:m.group(0) if m.group(0).startswith('"') else ' ',s)
 s=re.sub(r'"(?:\\.|[^"\\])*"|,\s*(?=[}\]])',lambda m:m.group(0) if m.group(0).startswith('"') else '',s)
 def pairs(items):
  d={}
  for k,v in items:
   if k in d: stop("duplicate config key")
   d[k]=v
  return d
 return json.loads(s,object_pairs_hook=pairs)
if not backup.is_file() or backup.is_symlink() or not p.is_file() or p.is_symlink(): stop("exact original config backup missing")
before=backup.read_bytes();current=p.read_bytes()
old=parse(before);new=parse(current)
if old.get('project_id')!='gallaspy-championship-sandbox-v45' or old.get('api',{}).get('port')!=55321 or old.get('db',{}).get('port')!=55322: stop("original sandbox identifier mismatch")
expected=copy.deepcopy(old)
magic=expected['auth']['email'].setdefault('template',{}).setdefault('magic_link',{})
magic['content_path']='./supabase/templates/gallaspy-intake-local-otp.html'
magic.setdefault('subject','Gallaspy local test verification')
if new==old:
 print("PASS: original sandbox config already restored")
elif new==expected:
 prepared=backup.parent/'config.numeric-template-prepared.jsonc'
 if prepared.exists():
  if prepared.read_bytes()!=current: stop("prepared config backup differs")
 else:
  with prepared.open('xb') as f:f.write(current)
 fd,tmp=tempfile.mkstemp(prefix='.gallaspy-config-restore-',dir=p.parent)
 with os.fdopen(fd,'wb') as f:f.write(before)
 os.replace(tmp,p)
 print("PASS: original config restored byte-for-byte; numeric template retained for a supported environment")
else: stop("unrelated config changes detected; will not overwrite")
PYRESTORECONFIG

echo "=== LOCAL AUTH AND API INTEGRATION PREFLIGHT ==="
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
WEB="$HOME/Gallaspy-Release-Vault/Projects/the-gallaspy-country-club/gallaspy-website"
ENV_FILE="$HOME/.gallaspy-v45-sandbox.env"
[ -f "$WEB/package.json" ] && [ -d "$WEB/node_modules/@supabase/supabase-js" ] && [ -f "$ENV_FILE" ] || { echo "STOP: website dependencies or private local sandbox env missing"; exit 1; }
command -v node >/dev/null || { echo "STOP: Node.js missing"; exit 1; }
# Match the exact local mail and Auth services reported by the Mac. No mail output or secrets displayed.
python3 - "$PROJECT" <<'PYMAIL'
import json,re,subprocess,sys
project=sys.argv[1]
def stop(m): raise SystemExit("STOP: "+m)
def docker(*args):
 try: return subprocess.check_output(["docker",*args],stderr=subprocess.DEVNULL,text=True)
 except (OSError,subprocess.CalledProcessError): stop("unable to verify local mail service")
rows=docker("ps","--filter","name="+project,"--format","{{.Names}}|{{.Ports}}").splitlines()
mail=[]; auth=[]
for row in rows:
 if "|" not in row: stop("unexpected Docker service listing")
 n,ports=row.split("|",1)
 if re.fullmatch("supabase-"+re.escape(project)+r"-[a-z0-9_-]+-mail-[a-f0-9]{12}",n):
  if "127.0.0.1:51697->8025/tcp" in ports and "127.0.0.1:51696->1025/tcp" in ports: mail.append(n)
 if re.fullmatch("supabase-"+re.escape(project)+r"-[a-z0-9_-]+-auth-[a-f0-9]{12}",n):
  if "127.0.0.1:51707->9999/tcp" in ports: auth.append(n)
if len(mail)!=1 or len(auth)!=1: stop("exact local Auth and mail services not running")
# Confirm the Auth SMTP target is local. Read only the relevant values; never print env.
try:
 a=json.loads(docker("inspect","--type","container",auth[0]))[0]
 m=json.loads(docker("inspect","--type","container",mail[0]))[0]
 env={}
 for line in a.get("Config",{}).get("Env",[]) or []:
  if line.startswith(("GOTRUE_SMTP_HOST=","GOTRUE_SMTP_PORT=")):
   k,v=line.split("=",1);env[k]=v
 host=env.get("GOTRUE_SMTP_HOST","");port=env.get("GOTRUE_SMTP_PORT","")
 an=a.get("NetworkSettings",{}).get("Networks") or {}
 mn=m.get("NetworkSettings",{}).get("Networks") or {}
 localnames={mail[0],"mail","mailpit","inbucket"}
 for net in an.keys()&mn.keys():
  entry=mn[net]; localnames.update(entry.get("Aliases") or [])
  if entry.get("IPAddress"): localnames.add(entry["IPAddress"])
 local=(host in localnames and port=="1025") or (host in {"host.docker.internal","gateway.docker.internal"} and port=="51696")
 # The user's CLI now exposes the SMTP service through its own internal
 # host proxy. Match the exact reported service instances, pinned CLI
 # images and proxy endpoint; do not loosen this to arbitrary hostnames.
 proxy=(host=="host.supabase.internal" and port=="24509"
        and auth[0]=="supabase-"+project+"-champi-auth-76094ebeef42"
        and mail[0]=="supabase-"+project+"-champi-mail-8d3880db59e0"
        and a.get("Config",{}).get("Image")=="ghcr.io/supabase/cli/auth:v2.200.0-r0@sha256:577b9222af5d4c8d8d49149280d5c6a59c997170eba9b558b3030d01c47bbd9a"
        and m.get("Config",{}).get("Image")=="ghcr.io/supabase/cli/mailpit:v1.31.3-r0@sha256:ed9b00c609e77e99c79b93f1178255ebc271868920f2c69a8d166bd5634ed10d")
 if not (local or proxy): stop("Auth SMTP routing could not be confirmed as local capture; no code will be sent")
 # Refuse an SMTP relay or automatic relay configured in the mail catcher.
 for line in m.get("Config",{}).get("Env",[]) or []:
  k,_,v=line.partition("=")
  if re.search(r"(RELAY|FORWARD)",k,re.I) and v.lower() not in ("","false","0","none"):
   stop("mail catcher relay configuration present; no code will be sent")
except (ValueError,IndexError,TypeError,AttributeError): stop("unable to validate local SMTP routing")
if proxy:
 print("PASS: exact CLI internal SMTP proxy and isolated Auth/Mailpit images verified; actual delivery will be checked in local inbox")
else:
 print("PASS: verified private Auth SMTP routing and local mail capture")
PYMAIL

TMP="$(mktemp -d "$WEB/.gallaspy-intake.XXXXXX")"
TAG="$(python3 -c 'import uuid; print(uuid.uuid4().hex)')"
CREATED=0
cleanup() {
    rc=$?
    trap - EXIT
    if [ "$CREATED" = 1 ]; then
        QA_IDS="$(python3 - "$TMP/synthetic-ids.txt" <<'PYIDS'
from pathlib import Path
import sys,uuid
p=Path(sys.argv[1])
print(",".join(str(uuid.UUID(s)) for s in p.read_text().splitlines()) if p.exists() else "")
PYIDS
)" || QA_IDS=""
        if ! docker exec -i "$CONTAINER" psql -X -w -q -v ON_ERROR_STOP=1 -v "run_tag=$TAG" -v "qa_ids=$QA_IDS" -U "$DB_ROLE" -d postgres <<'GALLASPY_CLEANUP'
begin;
select set_config('gallaspy.qa_tag', :'run_tag', true) as tag, set_config('gallaspy.qa_ids', :'qa_ids', true) as ids \gset
do $$
declare t text; expected text:=current_setting('gallaspy.qa_tag');
begin
 if obj_description(to_regprocedure('public.gallaspy_intake_qa_probe_v1()'),'pg_proc') is distinct from expected then
 raise exception 'STOP: temporary schema ownership marker mismatch';
 end if;
 foreach t in array array['gallaspy_account_deletion_requests','gallaspy_account_deletion_challenges','gallaspy_sponsorship_inquiries'] loop
  if obj_description(to_regclass('public.'||t),'pg_class') is distinct from expected then raise exception 'STOP: temporary table ownership marker mismatch'; end if;
 end loop;
 if exists(select 1 from public.gallaspy_sponsorship_inquiries where email not like 'intake-'||expected||'-%@example.test')
 or exists(select 1 from public.gallaspy_account_deletion_requests where not (user_id::text = any(string_to_array(current_setting('gallaspy.qa_ids'),','))))
 or exists(select 1 from public.gallaspy_account_deletion_challenges where not (user_id::text = any(string_to_array(current_setting('gallaspy.qa_ids'),',')))) then
 raise exception 'STOP: unexpected non-test record present, no cleanup performed';
 end if;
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
GALLASPY_CLEANUP
        then
            echo "STOP: temporary sandbox cleanup incomplete; do not reset or drop other data"
            rc=1
        else
            echo "PASS: only temporary intake schema removed"
        fi
    fi
    rm -f "$TARGET"
    # Exact temporary directory we created; never touch a project source directory.
    case "$TMP" in "$WEB"/.gallaspy-intake.*) rm -rf "$TMP";; esac
    exit "$rc"
}
trap cleanup EXIT
cat > "$TMP/deletion-route.ts" <<'GALLASPY_COMPONENT_0'
import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { deletionDays, handleDeletion } from "./deletion-handler.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type VerifiedUser = { id: string; email: string };
const options = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const fields = "id,status,requested_at,due_at";

async function processRequest(request: Request) {
  const days = deletionDays(process.env);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!days || !url || !anon || !secret) {
    return Response.json({success:false,error:"Account deletion is currently unavailable. Please try again later."},
      {status:503,headers:{"Cache-Control":"no-store"}});
  }
  try {
    const auth = () => createClient(url,anon,options);
    const admin = createClient(url,secret,options);
    const emailBinding = (user: VerifiedUser) =>
      createHmac("sha256",secret).update(user.id + ":" + user.email.toLowerCase()).digest("hex");
    const getRequest = async (id: string) => {
      const {data,error} = await admin.from("gallaspy_account_deletion_requests").select(fields).eq("user_id",id).maybeSingle();
      if(error) throw new Error("Request lookup failed");
      return data;
    };
    return await handleDeletion(request,{
      async authenticate(token: string) {
        const {data,error} = await auth().auth.getUser(token);
        return error ? null : data.user;
      },
      getRequest,
      async reserve(user: VerifiedUser) {
        const {data,error} = await admin.rpc("gallaspy_reserve_deletion_challenge_v1",{p_user:user.id,p_email_binding:emailBinding(user)});
        if(error) throw new Error("Challenge reservation failed");
        return data;
      },
      async sendCode(email: string) {
        const {error} = await auth().auth.signInWithOtp({email,options:{shouldCreateUser:false}});
        return !error;
      },
      async takeAttempt(user: VerifiedUser,challenge: string) {
        const {data,error} = await admin.rpc("gallaspy_take_deletion_attempt_v1",{p_user:user.id,p_challenge:challenge,p_email_binding:emailBinding(user)});
        if(error) throw new Error("Challenge verification failed");
        return data === true;
      },
      async verifyCode(user: VerifiedUser,code: string) {
        const client = auth();
        const {data,error} = await client.auth.verifyOtp({email:user.email,token:code,type:"email"});
        const verified = !error && Boolean(data.session) && data.user?.id === user.id &&
          data.user.email?.toLowerCase() === user.email.toLowerCase() && Boolean(data.user.email_confirmed_at);
        if(data.session) await client.auth.signOut({scope:"local"}).catch(()=>{});
        return verified;
      },
      async confirm(user: VerifiedUser,challenge: string,maxDays: number) {
        const {data,error} = await admin.rpc("gallaspy_confirm_deletion_request_v1",{
          p_user:user.id,p_challenge:challenge,p_email_binding:emailBinding(user),p_days:maxDays});
        if(error) throw new Error("Request confirmation failed");
        return data ? getRequest(user.id) : null;
      }
    },days);
  } catch {
    return Response.json({success:false,error:"Account deletion is currently unavailable. Please try again later."},
      {status:503,headers:{"Cache-Control":"no-store"}});
  }
}
export const GET = processRequest;
export const POST = processRequest;
GALLASPY_COMPONENT_0
cat > "$TMP/deletion-handler.mjs" <<'GALLASPY_COMPONENT_1'
const APPROVED_DAYS = 7;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" };
const send = (body, status = 200) => Response.json(body, {status, headers});
const fail = (error, status) => send({success:false,error},status);
const unavailable = () => fail("Account deletion is currently unavailable. Please try again later.",503);
function publicRequest(row) {
  if (!row || !UUID.test(row.id) || !["requested","processing","completed"].includes(row.status)
      || !Number.isFinite(Date.parse(row.requested_at)) || !Number.isFinite(Date.parse(row.due_at))) {
    throw new Error("Invalid deletion request");
  }
  // Seven Eastern calendar days may be 167, 168, or 169 elapsed hours
  // across daylight-saving transitions.
  const hours = (Date.parse(row.due_at) - Date.parse(row.requested_at)) / 3600000;
  if (hours < 167 || hours > 169) throw new Error("Invalid deletion deadline");
  return {id:row.id,status:row.status,requestedAt:row.requested_at,dueAt:row.due_at};
}
async function readBody(request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new Error("JSON required");
  const stream = request.body?.getReader();
  if (!stream) throw new Error("Body required");
  let length = 0;
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let body = "";
  try {
    while (true) {
      const {value,done} = await stream.read();
      if (done) break;
      length += value.byteLength;
      if (length > 2048) throw new Error("Body too large");
      body += decoder.decode(value,{stream:true});
    }
    body += decoder.decode();
    return JSON.parse(body);
  } catch (error) {
    await stream.cancel().catch(()=>{});
    throw error;
  } finally { stream.releaseLock(); }
}
export function deletionDays(env) {
  if (env.GALLASPY_ACCOUNT_DELETION_ENABLED !== "true" ||
      env.GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY !== "true" ||
      (env.VERCEL_ENV && env.VERCEL_ENV !== "production")) return null;
  return env.GALLASPY_ACCOUNT_DELETION_MAX_DAYS === String(APPROVED_DAYS) ? APPROVED_DAYS : null;
}
// All dependencies operate using a verified user ID only; no user target is accepted from JSON.
export async function handleDeletion(request, deps, days) {
  if (days !== APPROVED_DAYS) return unavailable();
  if (!["GET","POST"].includes(request.method)) return fail("Method not allowed.",405);
  const bearer = request.headers.get("authorization")?.match(/^Bearer ([^\s]{1,8192})$/);
  if (!bearer) return fail("Authentication required.",401);
  try {
    const user = await deps.authenticate(bearer[1]);
    if (!user || !UUID.test(user.id) || !user.email || !user.email_confirmed_at || user.is_anonymous) {
      return fail("Sign in with a verified email address.",401);
    }
    if (request.method === "GET") {
      const existing = await deps.getRequest(user.id);
      return send({success:true,maxDays:days,request:existing ? publicRequest(existing) : null});
    }
    let input;
    try {input = await readBody(request);} catch {return fail("Invalid request.",400);}
    if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Invalid request.",400);
    const keys = Object.keys(input).sort().join(",");
    const start = input.action === "start" && keys === "action";
    const confirm = input.action === "confirm" && keys === "action,challenge,code" &&
      typeof input.challenge === "string" && UUID.test(input.challenge) &&
      typeof input.code === "string" && /^\d{6,8}$/.test(input.code);
    if (!start && !confirm) return fail("Invalid request.",400);
    const existing = await deps.getRequest(user.id);
    if (existing) return send({success:true,maxDays:days,request:publicRequest(existing)});
    if (start) {
      const challenge = await deps.reserve(user);
      if (!challenge) return fail("Please wait at least 60 seconds before requesting another code.",429);
      if (!UUID.test(challenge)) throw new Error("Invalid challenge");
      if (!await deps.sendCode(user.email)) return fail("Unable to send a verification code. Please wait and try again.",503);
      return send({success:true,challenge,maxDays:days});
    }
    if (!await deps.takeAttempt(user,input.challenge)) {
      return fail("Code session expired or unavailable. Request a new code.",409);
    }
    if (!await deps.verifyCode(user,input.code)) return fail("Unable to verify the code. Check your email or request a new code.",400);
    const receipt = await deps.confirm(user,input.challenge,days);
    if (!receipt) {
      const prior = await deps.getRequest(user.id);
      if (prior) return send({success:true,maxDays:days,request:publicRequest(prior)});
      return fail("Code session expired. Request a new code.",409);
    }
    return send({success:true,maxDays:days,request:publicRequest(receipt)},202);
  } catch {
    // Do not log tokens, code, email, or downstream error objects.
    return unavailable();
  }
}
GALLASPY_COMPONENT_1
cat > "$TMP/inquiry-route.ts" <<'GALLASPY_COMPONENT_2'
import {createClient} from '@supabase/supabase-js';
import {handleInquiry} from './inquiry-handler.mjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};

async function route(request:Request){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Independent flag; existing website form and live payment flags are untouched.
  const enabled=process.env.GALLASPY_NATIVE_CHAMPIONSHIP_INQUIRIES_ENABLED==='true';
  // Draft phase is strictly local Supabase; no hosted project can accept a submission.
  let local=false;
  try{const parsed=new URL(url||'');local=parsed.protocol==='http:'&&['127.0.0.1','localhost'].includes(parsed.hostname);}catch{}
  const configured=Boolean(url&&anon&&secret&&enabled&&local&&process.env.VERCEL!=='1');
  const admin=configured?createClient(url!,secret!,options):null;
  return handleInquiry(request,{
    async ready(){
      if(!admin)return false;
      const {data,error}=await admin.rpc('gallaspy_native_inquiry_ready');
      return !error&&data===true;
    },
    async authenticate(token:string){
      if(!configured)return null;
      const {data,error}=await createClient(url!,anon!,options).auth.getUser(token);
      return error?null:data.user;
    },
    async persist(userId:string,fingerprint:string,payload:Record<string,unknown>){
      if(!admin)throw new Error('Unavailable');
      const {data,error}=await admin.rpc('gallaspy_submit_native_inquiry',{
        p_user_id:userId,p_fingerprint:fingerprint,p_payload:payload,
      });
      if(error)throw new Error('Unavailable');
      return data;
    },
  });
}
export const GET=route;
export const POST=route;
GALLASPY_COMPONENT_2
cat > "$TMP/inquiry-handler.mjs" <<'GALLASPY_COMPONENT_3'
import {createHash} from 'node:crypto';

const eventCode='the-gallaspy-2027';
const packages=new Set(['presenting','championship','official_event','hole','junior_falcon','marketplace_vendor','custom']);
const fields={companyName:160,contactName:160,email:254,phone:32,website:300,industry:100,estimatedBudget:100,partnershipType:100,proposedActivation:1500,message:3000,sponsorshipInterest:60,preferredContactMethod:10};
const optional=new Set(['website','proposedActivation','message']);
const headers={'Cache-Control':'private, no-store, max-age=0'};
const json=(body,status=200)=>Response.json(body,{status,headers});
class RequestError extends Error {constructor(status){super('Invalid request');this.status=status}}

export function normalizeInquiry(body,verifiedEmail){
  if(!body||typeof body!=='object'||Array.isArray(body)||body.contactConsent!==true||
    Object.keys(body).some(k=>!Object.hasOwn(fields,k)&&k!=='contactConsent'))throw new RequestError(422);
  const values={};
  for(const [key,max] of Object.entries(fields)){
    const raw=body[key];
    if(typeof raw!=='string')throw new RequestError(422);
    const value=raw.trim();
    if(value.length>max||(!value&&!optional.has(key))||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value))throw new RequestError(422);
    values[key]=value;
  }
  values.email=values.email.toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||
    !/^[+()0-9.\s-]{7,32}$/.test(values.phone)||values.phone.replace(/\D/g,'').length<7||
    !packages.has(values.sponsorshipInterest)||!['email','phone'].includes(values.preferredContactMethod))throw new RequestError(422);
  if(values.email!==verifiedEmail.trim().toLowerCase())throw new RequestError(403);
  if(values.website){
    let u;try{u=new URL(values.website)}catch{throw new RequestError(422)}
    if(!['http:','https:'].includes(u.protocol)||!u.hostname.includes('.')||u.username||u.password)throw new RequestError(422);
  }
  return {...values,contactConsent:true};
}
async function readBody(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new RequestError(415);
  if(Number(request.headers.get('content-length')||0)>16000)throw new RequestError(413);
  if(!request.body)throw new RequestError(400);
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,raw='';
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>16000){await reader.cancel();throw new RequestError(413)}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    return JSON.parse(raw);
  }catch(e){if(e instanceof RequestError)throw e;throw new RequestError(400)}
  finally{reader.releaseLock()}
}
export function availability(available){return json({success:true,eventCode,contractVersion:1,authenticationRequired:true,available:available===true})}
export async function handleInquiry(request,deps){
  try {
    if(request.method==='GET')return availability(await deps.ready());
    if(request.method!=='POST')return json({success:false,error:'Method not allowed.'},405);
    if(!await deps.ready())return json({success:false,error:'Inquiry service unavailable.'},503);
    const token=request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if(!token||token.length>8192)return json({success:false,error:'Authentication required.'},401);
    const user=await deps.authenticate(token);
    if(!user)return json({success:false,error:'Authentication required.'},401);
    if(user.is_anonymous||!user.email_confirmed_at||!user.email||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id||''))return json({success:false,error:'Verified account required.'},403);
    const payload=normalizeInquiry(await readBody(request),user.email);
    // Canonical field order + verified identity; a retry after lost response returns the same reference.
    const fingerprint=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const saved=await deps.persist(user.id,fingerprint,payload);
    if(saved?.status==='limited')return json({success:false,error:'Submission limit reached.'},429);
    if(!['created','replayed'].includes(saved?.status)||!/^GAL27-[A-F0-9]{32}$/.test(saved?.applicationReference||''))throw new Error('Unverified storage result');
    return json({success:true,applicationReference:saved.applicationReference},saved.status==='created'?201:200);
  }catch(e){
    const status=e instanceof RequestError?e.status:503;
    return json({success:false,error:status===503?'Inquiry service unavailable.':'Review your inquiry or account details.'},status);
  }
}
GALLASPY_COMPONENT_3
cat > "$TMP/integration.mjs" <<'GALLASPY_COMPONENT_4'
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {appendFileSync} from 'node:fs';

const [mode,tag,mailPort]=process.argv.slice(2);
const origin='http://127.0.0.1:55321',mailOrigin='http://127.0.0.1:'+mailPort;
const fail=(m)=>{throw new Error(m)};
const check=(v,m)=>{if(!v)fail(m)};
const say=m=>console.log('PASS: '+m);
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
let admin,users=[];
const nativeFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>{
 const u=new URL(input instanceof Request?input.url:input);
 if(![origin,mailOrigin].includes(u.origin)||u.username||u.password)fail('Non-local network request blocked');
 return nativeFetch(input,{...init,redirect:'error',signal:AbortSignal.timeout(15000)});
};
async function mailSearch(email){
 const response=await fetch(mailOrigin+'/api/v1/search?query='+encodeURIComponent('to:'+email)+'&limit=10');
 check(response.ok,'Local captured-mail API unavailable');
 const body=await response.json();
 check(Array.isArray(body.messages),'Local captured-mail response format unsupported');
 return body.messages.filter(m=>Array.isArray(m.To)&&m.To.some(x=>x.Address?.toLowerCase()===email));
}
async function readOTP(email){
 for(let t=0;t<20;t++){
  const matches=await mailSearch(email);
  if(matches.length){
   const id=matches[0].ID;
   check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(id),'Unexpected captured-mail identifier');
   const response=await fetch(mailOrigin+'/api/v1/message/'+encodeURIComponent(id));
   check(response.ok,'Captured message not readable');
   const message=await response.json();
   // The native form accepts 6–8 digits, never magic-link/token hashes.
   const codeText=String(message.Text||'')+' '+String(message.HTML||'').replace(/<[^>]+>/g,' ');
   const cleaned=codeText.replace(/https?:\/\/[^\s<>]+/ig,' ');
   const codes=[...new Set(cleaned.match(/(?<![\w])\d{6,8}(?![\w])/g)||[])];
   if(codes.length===1)return codes[0];
   // This is the known default local magic-link template. Do not
   // extract a hash or silently treat it as a numeric email code.
   check(codes.length===0&&/https?:\/\/[^\s<>]+(?:token=|token_hash=|\/verify)/i.test(String(message.Text||'')+' '+String(message.HTML||'')),
     'Local authentication email format is not the confirmed default magic-link template');
   return null;
  }
  await wait(1000);
 }
 fail('No verification email arrived in the isolated mail catcher');
}
async function main(){
 check(['preflight','run'].includes(mode)&&/^[a-f0-9]{32}$/.test(tag)&&mailPort==='51697','Unexpected isolated test parameters');
 const pub=process.env.GALLASPY_V45_SUPABASE_PUBLIC_KEY;
 const secret=process.env.GALLASPY_V45_SUPABASE_SERVICE_KEY;
 check(process.env.GALLASPY_V45_MODE==='local'&&process.env.GALLASPY_V45_SUPABASE_URL===origin&&process.env.GALLASPY_V45_SQUARE_ENVIRONMENT==='sandbox'&&pub&&secret&&pub!==secret,'Expected private V4.5 local sandbox environment not available');
 // Import the real SDK only after installing the strict local fetch guard.
 const {createClient}=await import('@supabase/supabase-js');
 const publicClient=()=>createClient(origin,pub,opts);
 admin=createClient(origin,secret,opts);
 const event=await admin.from('championship_events').select('event_code,capacity,square_environment').eq('event_code','the-gallaspy-2027').single();
 check(!event.error&&event.data?.capacity===24&&event.data?.square_environment==='sandbox','Local API is not the existing synthetic championship database');
 if(mode==='preflight'){
  await mailSearch('intake-'+tag+'-a@example.test');
  say('Local Supabase service API and captured-mail API reachable; synthetic event verified');
  return;
 }
 let proved=false;
 for(let i=0;i<12;i++){
  const result=await admin.rpc('gallaspy_intake_qa_probe_v1');
  if(!result.error&&result.data===tag){proved=true;break}
  await wait(1000);
 }
 check(proved,'Local API did not expose the exact temporary database proof');
 say('REST API is connected to the exact verified local database');
 Object.assign(process.env,{
  NEXT_PUBLIC_SUPABASE_URL:origin,NEXT_PUBLIC_SUPABASE_ANON_KEY:pub,SUPABASE_SECRET_KEY:secret,
  GALLASPY_ACCOUNT_DELETION_ENABLED:'true',GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY:'true',
  GALLASPY_ACCOUNT_DELETION_MAX_DAYS:'7',GALLASPY_NATIVE_CHAMPIONSHIP_INQUIRIES_ENABLED:'true'
 });
 delete process.env.VERCEL; delete process.env.VERCEL_ENV;
 const deletion=await import('./deletion-route.ts'), inquiry=await import('./inquiry-route.ts');
 async function account(label){
  const email='intake-'+tag+'-'+label+'@example.test';
  const password=randomBytes(24).toString('base64url')+'A1!';
  const result=await admin.auth.admin.createUser({email,password,email_confirm:true});
  check(!result.error&&result.data.user?.id,'Unable to provision synthetic Auth identity');
  const u={id:result.data.user.id,email,client:publicClient()};
  users.push(u);
  check(/^[a-f0-9-]{36}$/i.test(u.id),'Unexpected synthetic identity');
  appendFileSync(new URL('./synthetic-ids.txt',import.meta.url),u.id+'\n',{mode:0o600});
  const signIn=await u.client.auth.signInWithPassword({email,password});
  check(!signIn.error&&signIn.data.session?.access_token&&signIn.data.user?.id===u.id,'Synthetic sign-in failed');
  u.token=signIn.data.session.access_token;
  return u;
 }
 const a=await account('a'),b=await account('b');
 say('Two synthetic accounts created and authenticated using real Supabase Auth');
 async function call(module,method,user,body,status,label){
  const response=await module[method](new Request('http://127.0.0.1:8090/api/test',{
   method,headers:{...(user?{authorization:'Bearer '+user.token}:{}),...(body?{'content-type':'application/json'}:{})},
   ...(body?{body:JSON.stringify(body)}:{})
  }));
  check(response.status===status,label+': expected '+status+', received '+response.status);
  return response.json();
 }
 const noAuth=await call(inquiry,'GET',null,null,200,'inquiry availability');
 check(noAuth.available===true,'Inquiry endpoint not ready');
 const payload={companyName:'Synthetic golf QA',contactName:'Test account',email:a.email,phone:'4045550100',website:'https://example.test',industry:'Golf',estimatedBudget:'Test only',partnershipType:'Test only',proposedActivation:'',message:'',sponsorshipInterest:'presenting',preferredContactMethod:'email',contactConsent:true};
 await call(inquiry,'POST',null,payload,401,'unauthenticated inquiry');
 await call(inquiry,'POST',b,payload,403,'wrong-account email');
 const r=await call(inquiry,'POST',a,payload,201,'new sponsor inquiry');
 const replay=await call(inquiry,'POST',a,payload,200,'inquiry replay');
 check(r.applicationReference===replay.applicationReference,'Inquiry replay changed reference');
 const vendor=await call(inquiry,'POST',a,{...payload,sponsorshipInterest:'marketplace_vendor'},201,'vendor inquiry');
 check(vendor.applicationReference!==r.applicationReference,'Vendor not given independent receipt');
 await call(inquiry,'POST',a,{...payload,message:'Third'},201,'third inquiry');
 await call(inquiry,'POST',a,{...payload,message:'Fourth'},429,'fourth inquiry rate limit');
 const direct=await a.client.from('gallaspy_sponsorship_inquiries').select('id');
 check(Boolean(direct.error),'Direct authenticated reading of inquiries not denied');
 const rpc=await a.client.rpc('gallaspy_native_inquiry_ready');
 check(Boolean(rpc.error),'Direct authenticated inquiry RPC not denied');
 const counts=await admin.from('gallaspy_sponsorship_inquiries').select('id',{count:'exact',head:true}).eq('native_user_id',a.id);
 check(!counts.error&&counts.count===3,'Unexpected inquiry row count');
 say('Real inquiry route: sponsor/vendor receipts, replay, ownership, rate limit and REST permissions verified');
 await call(deletion,'GET',null,null,401,'unauthenticated deletion');
 const pre=await call(deletion,'GET',a,null,200,'deletion status before request');
 check(pre.request===null,'Synthetic account already had a deletion request');
 const start=await call(deletion,'POST',a,{action:'start'},200,'start deletion/email code');
 check(start.challenge&&start.maxDays===7,'Deletion challenge or deadline missing');
 await call(deletion,'POST',a,{action:'start'},429,'challenge cooldown');
 let code=await readOTP(a.email);
 if(code===null){
  say('Real verification message captured in isolated local inbox; default link-only template confirmed');
  // Backend-only QA. The existing challenge is still bound to this
  // synthetic identity. Generate a real numeric Auth code separately,
  // not a production feature and not proof of numeric email delivery.
  const generated=await admin.auth.admin.generateLink({type:'magiclink',email:a.email});
  const otp=generated.data?.properties?.email_otp;
  check(!generated.error&&generated.data?.user?.id===a.id&&generated.data?.user?.email===a.email&&typeof otp==='string'&&/^\d{6,8}$/.test(otp),
   'Unable to generate a real numeric Auth code for exact synthetic identity');
  code=otp;
  console.log('LIMITATION: code obtained through isolated Auth admin API for backend QA only; numeric email delivery remains unverified');
 }else say('Real numeric OTP captured in isolated local email; code not displayed');
 await call(deletion,'POST',b,{action:'confirm',challenge:start.challenge,code},409,'wrong-account challenge');
 const bad=code===('0'.repeat(code.length))?'1'.repeat(code.length):'0'.repeat(code.length);
 await call(deletion,'POST',a,{action:'confirm',challenge:start.challenge,code:bad},400,'wrong OTP');
 const confirmed=await call(deletion,'POST',a,{action:'confirm',challenge:start.challenge,code},202,'confirm correct OTP');
 check(confirmed.request?.status==='requested'&&confirmed.maxDays===7,'Deletion receipt not queued');
 const get=await call(deletion,'GET',a,null,200,'deletion receipt status');
 check(get.request?.id===confirmed.request.id,'Deletion receipt changed');
 const again=await call(deletion,'POST',a,{action:'confirm',challenge:start.challenge,code},200,'deletion receipt replay');
 check(again.request?.id===confirmed.request.id,'Deletion receipt replay changed identifier');
 const other=await call(deletion,'GET',b,null,200,'other account deletion status');
 check(other.request===null,'Cross-account deletion status leaked');
 const denied=await a.client.from('gallaspy_account_deletion_requests').select('id');
 check(Boolean(denied.error),'Direct authenticated deletion access not denied');
 say('Real deletion route: numeric Auth code, wrong account/code rejected, seven-day receipt, replay and permissions verified');
 say('Both real route handlers passed against isolated Supabase Auth and PostgREST');
}
try{
 await main();
}catch(error){
 // Stop without printing SDK error objects, auth tokens, emails or OTPs. Assertion messages are authored above.
 const msg=error instanceof Error?error.message:'Unknown error';
 const allowed=/^(?:Non-local network request blocked|Local captured-mail|Unexpected captured-mail|Captured message|Local authentication email|Unable to generate a real numeric Auth code|No verification email|Unexpected isolated test|Expected private V4\.5|Local API|Unable to provision|Synthetic sign-in|inquiry availability|Inquiry endpoint|unauthenticated inquiry|wrong-account email|new sponsor inquiry|inquiry replay|Inquiry replay|vendor inquiry|Vendor not|third inquiry|fourth inquiry|Direct authenticated|Unexpected inquiry|unauthenticated deletion|deletion status before|Synthetic account already|start deletion|Deletion challenge|challenge cooldown|wrong-account challenge|wrong OTP|confirm correct OTP|Deletion receipt|deletion receipt|other account deletion|Cross-account deletion)/;
 console.error('STOP: '+(allowed.test(msg)?msg:'Unexpected local integration failure (details withheld)'));
 process.exitCode=1;
}finally{
 for(const u of users){
  try{
   const found=await admin.auth.admin.getUserById(u.id);
   check(!found.error&&found.data.user?.email===u.email&&u.email.startsWith('intake-'+tag+'-'),'Synthetic cleanup identity mismatch');
   const deleted=await admin.auth.admin.deleteUser(u.id);
   check(!deleted.error,'Synthetic cleanup failed');
  }catch{
   console.error('STOP: synthetic Auth cleanup incomplete; no real account touched');
   process.exitCode=1;
  }
 }
 if(users.length&&!process.exitCode)say('Only newly created synthetic Auth accounts removed');
}
GALLASPY_COMPONENT_4
NODE="$(command -v node)"
run_test() {
    env -i HOME="$HOME" PATH="$PATH" "$NODE" --env-file="$ENV_FILE" --experimental-strip-types "$TMP/integration.mjs" "$1" "$TAG" 51697
}
run_test preflight
echo "=== CREATING TEMPORARY INTAKE TEST SCHEMA (LOCAL ONLY) ==="
docker exec -i "$CONTAINER" psql -X -w -q -v ON_ERROR_STOP=1 -v "run_tag=$TAG" -v "proof_body=select '$TAG'::text" -U "$DB_ROLE" -d postgres <<'GALLASPY_SETUP'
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

do $$
begin
 if to_regprocedure('public.gallaspy_intake_qa_probe_v1()') is not null
 or to_regprocedure('public.gallaspy_reserve_deletion_challenge_v1(uuid,text)') is not null
 or to_regprocedure('public.gallaspy_take_deletion_attempt_v1(uuid,uuid,text)') is not null
 or to_regprocedure('public.gallaspy_confirm_deletion_request_v1(uuid,uuid,text,integer)') is not null
 or to_regprocedure('public.gallaspy_native_inquiry_ready()') is not null
 or to_regprocedure('public.gallaspy_submit_native_inquiry(uuid,text,jsonb)') is not null then
 raise exception 'STOP: one or more review routines already exist';
 end if;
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



create function public.gallaspy_intake_qa_probe_v1() returns text
 language sql stable security invoker set search_path='' as :'proof_body';
revoke all on function public.gallaspy_intake_qa_probe_v1() from public,anon,authenticated;
grant execute on function public.gallaspy_intake_qa_probe_v1() to service_role;
comment on function public.gallaspy_intake_qa_probe_v1() is :'run_tag';
comment on table public.gallaspy_account_deletion_requests is :'run_tag';
comment on table public.gallaspy_account_deletion_challenges is :'run_tag';
comment on table public.gallaspy_sponsorship_inquiries is :'run_tag';
notify pgrst,'reload schema';
commit;
GALLASPY_SETUP
CREATED=1
run_test run
echo "=== LOCAL INTAKE BACKEND CODE CHECKS PASSED ==="
echo "No actual payment or production change. Only local synthetic test accounts and mail were used."
echo "Numeric email delivery with the supported template, operator fulfillment, and production cutover remain separate gates."
