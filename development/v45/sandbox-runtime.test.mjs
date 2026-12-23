import test from 'node:test';
import assert from 'node:assert/strict';
import {readSandboxConfig,makeSandboxRoutes} from './sandbox-runtime.mjs';
const env={
 NODE_ENV:'development', GALLASPY_V45_ENABLED:'1',GALLASPY_V45_MODE:'local',
 GALLASPY_V45_SUPABASE_URL:'http://127.0.0.1:54321',GALLASPY_V45_SUPABASE_SERVICE_KEY:'fake-secret-key',
 GALLASPY_V45_SUPABASE_PUBLIC_KEY:'fake-publishable',GALLASPY_V45_SQUARE_ENVIRONMENT:'sandbox',
 GALLASPY_V45_SQUARE_TOKEN:'fake-sandbox-token',GALLASPY_V45_SQUARE_LOCATION:'test-location',
 GALLASPY_V45_API_ORIGIN:'http://127.0.0.1:8090',
};
test('dedicated namespace and explicit local loopback accepted',()=>assert.equal(readSandboxConfig(env).mode,'local'));
test('production mode, existing projects, URL redirection and key ambiguity all fail closed',()=>{
 for(const changes of [
  {NODE_ENV:'production'}, {GALLASPY_V45_ENABLED:'0'}, {GALLASPY_V45_SQUARE_ENVIRONMENT:'production'},
  {GALLASPY_V45_MODE:'hosted',GALLASPY_V45_SUPABASE_URL:'https://thongxydgabymmriuwke.supabase.co',GALLASPY_V45_EXPECTED_PROJECT_REF:'thongxydgabymmriuwke'},
  {GALLASPY_V45_MODE:'hosted',GALLASPY_V45_SUPABASE_URL:'https://jyjxrnvnakxdrnqnwkjp.supabase.co',GALLASPY_V45_EXPECTED_PROJECT_REF:'jyjxrnvnakxdrnqnwkjp'},
  {GALLASPY_V45_SUPABASE_URL:'http://192.168.1.81:54321'}, {GALLASPY_V45_SUPABASE_URL:'http://127.0.0.1:54321/auth/v1'},
  {GALLASPY_V45_API_ORIGIN:'https://thegallaspy.com'},
  {GALLASPY_V45_SUPABASE_PUBLIC_KEY:env.GALLASPY_V45_SUPABASE_SERVICE_KEY},
 ])assert.throws(()=>readSandboxConfig({...env,...changes}));
});
test('hosted environment requires independent exact project ref',()=>{
 const ref='abcdefghijklmnopqrst';
 assert.equal(readSandboxConfig({...env,GALLASPY_V45_MODE:'hosted',GALLASPY_V45_SUPABASE_URL:'https://'+ref+'.supabase.co',
   GALLASPY_V45_EXPECTED_PROJECT_REF:ref}).mode,'hosted');
 assert.throws(()=>readSandboxConfig({...env,GALLASPY_V45_MODE:'hosted',GALLASPY_V45_SUPABASE_URL:'https://'+ref+'.supabase.co'}));
});
function req(extra={}) {
 return new Request('http://127.0.0.1:8090/api/invitational/sandbox/quote',
   {headers:{host:'127.0.0.1:8090','x-gallaspy-sandbox':'v45',...extra}});
}
test('header, loopback host, action and channel are enforced before creating a database client',async()=>{
 let clients=0;
 const call=makeSandboxRoutes({env,createClient(){clients++;return {}}});
 for(const [request,ctx] of [
  [req({host:'thegallaspy.com'}),{channel:'website',action:'quote'}],
  [req({'x-gallaspy-sandbox':'no'}),{channel:'website',action:'quote'}],
  [req({origin:'https://third-party.example'}),{channel:'website',action:'quote'}],
  [req(),{channel:'website',action:'reconcileFromSquare'}],
  [req(),{channel:'unknown',action:'quote'}],
 ])assert.equal((await call(request,ctx)).status,404);
 assert.equal(clients,0);
});
test('real route construction forwards only dedicated isolated client; both channels share quote contract',async()=>{
 const clients=[];
 const call=makeSandboxRoutes({env,createClient(url,key,options){
  clients.push({url,key,options});
  return {async rpc(name,args){
   assert.equal(name,'gallaspy_v44c_quote');assert.equal(args.p_event,'the-gallaspy-2027');
   return {data:{eventCode:'the-gallaspy-2027',registrationEnabled:true},error:null};
  }};
 }});
 for(const channel of ['website','native']){
  const result=await call(req(),{channel,action:'quote'});
  assert.equal(result.status,200);
  assert.equal((await result.json()).registrationEnabled,true);
 }
 assert.ok(clients.every(c=>c.url===env.GALLASPY_V45_SUPABASE_URL&&c.key===env.GALLASPY_V45_SUPABASE_SERVICE_KEY&&c.options.auth.persistSession===false));
});
