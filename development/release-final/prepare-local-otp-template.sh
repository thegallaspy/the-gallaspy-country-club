#!/usr/bin/env bash
set -euo pipefail
umask 077
WORK="$HOME/Developer/gallaspy-championship-sandbox-v45"
cd "$WORK"
test -f .gallaspy-v45-isolated-local || { echo "STOP: isolated sandbox marker missing"; exit 1; }
test "$(docker context inspect --format '{{.Endpoints.docker.Host}}' | cut -d: -f1)" = unix || { echo "STOP: Docker context not local"; exit 1; }
case "${DOCKER_HOST:-unix://local}" in unix://*) ;; *) echo "STOP: DOCKER_HOST not local"; exit 1;; esac
python3 - "$WORK" <<'PY'
from pathlib import Path
import re,json,os,sys,datetime,copy,tempfile
root=Path(sys.argv[1])
p=root/'supabase/config.jsonc'
def stop(m): raise SystemExit('STOP: '+m)
if not p.is_file() or p.is_symlink() or (p.parent/'config.json').exists(): stop('expected isolated JSONC configuration only')
base=p.read_text(encoding='utf-8-sig')
pattern=r'"(?:\\.|[^"\\])*"|//[^\r\n]*|/\*[\s\S]*?\*/'
text=re.sub(pattern,lambda m:m.group(0) if m.group(0).startswith('"') else ' ',base)
text=re.sub(r'"(?:\\.|[^"\\])*"|,\s*(?=[}\]])',lambda m:m.group(0) if m.group(0).startswith('"') else '',text)
def pairs(items):
 d={}
 for k,v in items:
  if k in d: stop('duplicate configuration key')
  d[k]=v
 return d
try: original=json.loads(text,object_pairs_hook=pairs)
except ValueError: stop('configuration parse failed')
if original.get('project_id')!='gallaspy-championship-sandbox-v45' or original.get('api',{}).get('port')!=55321 or original.get('db',{}).get('port')!=55322: stop('project or local ports do not match approved sandbox')
cfg=copy.deepcopy(original)
auth=cfg.get('auth')
if not isinstance(auth,dict): stop('missing Auth configuration')
email=auth.get('email')
if not isinstance(email,dict): stop('missing email configuration')
templates=email.setdefault('template',{})
if not isinstance(templates,dict): stop('invalid template configuration')
prior=templates.get('magic_link',{})
if not isinstance(prior,dict): stop('invalid magic link settings')
path='./supabase/templates/gallaspy-intake-local-otp.html'
html='''<!doctype html>
<html lang="en">
<body>
  <h2>The Gallaspy Golf Club</h2>
  <p>Local development verification only.</p>
  <p>Your verification code is:</p>
  <p><strong>{{ .Token }}</strong></p>
  <p>You can also <a href="{{ .ConfirmationURL }}">continue with your secure sign-in link</a>.</p>
  <p>If you did not request this, ignore this message. Do not share your code.</p>
</body>
</html>
'''
dest=root/'supabase/templates/gallaspy-intake-local-otp.html'
if dest.exists() and (not dest.is_file() or dest.is_symlink() or dest.read_text()!=html): stop('existing template differs; no overwrite')
if dest.parent.exists() and (not dest.parent.is_dir() or dest.parent.is_symlink()): stop('template directory is not an ordinary local folder')
new=copy.deepcopy(prior)
new['content_path']=path
new.setdefault('subject','Gallaspy local test verification')
templates['magic_link']=new
if cfg==original and dest.exists():
 print('PASS: local OTP template already prepared');sys.exit(0)
# Keep original file, including comments, in a private local backup.
backup=root/('.gallaspy-local-otp-backup-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
backup.mkdir(mode=0o700)
with (backup/'config.jsonc').open('xb') as f: f.write(p.read_bytes())
os.chmod(backup/'config.jsonc',0o600)
dest.parent.mkdir(mode=0o700,exist_ok=True)
if not dest.exists():
 with dest.open('x') as f:f.write(html)
# Only the magic-link template entry changed semantically.
fd,temp=tempfile.mkstemp(prefix='.config-gallaspy-',dir=p.parent)
try:
 with os.fdopen(fd,'w') as f:
  json.dump(cfg,f,indent=2,ensure_ascii=False);f.write('\n')
 os.replace(temp,p)
except BaseException:
 if os.path.exists(temp):os.unlink(temp)
 raise
print('PASS: backed up original configuration:',backup)
print('PASS: local magic-link template now includes numeric OTP and existing sign-in link')
print('PASS: API/DB ports, project identity and all other settings preserved; changes are not active until local restart')
PY

echo "=== EXISTING SUPABASE CLI LOCATIONS ==="
if command -v supabase >/dev/null 2>&1; then command -v supabase; supabase --version; fi
for base in "$HOME/.local/bin" "$HOME/bin" "$HOME/.supabase/bin" "/usr/local/bin" "/opt/homebrew/bin" "$HOME/Gallaspy-Release-Vault/Projects/the-gallaspy-country-club/node_modules/.bin" "$HOME/Gallaspy-Release-Vault/Projects/the-gallaspy-country-club/gallaspy-website/node_modules/.bin"; do
 if [ -x "$base/supabase" ]; then printf '%s\n' "$base/supabase"; fi
done
if [ -d "$HOME/.npm/_npx" ]; then
 find "$HOME/.npm/_npx" -maxdepth 6 \( -type f -o -type l \) -name supabase -print 2>/dev/null | head -25 || true
fi
if [ -d "$HOME/.nvm/versions/node" ]; then
 find "$HOME/.nvm/versions/node" -maxdepth 3 \( -type f -o -type l \) -name supabase -print 2>/dev/null | head -15 || true
fi
echo "=== LOCAL LISTENER PROCESSES ==="
for pid in $(lsof -t -nP -iTCP:55321 -sTCP:LISTEN 2>/dev/null | sort -u); do
 ps -p "$pid" -o pid=,comm=
 lsof -a -p "$pid" -d txt -Fn 2>/dev/null | grep '^n.*[Ss]upabase' | head -5 || true
done
echo "PASS: no services restarted; local production-independent configuration prepared"
