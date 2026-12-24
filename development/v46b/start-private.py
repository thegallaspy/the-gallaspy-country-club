#!/usr/bin/env python3
"""Start a single dedicated test-only gateway + private Tailscale Serve session.
No real payment, production deployment, public Funnel, or trust-store edits.
"""
import json, os, pathlib, re, shutil, subprocess, sys, time, signal, socket, threading

home=pathlib.Path.home()
website=home/'the-gallaspy-country-club/gallaspy-website'
envfile=home/'.gallaspy-v45-sandbox.env'
metrofile=home/'.gallaspy-v46b-client.env'
tail=shutil.which('tailscale') or '/Applications/Tailscale.app/Contents/MacOS/Tailscale'
environ=dict(os.environ,TAILSCALE_BE_CLI='1')
def stop(message):
    raise SystemExit('STOP: '+message)
def command(*args):
    try:
        return subprocess.run([tail,*args],env=environ,check=True,capture_output=True,text=True,timeout=12).stdout
    except Exception:
        stop('Tailscale CLI unavailable or not connected. Open Tailscale on both devices first.')
def output_json(*args):
    try: return json.loads(command(*args) or '{}')
    except ValueError: stop('Could not verify Tailscale state.')
if not envfile.is_file() or not (website/'lib/championship-v45/gateway-v46b.mjs').is_file():
    stop('Install V4.6B and ensure the isolated V4.5 sandbox environment exists first.')
status=output_json('status','--json')
if status.get('BackendState')!='Running' or not status.get('Self',{}).get('Online'):
    stop('Connect the Mac to Tailscale.')
selfinfo=status['Self']; users=status.get('User',{})
selfuser=str(selfinfo.get('UserID'))
login=users.get(selfuser,{}).get('LoginName')
host=selfinfo.get('DNSName','').rstrip('.')
if not isinstance(login,str) or not login or not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.ts\.net',host):
    stop('MagicDNS or the same-account Tailscale login is not ready.')
peers=[p for p in (status.get('Peer') or {}).values() if p.get('Online') and str(p.get('UserID'))==selfuser and p.get('TailscaleIPs') and not p.get('Tags')]
if not peers: stop('No online same-account device. Connect the iPhone to the same Tailscale account.')
print('Choose the test iPhone from these online devices (do not paste device details into chat):')
for i,p in enumerate(peers,1): print(f"{i}. {p.get('HostName','Device')} ({p.get('OS','unknown')})")
try:
    index=int(input('iPhone number: '))-1
    if index<0 or index>=len(peers): raise ValueError()
    peer=peers[index]
    if str(peer.get('OS','')).lower()!='ios': stop('Choose the iPhone/iOS peer only.')
except (ValueError,IndexError): stop('Invalid iPhone choice.')
ips=','.join(peer['TailscaleIPs'])
# Check the whole Serve configuration for existing uses of this port. Never reset
# or replace existing routes or Funnel configuration.
cfg=output_json('serve','status','--json') or {}
if re.search(r'(?:"8443"|:8443")',json.dumps(cfg)): stop('Port 8443 already has a Serve/Funnel configuration; leave it unchanged.')
with socket.socket(socket.AF_INET,socket.SOCK_STREAM) as probe:
    try: probe.bind(('127.0.0.1',8092))
    except OSError: stop('Port 8092 is already in use; no service was exposed.')
origin='https://'+host+':8443'
print('The private hostname will be '+origin+'.')
print('HTTPS certificate issuance can record this hostname publicly; the endpoint remains private.')
print('Use a neutral Tailscale machine name before continuing if the current name is sensitive.')
if input('Continue with private HTTPS test [yes/no]? ').strip().lower()!='yes': stop('User canceled.')
app_id=input('Square SANDBOX application ID (public sandbox-sq0idb-..., same app as V4.5 token): ').strip()
if not re.fullmatch(r'sandbox-sq0idb-[A-Za-z0-9_-]+',app_id):
    stop('Not a Square sandbox application ID. Do not enter access tokens.')
# Only public app configuration, not the server key, identity, or pair.
if metrofile.exists(): stop('Previous V4.6B client config exists. Stop its test session before starting another.')
environ.update(GALLASPY_V46B_HTTPS_ORIGIN=origin,GALLASPY_V46B_TAILNET_LOGIN=login,
               GALLASPY_V46B_PEER_IPS=ips,GALLASPY_V46B_SQUARE_APPLICATION_ID=app_id,GALLASPY_V46B_CHECKOUT='1')
environ.pop('NODE_OPTIONS',None)
proc=None
config_created=False
try:
    with metrofile.open('x') as f:
        config_created=True
        os.chmod(metrofile,0o600)
        f.write('EXPO_PUBLIC_GALLASPY_V46B_HTTPS_ORIGIN='+origin+'\n')
        f.write('EXPO_PUBLIC_SQUARE_SANDBOX_APPLICATION_ID='+app_id+'\n')
    proc=subprocess.Popen(['node','--env-file='+str(envfile),'lib/championship-v45/gateway-v46b.mjs','--private-https'],
                          cwd=website,env=environ,stdout=subprocess.PIPE,text=True,bufsize=1)
    ready=threading.Event()
    def forward_gateway():
        for line in proc.stdout:
            print(line,end='',flush=True)
            if line.strip()=='Loopback listener: 127.0.0.1:8092': ready.set()
    threading.Thread(target=forward_gateway,daemon=True).start()
    limit=time.monotonic()+80
    while not ready.wait(.2):
        if proc.poll() is not None or time.monotonic()>=limit: stop('Verified local gateway did not start; Serve was not enabled.')
    if proc.poll() is not None: stop('Verified local gateway exited; Serve was not enabled.')
    print('Starting private Serve on 8443. If asked, approve HTTPS only after reviewing the hostname.')
    print('Never select Funnel. Leave this Terminal open. Do not paste the pairing code into chat.',flush=True)
    # Foreground configuration auto-removes when Serve exits; separate process
    # group lets us interrupt only our own proxy and bridge, not other servers.
    serve=subprocess.Popen([tail,'serve','--https=8443','http://127.0.0.1:8092'],env=environ)
    try:
        deadline=time.monotonic()+45*60
        while serve.poll() is None and proc.poll() is None and time.monotonic()<deadline:
            time.sleep(.5)
    finally:
        if serve.poll() is None:
            serve.send_signal(signal.SIGINT)
            try: serve.wait(timeout=8)
            except subprocess.TimeoutExpired: serve.terminate()
except KeyboardInterrupt:
    pass
finally:
    if proc and proc.poll() is None:
        proc.terminate()
        try: proc.wait(timeout=8)
        except subprocess.TimeoutExpired: proc.kill()
    if config_created: metrofile.unlink(missing_ok=True)
    print('Private test session stopped. Unpaid holds expire normally; unresolved payments require verification.')
