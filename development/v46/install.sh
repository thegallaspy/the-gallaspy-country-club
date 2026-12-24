#!/usr/bin/env bash
set -euo pipefail
umask 077
DIR="$(cd "$(dirname "$0")" && pwd)"
python3 - "$DIR" <<'PY'
from pathlib import Path
import datetime, shutil, subprocess, sys

source=Path(sys.argv[1])
home=Path.home()
expo=home/'Developer'/'Gallaspy-Expo'
portal=expo/'src/features/clubhouse/ChampionshipPortal.tsx'
lib=home/'the-gallaspy-country-club/gallaspy-website/lib/championship-v45'
tsc=expo/'node_modules/.bin/tsc'
if not portal.is_file() or not tsc.is_file() or not (lib/'sandbox-runtime.mjs').is_file():
    raise SystemExit('STOP: Expected local Expo project and installed V4.5 API not found')
if '55321' not in (lib/'sandbox-runtime.mjs').read_text():
    raise SystemExit('STOP: V4.5 local port isolation was not verified')
items=[(source/'ChampionshipRegistrationSandbox.tsx',portal.parent/'ChampionshipRegistrationSandbox.tsx'),
       (source/'championshipSandboxClient.ts',portal.parent/'championshipSandboxClient.ts'),
       (source/'gateway.mjs',lib/'gateway-v46.mjs'),
       (source/'gateway-core.mjs',lib/'gateway-core.mjs')]
for src,dst in items:
    if not src.is_file() or dst.exists():
        raise SystemExit('STOP: Missing source or existing destination: '+dst.name)
original=portal.read_bytes()
text=original.decode('utf-8')
anchor="import {ChampionshipInquiry} from './ChampionshipInquiry';"
notice="""              {notice(
                'In-app registration and payment are '+
                'not available yet. The prices shown '+
                'are the advertised registration schedule, '+
                'not a payment authorization or confirmed entry.'
              )}"""
replacement="""              {championshipSandboxEnabled ? (
                <ChampionshipRegistrationSandbox/>
              ) : notice(
                'In-app registration and payment are '+
                'not available yet. The prices shown '+
                'are the advertised registration schedule, '+
                'not a payment authorization or confirmed entry.'
              )}"""
if text.count(anchor)!=1 or text.count(notice)!=1 or 'ChampionshipRegistrationSandbox' in text:
    raise SystemExit('STOP: Portal differs from the approved native preflight; no files changed')
updated=text.replace(anchor,anchor+"\nimport {ChampionshipRegistrationSandbox,championshipSandboxEnabled} from './ChampionshipRegistrationSandbox';",1).replace(notice,replacement,1)
print('=== ORIGINAL EXPO TYPESCRIPT CHECK ===',flush=True)
if subprocess.run([str(tsc),'--noEmit'],cwd=expo).returncode:
    raise SystemExit('STOP: Existing Expo baseline failed; no files changed')
backup=home/'Desktop'/'GallaspyCodeBackups'/('V46-Native-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))
backup.mkdir(parents=True,exist_ok=False)
shutil.copy2(portal,backup/portal.name)
created=[]
try:
    for src,dst in items:
        with dst.open('xb') as f:
            f.write(src.read_bytes())
        created.append((src,dst))
    portal.write_text(updated)
    print('=== UPDATED EXPO TYPESCRIPT CHECK ===',flush=True)
    if subprocess.run([str(tsc),'--noEmit'],cwd=expo).returncode:
        raise RuntimeError('Updated Expo TypeScript check failed')
except BaseException as exc:
    if portal.read_text()==updated:
        portal.write_bytes(original)
    for src,dst in created:
        if dst.read_bytes()==src.read_bytes():
            dst.unlink()
    print('STOP: installation rolled back; original portal backed up at '+str(backup),flush=True)
    raise SystemExit(1)
print('PASS: Expo TypeScript check')
print('PASS: Developer-only registration screen installed in TGC I Portal / Players')
print('PASS: Private test bridge installed; payment route NOT enabled')
print('PASS: Membership, real authentication, native iOS build, existing payment routes and production configuration unchanged')
print('Backup: '+str(backup))
PY
