// V4.5A: local-development sandbox bridge only. Never import into a client.
import { createChampionshipService } from './registration-service.mjs';
import { createHandler } from './http-adapter.mjs';
import { createHash } from 'node:crypto';

const PROTECTED_PROJECTS = ['thongxydgabymmriuwke', 'jyjxrnvnakxdrnqnwkjp'];
const ACTIONS = new Set(['quote','reserve','pay','status','claimable','claim']);
const CHANNELS = new Set(['native','website']);
const testError = () => new Error('championship_sandbox_disabled');
const nonempty = v => typeof v === 'string' && v.trim() !== '';
export function readSandboxConfig(env) {
  if (env.NODE_ENV !== 'development' || env.GALLASPY_V45_ENABLED !== '1' ||
      env.GALLASPY_V45_SQUARE_ENVIRONMENT !== 'sandbox') throw testError();
  const mode = env.GALLASPY_V45_MODE;
  let url;
  try { url=new URL(env.GALLASPY_V45_SUPABASE_URL); } catch { throw testError(); }
  if (url.username || url.password || url.pathname!=='/' || url.search || url.hash ||
      PROTECTED_PROJECTS.some(ref=>url.hostname.includes(ref))) throw testError();
  if (mode==='local') {
    if (url.origin!=='http://127.0.0.1:54321') throw testError();
  } else if (mode==='hosted') {
    if (url.protocol!=='https:' || url.port || !/^[a-z]{20}\.supabase\.co$/.test(url.hostname))
      throw testError();
    // Explicit independently named expected test project, never auto-select.
    if (url.hostname !== env.GALLASPY_V45_EXPECTED_PROJECT_REF+'.supabase.co') throw testError();
  } else throw testError();
  const serviceKey=env.GALLASPY_V45_SUPABASE_SERVICE_KEY;
  const publicKey=env.GALLASPY_V45_SUPABASE_PUBLIC_KEY;
  const squareToken=env.GALLASPY_V45_SQUARE_TOKEN;
  const squareLocation=env.GALLASPY_V45_SQUARE_LOCATION;
  if (![serviceKey,publicKey,squareToken,squareLocation].every(nonempty) || serviceKey===publicKey)
    throw testError();
  const origin=env.GALLASPY_V45_API_ORIGIN;
  // Initial server smoke: loopback only. Native LAN access is a later explicit step.
  if (origin !== 'http://127.0.0.1:8090') throw testError();
  return {mode,url:url.origin,serviceKey,publicKey,squareToken,squareLocation,origin};
}
export function buildSandboxService(createClient,config) {
  const auth={persistSession:false,autoRefreshToken:false,detectSessionInUrl:false};
  const db=createClient(config.url,config.serviceKey,{auth,global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store'})}});
  const service=createChampionshipService({db,env:{
    SUPABASE_URL:config.url,
    GALLASPY_CHAMPIONSHIP_TEST_SUPABASE_URL:config.url,
    GALLASPY_CHAMPIONSHIP_TEST_MODE:config.mode,
    GALLASPY_CHAMPIONSHIP_SANDBOX_ENABLED:'1',
    SQUARE_ENVIRONMENT:'sandbox',
    SQUARE_ACCESS_TOKEN:config.squareToken,
    SQUARE_LOCATION_ID:config.squareLocation,
  }});
  return {service,db};
}
function json(body,status) {
  return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
// A development-only in-process request quota. It does not replace production
// distributed abuse controls. Hash bearer values; don't retain or log raw tokens.
const buckets=new Map();
function rateLimit(request,action,now=Date.now()) {
  const auth=request.headers.get('authorization')??'anonymous';
  const key=createHash('sha256').update(auth).digest('hex');
  for (const [k,v] of buckets) if (v.end<=now) buckets.delete(k);
  if(buckets.size>=250 && !buckets.has(key)) return false;
  let b=buckets.get(key);
  if(!b){b={end:now+60000,total:0,pay:0};buckets.set(key,b);}
  if(b.total>=60 || (action==='pay'&&b.pay>=6))return false;
  b.total++;if(action==='pay')b.pay++;
  return true;
}
export function makeSandboxRoutes({createClient,env=process.env}) {
  return async function route(request,{channel,action}) {
    if(!CHANNELS.has(channel)||!ACTIONS.has(action))return json({error:'not_found'},404);
    try {
      const config=readSandboxConfig(env);
      const url=new URL(request.url);
      const host=request.headers.get('host');
      // Next may normalize request.url to localhost; bind to the explicit dev
      // Host header and reject requests with a mismatched incoming Origin.
      if(host!=='127.0.0.1:8090' || !['127.0.0.1','localhost'].includes(url.hostname) ||
          request.headers.get('x-gallaspy-sandbox')!=='v45' ||
          (request.headers.has('origin')&&request.headers.get('origin')!==config.origin))
        return json({error:'not_found'},404);
      if(!rateLimit(request,action))return json({error:'sandbox_rate_limit'},429);
      const {service}=buildSandboxService(createClient,config);
      return await createHandler(service,{channel,action})(request);
    } catch { return json({error:'championship_sandbox_disabled'},404); }
  };
}
