#!/usr/bin/env python3
"""Read-only release/storage inventory. No source, credentials or data exported."""
import json, os, pathlib, re, shlex, subprocess, sys
from urllib.parse import urlsplit

HOME=pathlib.Path.home()
MOBILE=HOME/'Developer/Gallaspy-Expo'
REPO=HOME/'the-gallaspy-country-club'
WEB=REPO/'gallaspy-website'
IOS=MOBILE/'ios'
SANDBOX=HOME/'Developer/gallaspy-championship-sandbox-v45'
DD=HOME/'Library/Developer/Xcode/DerivedData'
BACKUPS=HOME/'Desktop/GallaspyCodeBackups'

def call(args, cwd=None, timeout=120):
    try:
        p=subprocess.run([str(a) for a in args],cwd=cwd,text=True,capture_output=True,timeout=timeout)
        return p.returncode,p.stdout.strip()
    except (OSError,subprocess.TimeoutExpired,UnicodeError):
        return -1,""
def print_cmd(args, cwd=None, timeout=120):
    code, out=call(args,cwd,timeout)
    print(out if code==0 and out else "unavailable (read-only command did not complete)",flush=True)
def size(path):
    if not path.exists(): return 'not found'
    code,out=call(['du','-sh',path],timeout=180)
    return out.split()[0] if code==0 and out else 'size unavailable'
def display(path):
    try: return '~/'+str(path.relative_to(HOME))
    except ValueError: return str(path)
def describe(path,label=''):
    print(f'{size(path):>15}  {display(path)}'+(f' ({label})' if label else ''),flush=True)
def git_status(path):
    print('Project:',display(path),flush=True)
    if not path.is_dir():
        print('  NOT FOUND'); return
    code,root=call(['git','rev-parse','--show-toplevel'],path)
    if code:
        print('  Git: no repository detected'); return
    # Never print remote URL, tracked file contents, config values or change filenames.
    print('  Git root:',display(pathlib.Path(root)))
    code,head=call(['git','rev-parse','--short','HEAD'],path)
    print('  HEAD:',head if code==0 else 'no commit')
    code,branch=call(['git','branch','--show-current'],path)
    print('  Branch:',branch if code==0 and branch else 'detached or unknown')
    code,_=call(['git','config','--get','remote.origin.url'],path)
    print('  Origin configured:',code==0)
    code,changes=call(['git','status','--porcelain','--untracked-files=normal'],path,120)
    if code==0:
        items=changes.splitlines()
        print('  Untracked entries:',sum(x.startswith('??') for x in items))
        print('  Changed tracked entries:',sum(not x.startswith('??') for x in items))
    else: print('  Git changes: unavailable')
    for label, paths in [('Tracked source/native files',['src','app','assets','ios']),('Tracked generated dependencies (must not delete casually)',['node_modules','ios/Pods','.next'])]:
        code,out=call(['git','ls-files','-z','--',*paths],path)
        print('  '+label+':',len([x for x in out.split('\0') if x]) if code==0 else 'unknown')

def public_env(path):
    # Extract only expected PUBLIC endpoint origins. Never output keys, tokens,
    # auth credentials, env file content or full URLs containing paths/queries.
    if not path.is_file(): return
    print('  Config file present:',display(path))
    try: lines=path.read_text(errors='replace').splitlines()
    except OSError: return
    flags={'EXPO_PUBLIC_GALLASPY_V46_ENABLED','EXPO_PUBLIC_GALLASPY_V46B_CHECKOUT','EXPO_PUBLIC_GALLASPY_SANDBOX_CARD_ENTRY'}
    keys={'EXPO_PUBLIC_SUPABASE_URL','EXPO_PUBLIC_GALLASPY_API_URL'}
    for line in lines:
        match=re.match(r'^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$',line)
        if not match: continue
        k,v=match.groups()
        if k not in keys|flags: continue
        v=v.strip().strip('"\'')
        if k in flags:
            print('    '+k+': '+('true' if v=='true' else 'false/other'))
            continue
        try:
            parsed=urlsplit(v)
            host=parsed.hostname
            if not host or not re.fullmatch(r'[a-zA-Z0-9.:-]+',host) or parsed.username or parsed.password:
                raise ValueError()
            if parsed.scheme not in ('http','https'): raise ValueError()
            print('    '+k+': '+parsed.scheme+'://'+host)
        except ValueError: print('    '+k+': unrecognized (value withheld)')

print('=== GALLASPY RELEASE & STORAGE PREFLIGHT ===',flush=True)
print('Read-only inventory. No project files moved, modified, or deleted; no secrets printed.',flush=True)
print('\n=== FREE STORAGE ===',flush=True)
print_cmd(['df','-h',HOME])
print('\n=== PROJECT ROOTS / ESTIMATED ALLOCATED SIZES ===',flush=True)
for p,label in [(MOBILE,'CURRENT native app'),(REPO,'CURRENT website/backend and development history'),(SANDBOX,'isolated TEST Supabase config'),(BACKUPS,'local recovery copies — preserve'),(HOME/'Library/Developer/Xcode/Archives','signed archives — preserve')]:
    describe(p,label)
print('\n=== LARGE COMPONENTS (NOT A DELETION LIST) ===',flush=True)
for p,label in [(MOBILE/'node_modules','npm deps; may contain patches'),(IOS/'Pods','native deps; preserve repaired Square state'),(IOS/'build','generated iOS output'),(MOBILE/'.expo','local development state'),(REPO/'node_modules','root npm deps'),(WEB/'node_modules','website npm deps'),(WEB/'.next','website build/cache'),(DD,'all Xcode derived data')]:
    describe(p,label)
print('\n=== GALLASPY DERIVED DATA ===',flush=True)
if DD.is_dir():
    for p in sorted(DD.iterdir()):
        if 'gallaspy' in p.name.lower(): describe(p,'potential rebuildable cache after backup')
print('\n=== OTHER GALLASPY-NAMED FOLDERS (PRESERVE UNTIL REVIEWED) ===',flush=True)
known={MOBILE.resolve(),REPO.resolve(),SANDBOX.resolve(),BACKUPS.resolve()}
for parent in [HOME,HOME/'Developer',HOME/'Desktop',HOME/'Documents',HOME/'Downloads']:
    if not parent.is_dir(): continue
    try:
        for p in sorted(parent.iterdir()):
            if p.is_dir() and 'gallaspy' in p.name.lower() and not p.name.startswith('.') and p.resolve() not in known:
                describe(p)
    except (OSError,RuntimeError): print('Some directory entries could not be read.')
print('\n=== SOURCE CONTROL (COUNTS ONLY) ===',flush=True)
for p in (MOBILE,REPO,WEB): git_status(p)
print('\n=== BUILD INPUTS & RECOVERY ===',flush=True)
for p in [MOBILE/'package.json',MOBILE/'package-lock.json',MOBILE/'app.json',MOBILE/'app.config.js',MOBILE/'app.config.ts',MOBILE/'eas.json',MOBILE/'patches',
          IOS/'Podfile',IOS/'Podfile.lock',IOS/'TheGallaspyGolfClub.xcodeproj/project.pbxproj',IOS/'TheGallaspyGolfClub.xcworkspace',IOS/'Pods/Manifest.lock',
          WEB/'package.json',WEB/'package-lock.json',REPO/'package-lock.json']:
    if p.exists(): print('  Present:',display(p))
pbx=IOS/'TheGallaspyGolfClub.xcodeproj/project.pbxproj'
if pbx.is_file():
    try:
        code=pbx.read_text(errors='replace')
        print('  Square repair indicators in Xcode project:',
           ', '.join(x for x in ['CorePaymentCard','ThreeDS_SDK','GALLASPY PASS'] if x in code) or 'not detected; inspect recovery scripts before reinstall')
    except OSError: print('  Xcode project not readable')
print('\n=== ENVIRONMENT INVENTORY (PUBLIC ORIGINS ONLY) ===',flush=True)
for root in (MOBILE,WEB):
    print('Project:',display(root))
    for name in ['.env','.env.local','.env.production','.env.production.local','.env.development','.env.development.local']:
        public_env(root/name)
for p in (HOME/'.gallaspy-v45-sandbox.env', HOME/'.gallaspy-v46b-client.env'):
    if p.is_file(): print('  Private/local config exists:',display(p),'(contents withheld)')
print('\n=== TOOLCHAIN ===',flush=True)
for cmd in (['node','--version'],['npm','--version'],['xcodebuild','-version'],['xcrun','--sdk','iphoneos','--show-sdk-version']):
    print_cmd(cmd,timeout=30)
print('\n=== RELEASE BUILD CONFIGURATION (NO BUILD) ===',flush=True)
ws=IOS/'TheGallaspyGolfClub.xcworkspace'
if ws.is_dir():
    code,out=call(['xcodebuild','-workspace',ws,'-scheme','TheGallaspyGolfClub','-configuration','Release',
                   '-destination','generic/platform=iOS','-showBuildSettings','-json'],MOBILE,180)
    try:
        data=json.loads(out) if code==0 else []
        targets=[x for x in data if x.get('target')=='TheGallaspyGolfClub']
        if not targets: raise ValueError()
        for item in targets:
            settings=item.get('buildSettings',{})
            for key in ['PRODUCT_BUNDLE_IDENTIFIER','MARKETING_VERSION','CURRENT_PROJECT_VERSION','CODE_SIGN_STYLE','DEVELOPMENT_TEAM','IPHONEOS_DEPLOYMENT_TARGET','SDK_NAME']:
                value=settings.get(key,'not set')
                print('  '+key+':',value if isinstance(value,(str,int)) else 'not set')
    except (ValueError,TypeError,AttributeError): print('  Release settings unavailable; open the workspace in Xcode.')
else: print('  Native workspace not found at expected path.')
print('\n=== DOCKER STORAGE (READ-ONLY) ===',flush=True)
print_cmd(['docker','system','df'],timeout=25)
print('\n=== END PREFLIGHT ===',flush=True)
print('STOP before deleting, moving, pruning, resetting or regenerating directories. Review this inventory first.',flush=True)
