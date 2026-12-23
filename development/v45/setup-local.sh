#!/usr/bin/env bash
set -euo pipefail
umask 077
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
BASE="$ROOT/development/v44c"
WORK="$HOME/Developer/gallaspy-championship-sandbox-v45"
ENV_FILE="$HOME/.gallaspy-v45-sandbox.env"

for tool in supabase docker python3 node; do
  command -v "$tool" >/dev/null 2>&1 || { echo "STOP: $tool is not installed"; exit 1; }
done
if ! docker info >/dev/null 2>&1; then
  echo "STOP: Start Docker Desktop and wait until its engine is running."; exit 1
fi
DOCKER_ENDPOINT="$(docker context inspect --format '{{.Endpoints.docker.Host}}')"
case "$DOCKER_ENDPOINT" in unix://*) ;; *) echo "STOP: Docker context is not local"; exit 1;; esac
case "${DOCKER_HOST:-unix://local}" in unix://*) ;; *) echo "STOP: DOCKER_HOST is not local"; exit 1;; esac
if [ -e "$WORK" ] || [ -e "$ENV_FILE" ]; then
  echo "STOP: Existing local V4.5 workspace or private configuration found. Do not overwrite it."
  exit 1
fi
for file in "$BASE/isolated-baseline.sql" "$BASE/foundation.sql"; do
  [ -f "$file" ] || { echo "STOP: validated V4.4C files missing"; exit 1; }
done
for port in 54321 54322 54323 54324 54325 54326 54327 54328 54329 8090; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "STOP: TCP port $port is already in use. Leave the existing service running; inspect before proceeding."
    exit 1
  fi
done
echo "=== LOCAL TOOL VERSIONS ==="
supabase --version
docker --version
node --version
df -h "$HOME"
supabase migration new --help >/dev/null
supabase start --help >/dev/null
supabase status --help >/dev/null

mkdir -p "$HOME/Developer"
mkdir -m 700 "$WORK"
cd "$WORK"
touch .gallaspy-v45-isolated-local
supabase init
supabase migration new gallaspy_v45_synthetic_baseline
BASE_MIG="$(find supabase/migrations -maxdepth 1 -name '*_gallaspy_v45_synthetic_baseline.sql')"
[ -f "$BASE_MIG" ]
cp "$BASE/isolated-baseline.sql" "$BASE_MIG"
sleep 1
supabase migration new gallaspy_v45_championship_foundation
FOUNDATION_MIG="$(find supabase/migrations -maxdepth 1 -name '*_gallaspy_v45_championship_foundation.sql')"
[ -f "$FOUNDATION_MIG" ]
cp "$BASE/foundation.sql" "$FOUNDATION_MIG"

echo "=== STARTING ISOLATED SUPABASE ==="
echo "First run downloads Docker images; this may take several minutes."
echo "Private startup log is retained locally; do not share its contents because it may include local keys."
if ! supabase start --exclude realtime,storage-api,imgproxy,studio,edge-runtime,logflare,vector,supavisor > "$WORK/start.log" 2>&1; then
  echo "STOP: Local Supabase startup failed. Private log: $WORK/start.log"
  exit 1
fi
supabase status -o env > "$WORK/status.env" 2> "$WORK/status-error.log"

# Keep credentials out of stdout and git. Supabase may return either the
# newer publishable/secret keys or legacy anon/service-role keys.
python3 - "$WORK/status.env" "$ENV_FILE" <<'PY'
import os, shlex, sys
from pathlib import Path
from urllib.parse import urlsplit
src, target = map(Path, sys.argv[1:])
values={}
for line in src.read_text().splitlines():
    if "=" not in line or line.lstrip().startswith("#"): continue
    key, raw = line.split("=",1)
    try: parts=shlex.split(raw)
    except ValueError: continue
    if len(parts)==1: values[key.strip()]=parts[0]
url=urlsplit(values.get("API_URL",""))
if url.scheme!="http" or url.hostname not in ("127.0.0.1","localhost") or url.port!=54321 or url.path not in ("","/"):
    raise SystemExit("STOP: Supabase API is not the expected local loopback")
public=values.get("PUBLISHABLE_KEY") or values.get("ANON_KEY")
secret=values.get("SECRET_KEY") or values.get("SERVICE_ROLE_KEY")
if not public or not secret or public==secret:
    raise SystemExit("STOP: Local Supabase keys not found")
config={
    "NODE_ENV":"development",
    "GALLASPY_V45_ENABLED":"1",
    "GALLASPY_V45_MODE":"local",
    "GALLASPY_V45_SUPABASE_URL":"http://127.0.0.1:54321",
    "GALLASPY_V45_SUPABASE_PUBLIC_KEY":public,
    "GALLASPY_V45_SUPABASE_SERVICE_KEY":secret,
    "GALLASPY_V45_SQUARE_ENVIRONMENT":"sandbox",
    "GALLASPY_V45_SQUARE_TOKEN":"",
    "GALLASPY_V45_SQUARE_LOCATION":"",
    "GALLASPY_V45_API_ORIGIN":"http://127.0.0.1:8090",
}
# O_EXCL avoids overwriting previously configured credentials.
fd=os.open(target,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
with os.fdopen(fd,"w") as f:
    for key,value in config.items():
        if '\n' in value or '\r' in value or '"' in value: raise SystemExit("STOP: unexpected config value")
        f.write(f'{key}="{value}"\n')
print("PASS: local Supabase configuration saved privately (no keys displayed)")
PY
echo "PASS: V4.5 local sandbox running"
echo "PASS: No hosted Supabase connection or production configuration changed"
echo "NEXT: Configure Square Sandbox credentials with configure-square.sh"
