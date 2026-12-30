import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {commerceCutoffMode,accountCheckoutDenied} from './commerce-access.mjs';

const url='https://gallaspy.example.test';
const user='11111111-1111-4111-8111-111111111111';
const token='a'.repeat(64);
const baseEnv={NEXT_PUBLIC_SUPABASE_URL:url,SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:'fake-service',SQUARE_ACCESS_TOKEN:'fake-square',SQUARE_LOCATION_ID:'fake-location',SQUARE_ENVIRONMENT:'sandbox',GALLASPY_REWARDS_CHECKOUT_ENABLED:'true'};
const enabled={...baseEnv,GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'true'};
const invalid={...enabled,SUPABASE_URL:'https://wrong.example.test'};
const item={slug:'fixture-polo',size:'M',quantity:1};
const payment={sourceId:'fake-card-token',nativeCheckoutToken:token,items:[item],firstName:'Synthetic',lastName:'Golfer',email:'fixture@example.test',phone:'5550000000',shippingAddress1:'Synthetic test address',shippingCity:'Test',shippingState:'GA',shippingPostalCode:'00000',acceptedTerms:true};
const state={env:enabled,calls:[],result:{data:[{claimed:false,attempt_id:null,claim_status:'account_closed'}],error:null}};
const key='__gallaspyCommerceCutoffFixture';
globalThis[key]={
 state,commerceCutoffMode,accountCheckoutDenied,
 PRODUCT_CATALOG:{'fixture-polo':{name:'Fixture polo',category:'test',color:'green',mark:'test',image:'test',sizes:['M'],priceCents:1000}},
 createClient:()=>({
   rpc:async (name,args)=>{state.calls.push({name,args});return state.result},
   from:()=>{state.calls.push({name:'legacy-read'});return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{items:[item],expires_at:new Date(Date.now()+60000).toISOString(),consumed_at:null,payment_state:'ready'},error:null})})})}}
 }),
 createSessionClient:async()=>({auth:{getUser:async()=>({data:{user:{id:user,email_confirmed_at:'2026-12-01'}},error:null})}}),
 getFalconSocietyCookieName:()=>{throw Error('should not read Falcon session')},
 verifyFalconSocietySession:()=>{throw Error('should not use Falcon session')},
 network:async()=>{state.calls.push({name:'network'});throw Error('Protected test may not contact providers')}
};
async function loadRoute(path){
 let s=readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 s=s.replace(/import \{ commerceCutoffMode(?:, accountCheckoutDenied)? \} from "[^"]+";/,'const {commerceCutoffMode,accountCheckoutDenied}=fixture;')
 .replace(/import \{ PRODUCT_CATALOG \} from "[^"]+";/,'const {PRODUCT_CATALOG}=fixture;')
 .replace(/import \{ NextRequest, NextResponse \} from "next\/server";/,'type NextRequest=Request & {nextUrl:URL,cookies:any}; const NextResponse=Response;')
 .replace(/import \{ createClient \} from "@supabase\/supabase-js";/,'const {createClient}=fixture;')
 .replace(/import \{ Resend \} from "resend";/,'class Resend { constructor(){throw Error("No mail during test")} }')
 .replace(/import \{ createClient as createSessionClient \} from "[^"]+";/,'const {createSessionClient}=fixture;')
 .replace(/import \{\s*getFalconSocietyCookieName,\s*verifyFalconSocietySession,\s*\} from "[^"]+";/,'const {getFalconSocietyCookieName,verifyFalconSocietySession}=fixture;')
 .replace(/process\.env/g,'fixture.state.env')
 .replace(/\bfetch\(/g,'fixture.network(');
 assert.ok(!/^import (?!\{ createHash(?:, randomUUID)? \} from "crypto";)/m.test(s),'Unexpected import');
 return import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes('const fixture=globalThis.'+key+';\n'+s,{mode:'transform'})).toString('base64'));
}
const post=(body)=>{const r=new Request(url+'/checkout',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(body)});r.nextUrl=new URL(r.url);r.cookies={get:()=>null};return r};
const pay=async()=> (await loadRoute('app/api/apparel/payment/route.ts')).POST;
const redeem=async()=> (await loadRoute('app/api/apparel/native-checkout/redeem/route.ts')).POST;
const reset=(env=enabled,result={data:[{claimed:false,attempt_id:null,claim_status:'account_closed'}],error:null})=>{state.env=env;state.result=result;state.calls=[];};
test('feature stays disabled by default; inconsistent/foreign project denies protected channels; guests unchanged',()=>{
 assert.equal(commerceCutoffMode(baseEnv,url,true),'disabled');
 assert.equal(commerceCutoffMode(enabled,url,true),'enforce');
 assert.equal(commerceCutoffMode(enabled,'https://wrong.example.test',true),'invalid');
 assert.equal(commerceCutoffMode({...baseEnv,GALLASPY_ACCOUNT_DELETION_ENABLED:'true'},url,true),'invalid');
 assert.equal(commerceCutoffMode(invalid,invalid.SUPABASE_URL,false),'disabled');
 assert.equal(accountCheckoutDenied({claimed:true,claim_status:'account_closed'}),false);
});
test('native payment uses atomic guarded RPC and does not call Square when owner denied',async()=>{
 reset();const r=await (await pay())(post(payment));
 assert.equal(r.status,403);assert.equal((await r.json()).code,'ACCOUNT_ACCESS_DENIED');
 assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_prepare_native_apparel_payment_v1']);
 assert.notEqual(state.calls[0].args.p_token_hash,token);
});
test('missing guard rejects without fallback or a provider call',async()=>{
 reset(enabled,{data:null,error:{message:'fixture RPC missing'}});
 const r=await (await pay())(post(payment));assert.equal(r.status,503);
 assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_prepare_native_apparel_payment_v1']);
});
test('foreign project rejects before any payment preparation',async()=>{
 reset(invalid);const r=await (await pay())(post(payment));
 assert.equal(r.status,503);assert.deepEqual(state.calls,[]);
});
test('disabled mode retains existing native prepare RPC',async()=>{
 reset(baseEnv,{data:[{claimed:false,claim_status:'expired'}],error:null});
 const r=await (await pay())(post(payment));assert.equal(r.status,409);
 assert.deepEqual(state.calls.map(x=>x.name),['prepare_native_apparel_payment']);
});
test('public website guest checkout unchanged even if cutoff configuration is inconsistent',async()=>{
 reset(invalid,{data:[{claimed:false,claim_status:'already_submitted'}],error:null});
 const r=await (await pay())(post({...payment,nativeCheckoutToken:undefined,websiteCheckoutId:user}));assert.equal(r.status,409);
 assert.deepEqual(state.calls.map(x=>x.name),['prepare_website_apparel_payment']);
});
test('native rewards guards with token-bound identity, not caller-supplied UUID',async()=>{
 reset();const r=await (await pay())(post({...payment,rewardsPoints:500,expectedTotalCents:1395,userId:'wrong'}));
 assert.equal(r.status,403);assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_prepare_rewards_apparel_payment_v1']);
 assert.equal(state.calls[0].args.p_user_id,null);
});
test('website rewards uses verified Auth UUID and guarded preparation',async()=>{
 reset();const r=await (await pay())(post({...payment,nativeCheckoutToken:undefined,websiteCheckoutId:user,rewardsPoints:500,expectedTotalCents:1395,userId:'wrong'}));
 assert.equal(r.status,403);assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_prepare_rewards_apparel_payment_v1']);
 assert.equal(state.calls[0].args.p_user_id,user);
});
test('redemption blocks expired account, never returns cart or fallback legacy read',async()=>{
 reset();const r=await (await redeem())(post({token}));assert.equal(r.status,403);assert.equal((await r.json()).items,undefined);
 assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_redeem_native_apparel_checkout_v1']);
});
test('redeem permits ready guest or active owner without exposing identity',async()=>{
 reset(enabled,{data:[{claim_status:'ready',items:[item]}],error:null});
 const r=await (await redeem())(post({token}));assert.equal(r.status,200);const b=await r.json();assert.equal(b.items[0].slug,'fixture-polo');assert.equal(b.user_id,undefined);
});
test('redeem fails closed for unknown decision; legacy only when disabled',async()=>{
 reset(enabled,{data:[{claim_status:'unexpected',items:[item]}],error:null});
 assert.equal((await (await redeem())(post({token}))).status,503);
 assert.deepEqual(state.calls.map(x=>x.name),['gallaspy_redeem_native_apparel_checkout_v1']);
 reset(baseEnv);assert.equal((await (await redeem())(post({token}))).status,200);
 assert.deepEqual(state.calls.map(x=>x.name),['legacy-read']);
});
