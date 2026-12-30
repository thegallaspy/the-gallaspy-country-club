import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const state={};
const fixture={
 env:{NEXT_PUBLIC_SUPABASE_URL:'https://example.test',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fake',SUPABASE_SERVICE_ROLE_KEY:'fake-admin',OPENAI_API_KEY:'fake'},
 checkAccountAccess:async()=>({ok:true}),
 createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'synthetic-golfer'}},error:null})},rpc:async(name,args)=>{assert.equal(name,'claim_gallaspy_ai_caddie_request');assert.equal(args.p_daily_limit,20);return {data:state.allowed,error:null};}}),
 getGallaspyAIProvider:()=> 'openai',
 getGallaspyProviderAdvice:()=>{throw Error('different provider not selected')},
 fetch:async()=>{state.calls++;return state.response;}
};
globalThis.__gallaspyAiTest=fixture;
const source=readFileSync(new URL('../../app/api/mobile/ai-caddie/route.ts',import.meta.url),'utf8')
 .replace(/import\s*\{\s*checkAccountAccess\s*\}\s*from\s*["'][^"']+["'];/,'const {checkAccountAccess}=fixture;')
 .replace(/import\s*\{\s*NextRequest,\s*NextResponse\s*\}\s*from\s*["']next\/server["'];/,'const NextResponse=Response; type NextRequest=Request;')
 .replace(/import\s*\{\s*createClient\s*\}\s*from\s*["']@supabase\/supabase-js["'];/,'const {createClient}=fixture;')
 .replace(/import\s*\{\s*getGallaspyAIProvider,\s*getGallaspyProviderAdvice,?\s*\}\s*from\s*["'][^"']+["'];/,'const {getGallaspyAIProvider,getGallaspyProviderAdvice}=fixture;')
 .replace(/process\.env/g,'fixture.env').replace('await fetch(','await fixture.fetch(');
assert.ok(!/^import\s/m.test(source),'unhandled import');
const js=stripTypeScriptTypes('const fixture=globalThis.__gallaspyAiTest;\n'+source,{mode:'transform'});
const {POST}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const run=async(allowed,response)=>{
 state.allowed=allowed;state.response=response;state.calls=0;
 const result=await POST(new Request('https://example.test/api/mobile/ai-caddie',{method:'POST',headers:{authorization:'Bearer synthetic','content-type':'application/json'},body:JSON.stringify({distance:150,lie:'fairway',wind:'calm',question:'What is a good strategy?'})}));
 return {status:result.status,body:await result.json(),calls:state.calls};
};
test('daily app cap rejects before upstream call',async()=>{
 const result=await run(false,null);assert.equal(result.status,429);assert.equal(result.body.code,'AI_CADDIE_DAILY_LIMIT');assert.equal(result.body.dailyLimit,20);assert.equal(result.calls,0);
});
for(const [upstream,expected] of [['insufficient_quota','AI_CADDIE_PROVIDER_QUOTA'],['rate_limit_exceeded','AI_CADDIE_PROVIDER_RATE_LIMIT'],['unknown','AI_CADDIE_PROVIDER_LIMIT']]){
 test('upstream '+upstream+' is unavailable, not local cap',async()=>{
 const result=await run(true,Response.json({error:{code:upstream,message:'private upstream details'}},{status:429}));
 assert.equal(result.status,503);assert.equal(result.body.code,expected);assert.equal(result.calls,1);assert.equal(JSON.stringify(result.body).includes('private upstream details'),false);
 });
}
test('success returns actual provider advice and truthful daily limit',async()=>{
 const result=await run(true,Response.json({output:[{content:[{type:'output_text',text:'Use your actual carry distance.'}]}]}));
 assert.equal(result.status,200);assert.equal(result.body.advice,'Use your actual carry distance.');assert.equal(result.body.dailyLimit,20);assert.equal(result.calls,1);
});