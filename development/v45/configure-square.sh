#!/usr/bin/env bash
set -euo pipefail
umask 077
ENV_FILE="$HOME/.gallaspy-v45-sandbox.env"
[ -f "$ENV_FILE" ] || { echo "STOP: Run setup-local.sh first"; exit 1; }
echo "Use ONLY the Square Sandbox access token and sandbox location ID."
echo "Do not enter production credentials or paste any credentials into chat."
read -r -s -p "Sandbox access token: " TOKEN; echo
read -r -s -p "Sandbox location ID: " LOCATION; echo
[ -n "$TOKEN" ] && [ -n "$LOCATION" ] || { echo "STOP: credentials incomplete"; exit 1; }
V45_TOKEN="$TOKEN" V45_LOCATION="$LOCATION" python3 - "$ENV_FILE" <<'PY'
import json, os, re, sys, urllib.request, urllib.error
from pathlib import Path
p=Path(sys.argv[1])
s=p.read_text()
if 'GALLASPY_V45_MODE="local"' not in s or 'GALLASPY_V45_SUPABASE_URL="http://127.0.0.1:54321"' not in s:
    raise SystemExit("STOP: Not the expected private local sandbox file")
t=os.environ["V45_TOKEN"].strip()
loc=os.environ["V45_LOCATION"].strip()
if any(x in t+loc for x in ('\n','\r','"')): raise SystemExit("STOP: Invalid credential characters")
req=urllib.request.Request("https://connect.squareupsandbox.com/v2/locations",
    headers={"Authorization":"Bearer "+t,"Square-Version":"2026-07-15","Accept":"application/json"})
try:
    with urllib.request.urlopen(req, timeout=15) as response:
        data=json.load(response)
except Exception:
    raise SystemExit("STOP: Square Sandbox credential validation failed; no credentials changed")
if not any(x.get("id")==loc for x in data.get("locations",[])):
    raise SystemExit("STOP: Location does not belong to this Sandbox token")
for key,value in {"GALLASPY_V45_SQUARE_TOKEN":t,"GALLASPY_V45_SQUARE_LOCATION":loc}.items():
    s,n=re.subn(r"(?m)^"+key+r"=.*$",lambda _:key+'="'+value+'"',s)
    if n!=1: raise SystemExit("STOP: Unexpected private configuration")
tmp=p.with_name(p.name+".new")
fd=os.open(tmp,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
with os.fdopen(fd,"w") as f: f.write(s)
os.replace(tmp,p)
print("PASS: Square Sandbox access validated by a read-only location request")
print("PASS: Credentials saved privately. No payments submitted.")
PY
unset TOKEN LOCATION
