// Explicit HTTPS-only, local synthetic Square sandbox checkout. No real accounts.
import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {readSandboxConfig,buildSandboxService} from './sandbox-runtime.mjs';
import {makeBridge,BridgeError,POLICIES,verifyQuote} from './gateway-core-v46b.mjs';
import {checkTransportConfig,authorizedIngress} from './transport-v46b.mjs';

const port=8092, bind='127.0.0.1';
let transport;
try{
  if(process.argv.slice(2).join(' ')!=='--private-https')throw new Error();
  transport=checkTransportConfig(process.env);
}catch{
  console.error('STOP: Explicit private HTTPS sandbox configuration required');process.exit(1);
}
const pair=randomBytes(16).toString('hex');
const expires=Date.now()+45*60*1000;
const authOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const personas=new Map();
const generic=(code,status)=>new BridgeError(code,status);
let quota={until:0,count:0};
function samePair(value){
  return typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)&&
    timingSafeEqual(Buffer.from(value),Buffer.from(pair));
}
function json(res,status,body){
  res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(body));
}
async function readBody(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw generic('json_required',415);
  let size=0,chunks=[];
  for await(const chunk of req){
    size+=chunk.length;if(size>8192)throw generic('request_too_large',413);chunks.push(chunk);
  }
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw generic('invalid_json',400);}
  if(!body||typeof body!=='object'||Array.isArray(body))throw generic('invalid_json',400);
  return body;
}
async function main(){
  const cfg=readSandboxConfig(process.env);
  if(cfg.mode!=='local'||cfg.url!=='http://127.0.0.1:55321'||cfg.origin!=='http://127.0.0.1:8090')
    throw generic('local_config_required',503);
  const {db}=buildSandboxService(createClient,cfg);
  const {data:event,error}=await db.from('championship_events').select('capacity,registration_enabled,square_environment,square_location_id,policy_versions')
   .eq('event_code','the-gallaspy-2027').single();
  if(error||event?.capacity!==24||event.registration_enabled!==true||event.square_environment!=='sandbox'||
   event.square_location_id!==cfg.squareLocation||!Object.entries(POLICIES).every(([k,v])=>event.policy_versions?.[k]===v))
    throw generic('synthetic_event_required',503);
  const legacy=await db.from('invitational_registrations').select('id',{count:'exact',head:true}).is('championship_operation_id',null);
  if(legacy.error||legacy.count!==0)throw generic('unexpected_legacy_data',503);
  // Only this exact local native API route is reachable. No upstream chosen by phone.
  async function upstream(slot,action,body){
    if(!['quote','reserve','status','claimable','pay','claim'].includes(action))throw generic('not_found',404);
    const token=slot===null?null:personas.get(slot)?.access;
    if(action!=='quote'&&!token)throw generic('test_identity_required',401);
    let res,data;
    try{
      res=await fetch(cfg.origin+'/api/mobile/championship/sandbox/'+action,{
        method:action==='quote'?'GET':'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(35000),
        headers:{'x-gallaspy-sandbox':'v45',accept:'application/json',...(token?{authorization:'Bearer '+token}:{}),
        ...(action==='quote'?{}:{'content-type':'application/json'})},
        ...(action==='quote'?{}:{body:JSON.stringify(body??{})})
      });
      data=await res.json();
    }catch{throw generic('local_api_unreachable',503);}
    if(!res.ok&&!(res.status===409&&['expired','failed'].includes(data?.state)))
      throw generic(typeof data?.error==='string'&&/^[a-z_]{1,60}$/.test(data.error)?data.error:'local_api_failed',res.status);
    return data;
  }
  verifyQuote(await upstream(null,'quote'));
  const tag=randomBytes(6).toString('hex');
  const profiles=[];
  for(let slot=1;slot<=5;slot++){
    const email='v46-'+tag+'-golfer-'+slot+'@example.test';
    const password=randomBytes(24).toString('base64url')+'A1!';
    const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});
    if(error||!data.user)throw generic('synthetic_identity_creation_failed',503);
    const client=createClient(cfg.url,cfg.publicKey,authOptions);
    const signed=await client.auth.signInWithPassword({email,password});
    if(signed.error||!signed.data.session?.access_token||signed.data.user?.id!==data.user.id)
      throw generic('synthetic_identity_signin_failed',503);
    personas.set(slot,{access:signed.data.session.access_token});
    profiles.push({slot,email,firstName:'Synthetic',lastName:'Golfer '+slot});
  }
  const handle=makeBridge({profiles,upstream,checkout:true,applicationId:transport.applicationId});
  const server=http.createServer(async(req,res)=>{
    try{
      // Trust only the local HTTPS Serve proxy and its verified user identity.
      if(!authorizedIngress(req,transport))return json(res,404,{error:'not_found'});
      if(Date.now()>=expires)return json(res,401,{error:'test_session_expired'});
      if(Date.now()>=quota.until)quota={until:Date.now()+60000,count:0};
      if(++quota.count>60)return json(res,429,{error:'test_rate_limit'});
      if(!samePair(req.headers['x-gallaspy-v46-pair']))return json(res,401,{error:'pairing_required'});
      const match=/^\/v46b\/(bootstrap|quote|reserve|resume|state|claimable|pay|claim)$/.exec(req.url||'');
      if(!match)return json(res,404,{error:'not_found'});
      const body=await readBody(req);
      const result=await handle(match[1],Number(req.headers['x-gallaspy-v46-persona']),body);
      json(res,200,result);
    }catch(e){
      if(!res.headersSent)json(res,e instanceof BridgeError?e.status:503,{error:e instanceof BridgeError?e.code:'bridge_unavailable'});
    }
  });
  server.requestTimeout=45000;server.headersTimeout=10000;
  server.on('error',()=>{console.error('STOP: Unable to bind the private test bridge');process.exitCode=1;});
  server.listen(port,bind,()=>{
    console.log('PASS: Five verified synthetic Supabase identities; real accounts unchanged');
    console.log('PASS: Native upstream verified; sandbox payment only through authenticated HTTPS Serve');
    console.log('Loopback listener: 127.0.0.1:'+port);
    console.log('Private HTTPS URL: '+transport.origin);
    console.log('Pairing code (enter only on test device; never paste into chat): '+pair);
    console.log('Ready for 45 minutes; Ctrl+C stops the bridge.');
  });
  const stop=()=>server.close();
  const timer=setTimeout(stop,Math.max(0,expires-Date.now()));timer.unref();
  process.on('SIGINT',stop);process.on('SIGTERM',stop);
}
main().catch(e=>{console.error('STOP: '+(e instanceof BridgeError?e.code:'private_bridge_startup_failed'));process.exitCode=1;});
