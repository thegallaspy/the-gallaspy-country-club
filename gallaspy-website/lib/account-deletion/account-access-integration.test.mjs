import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {decideAccountAccess} from './access-decision.mjs';

const id='11111111-1111-4111-8111-111111111111';
const url='https://gallaspy.example.test';
const enabled={GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'true'};
const routePaths=[
 ['player GET','app/api/mobile/player/route.ts','GET'],
 ['player POST','app/api/mobile/player/route.ts','POST'],
 ['membership','app/api/mobile/membership/route.ts','GET'],
 ['admin','app/api/mobile/admin/access/route.ts','GET'],
 ['AI Caddie','app/api/mobile/ai-caddie/route.ts','POST'],
 ['scorecards','lib/scorecards/server.ts','authenticate']
];
const state={};
const testEnv={NEXT_PUBLIC_SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_ANON_KEY:'fake-anon',SUPABASE_SERVICE_ROLE_KEY:'fake-service',OPENAI_API_KEY:'not-a-real-key'};
const key='__gallaspyCutoffIntegrationTest';
globalThis[key]={
 env:testEnv,
 createClient:(_url,_key,_options)=>({
   auth:{getUser:async token=>{state.calls.push('auth');return {data:{user:token==='valid'?{id,email:'golfer@example.test',email_confirmed_at:'2026-12-01'}:null},error:token==='valid'?null:{message:'invalid'}}}},
   from:()=>{state.calls.push('protected-read');throw new Error('synthetic downstream stop')},
   rpc:()=>{state.calls.push('protected-rpc');throw new Error('synthetic downstream stop')}
 }),
 checkAccountAccess:async (actor,authUrl)=>{
   state.calls.push('cutoff');
   assert.equal(actor,id);assert.equal(authUrl,url);
   return decideAccountAccess(enabled,actor,async()=>state.lookup);
 },
 getGallaspyAIProvider:()=>{state.calls.push('ai-provider');throw new Error('synthetic downstream stop')},
 getGallaspyProviderAdvice:()=>{state.calls.push('ai-provider');throw new Error('synthetic downstream stop')}
};
async function loadRoute(path) {
 let source=readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 // Keep the route body intact; replace only framework/network imports and environment.
 source=source.replace(/import\s*\{\s*checkAccountAccess\s*\}\s*from\s*["'][^"']+["'];/, 'const {checkAccountAccess}=fixture;')
 .replace(/import\s*\{\s*NextRequest,\s*NextResponse\s*\}\s*from\s*["']next\/server["'];/,'const NextResponse=Response; type NextRequest=Request;')
 .replace(/import\s*\{\s*createClient\s*\}\s*from\s*["']@supabase\/supabase-js["'];/,'const {createClient}=fixture;')
 .replace(/import\s*\{\s*getGallaspyAIProvider,\s*getGallaspyProviderAdvice,?\s*\}\s*from\s*["'][^"']+["'];/,'const {getGallaspyAIProvider,getGallaspyProviderAdvice}=fixture;')
 .replace(/import type \{ ScorecardErrorCode \} from "\.\/contracts";/,'type ScorecardErrorCode=string;')
 .replace(/process\.env/g,'fixture.env');
 assert.ok(!/^import\s/m.test(source),'Unhandled import in '+path);
 const js=stripTypeScriptTypes('const fixture=globalThis.'+key+';\n'+source,{mode:'transform'});
 return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
}
function request(method,token='valid'){
 return new Request(url+'/test',{method:method==='authenticate'?'GET':method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})});
}
async function status(handler,method,token) {
 try{return (await handler(request(method,token))).status;}
 catch(error){if(method==='authenticate'&&typeof error.status==='number')return error.status;throw error;}
}
for(const [name,path,method] of routePaths){
 test(name+': cutoff precedes protected work; rejection and unavailable fail closed',async()=>{
   const handler=(await loadRoute(path))[method];
   state.calls=[];state.lookup={data:false,error:null};
   assert.equal(await status(handler,method),403);
   assert.deepEqual(state.calls,['auth','cutoff']);
   state.calls=[];state.lookup={data:null,error:{message:'unavailable'}};
   assert.equal(await status(handler,method),503);
   assert.deepEqual(state.calls,['auth','cutoff']);
   state.calls=[];
   assert.equal(await status(handler,method,'invalid'),401);
   assert.deepEqual(state.calls,['auth']);
 });
}
test('AI Caddie still validates ordinary requests after a live active-account decision',async()=>{
 const handler=(await loadRoute('app/api/mobile/ai-caddie/route.ts')).POST;
 state.calls=[];state.lookup={data:true,error:null};
 assert.equal(await status(handler,'POST'),400);
 assert.deepEqual(state.calls,['auth','cutoff']);
});
