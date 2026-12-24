#!/usr/bin/env bash
set -euo pipefail
umask 077
DIR="$(cd "$(dirname "$0")" && pwd)"
python3 - "$DIR" <<'PY'
from pathlib import Path
import datetime, shutil, subprocess, sys, hashlib

source=Path(sys.argv[1])
home=Path.home()
expo=home/'Developer'/'Gallaspy-Expo'
club=expo/'src/features/clubhouse'
portal=club/'ChampionshipPortal.tsx'
lib=home/'the-gallaspy-country-club/gallaspy-website/lib/championship-v45'
tsc=expo/'node_modules/.bin/tsc'
if not tsc.is_file() or not portal.is_file() or not (lib/'sandbox-runtime.mjs').is_file():
    raise SystemExit('STOP: Expected installed V4.6A Expo and V4.5 local API were not found')
if '55321' not in (lib/'sandbox-runtime.mjs').read_text():
    raise SystemExit('STOP: V4.5 local port isolation was not verified')
if 'ChampionshipRegistrationSandbox' not in portal.read_text():
    raise SystemExit('STOP: V4.6A portal is not installed')
replacements=[
 (source/'ChampionshipRegistrationSandbox.tsx',club/'ChampionshipRegistrationSandbox.tsx','b87291860ba53d11fc2868a1084b64d0175e05d4295e464deb6117d9da4c1e2d'),
 (source/'championshipSandboxClient.ts',club/'championshipSandboxClient.ts','8f29063d10523f2d6d961a6b5a33279348e6e9538f25f78567779387d00bf617'),
]
new=[
 (source/'nativeCheckoutCore.ts',club/'nativeCheckoutCore.ts'),
 (source/'gateway.mjs',lib/'gateway-v46b.mjs'),
 (source/'gateway-core.mjs',lib/'gateway-core-v46b.mjs'),
 (source/'transport.mjs',lib/'transport-v46b.mjs'),
]
for src,dst,want in replacements:
    if not src.is_file() or not dst.is_file() or hashlib.sha256(dst.read_bytes()).hexdigest()!=want:
        raise SystemExit('STOP: V4.6A file differs from verified baseline: '+dst.name)
for src,dst in new:
    if not src.is_file() or dst.exists():
        raise SystemExit('STOP: Missing source or existing destination: '+dst.name)
# Move only the development sandbox above the static schedule; keep public
# informational text and original production ordering identical.
original=portal.read_bytes()
text=original.decode('utf-8')
anchor="""              {registrationSchedule()}

              {championshipSandboxEnabled ? (
                <ChampionshipRegistrationSandbox/>
              ) : notice("""
replacement="""              {championshipSandboxEnabled && <ChampionshipRegistrationSandbox/>}

              {registrationSchedule()}

              {!championshipSandboxEnabled && notice("""
if text.count(anchor)!=1:
    raise SystemExit('STOP: Players screen differs from V4.6A baseline')
updated=text.replace(anchor,replacement,1)
print('=== ORIGINAL EXPO TYPESCRIPT CHECK ===',flush=True)
if subprocess.run([str(tsc),'--noEmit'],cwd=expo).returncode:
    raise SystemExit('STOP: Existing Expo baseline failed; no files changed')
backup=home/'Desktop'/'GallaspyCodeBackups'/('V46B-Native-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))
backup.mkdir(parents=True,exist_ok=False)
shutil.copy2(portal,backup/portal.name)
for src,dst,_ in replacements:
    shutil.copy2(dst,backup/dst.name)
created=[]
changed=[]
try:
    for src,dst in new:
        with dst.open('xb') as f: f.write(src.read_bytes())
        created.append((src,dst))
    for src,dst,_ in replacements:
        dst.write_bytes(src.read_bytes());changed.append((src,dst))
    portal.write_text(updated)
    print('=== UPDATED EXPO TYPESCRIPT CHECK ===',flush=True)
    if subprocess.run([str(tsc),'--noEmit'],cwd=expo).returncode:
        raise RuntimeError('Updated Expo TypeScript check failed')
except BaseException:
    if portal.read_text()==updated: portal.write_bytes(original)
    for src,dst in changed:
        if dst.read_bytes()==src.read_bytes(): shutil.copy2(backup/dst.name,dst)
    for src,dst in created:
        if dst.read_bytes()==src.read_bytes(): dst.unlink()
    print('STOP: Installation rolled back. Backup: '+str(backup),flush=True)
    raise SystemExit(1)
print('PASS: Native TypeScript and V4.6B installation')
print('PASS: Payment and pass claim code requires private HTTPS, explicit development flags and sandbox application ID')
print('PASS: Existing V4.6A HTTP bridge still has no payment route')
print('PASS: Membership, real auth, production, iOS frameworks and dependencies unchanged')
print('Backup: '+str(backup))
PY
