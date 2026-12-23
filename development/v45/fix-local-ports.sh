#!/usr/bin/env bash
set -euo pipefail
# Fix the local port collision without touching any existing Docker container.
python3 - <<'PY'
from pathlib import Path
import hashlib, re, shutil, datetime

root=Path.home()/'the-gallaspy-country-club'
source=root/'development/v45'
installed=root/'gallaspy-website/lib/championship-v45'
work=Path.home()/'Developer/gallaspy-championship-sandbox-v45'
env=Path.home()/'.gallaspy-v45-sandbox.env'
if work.exists() or env.exists():
    raise SystemExit("STOP: Isolated workspace already exists; inspect before patching")
expected={'registration-service.mjs': '581d243eb05a5b189eebe1c6e1c336194bf89507fe862634061f83c990779889', 'sandbox-runtime.mjs': '4fc9210c286d67457481a951b09dbb2324b69d63523cfbf0e6331a59eefd0207', 'sandbox-runtime.test.mjs': 'f050c10733db3de219a5729860ed56635415a54a9050ec523823bc296a202afb', 'setup-local.sh': 'c69ca24053b618945fa4021f80df5cef1b29b149537510fa35c723d91607ec06', 'configure-square.sh': 'd4ff67def0d09c8e85d06abba6c2b310ea87b23ceedc7a1fd8faeb3b17ca46a7'}
items=[(source/name,name) for name in expected]
items += [(installed/name,name) for name in ('registration-service.mjs','sandbox-runtime.mjs')]
for path,name in items:
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=expected[name]:
        raise SystemExit("STOP: File differs from the known V4.5A baseline: "+str(path))

config_patch = r"""
# Supabase CLI 3.4+ uses JSONC. Older versions may use TOML/JSON.
# Edit only this newly created, unlinked project config.
python3 - "$WORK" <<'PYPORTS'
from pathlib import Path
import re, sys
home=Path(sys.argv[1])/'supabase'
configs=[p for p in (home/'config.jsonc',home/'config.json',home/'config.toml') if p.is_file()]
if len(configs)!=1:
    raise SystemExit("STOP: Expected one new Supabase config file")
p=configs[0]; original=p.read_text()
changed=re.sub(r'(?<![0-9])5432([0-9])(?![0-9])',r'5532\1',original)
if changed==original or '55321' not in changed or '55322' not in changed:
    raise SystemExit("STOP: Could not verify explicit API and DB port settings")
# Ensure the new disposable database uses the same PostgreSQL major version
# as the validated foundation. Change only an explicit version setting.
changed=re.sub(r'("major_version"\s*:\s*|(?m:^\s*major_version\s*=\s*))\d+',r'\g<1>17',changed)
p.write_text(changed)
print("PASS: New local config uses isolated 55320–55329 port range")
PYPORTS
supabase config validate --help >/dev/null
supabase config validate
"""
prepared=[]
for path,name in items:
    old=path.read_text()
    new=re.sub(r'(?<![0-9])5432([0-9])(?![0-9])',r'5532\1',old)
    if name=='setup-local.sh':
        new=new.replace('for port in 55321','for port in 55320 55321')
        anchor='supabase init\n'
        if new.count(anchor)!=1: raise SystemExit("STOP: setup anchor missing")
        new=new.replace(anchor,anchor+config_patch)
    if old==new: raise SystemExit("STOP: Unexpected unchanged file "+str(path))
    prepared.append((path,new))
stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
backup=Path.home()/'Desktop'/'GallaspyCodeBackups'/('V45-Port-Isolation-'+stamp)
backup.mkdir(parents=True,exist_ok=False)
for path,new in prepared:
    target=backup/path.relative_to(root)
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(path,target)
for path,new in prepared:
    path.write_text(new)
print("PASS: Original V4.5A files backed up")
print("PASS: Local championship API now targets 127.0.0.1:55321")
print("PASS: No Docker service stopped and no existing Supabase project modified")
print("Backup:",backup)
PY
ROOT="$HOME/the-gallaspy-country-club"
bash -n "$ROOT/development/v45/setup-local.sh"
bash -n "$ROOT/development/v45/configure-square.sh"
node --test "$ROOT/development/v45/"*.test.mjs
