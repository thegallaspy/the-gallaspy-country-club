import test from 'node:test';
import assert from 'node:assert/strict';
import {handleInquiry} from './handler.mjs';
const user={id:'11111111-1111-4111-8111-111111111111',email:'golfer@example.test',email_confirmed_at:'2026-12-28'};
const ref='GAL27-'+'A'.repeat(32);
const payload={companyName:'Test Club',contactName:'Test Golfer',email:user.email,phone:'4045550100',website:'https://example.test',industry:'Golf',estimatedBudget:'Test',partnershipType:'Test',proposedActivation:'',message:'',sponsorshipInterest:'marketplace_vendor',preferredContactMethod:'email',contactConsent:true};
const make=(p=payload,token='synthetic')=>new Request('https://example.test/api/mobile/championship/inquiries',{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(p)});
function deps(edits={}){
 let n=0;const saved=new Map();
 return {ready:async()=>true,authenticate:async token=>token==='synthetic'?user:null,persist:async(id,hash,p)=>{
   assert.equal(id,user.id);assert.equal(p.email,user.email);n++;
   const previous=saved.has(hash);saved.set(hash,p);
   return {status:previous?'replayed':'created',applicationReference:ref};
 },count:()=>n,...edits};
}
test('availability is false without explicit readiness',async()=>{
 const r=await handleInquiry(new Request('https://example.test'),deps({ready:async()=>false}));
 assert.deepEqual(await r.json(),{success:true,eventCode:'the-gallaspy-2027',contractVersion:1,authenticationRequired:true,available:false});
 assert.equal((await handleInquiry(make(),deps({ready:async()=>false}))).status,503);
});
test('signed-out, expired token, unverified and wrong-account email do not write',async()=>{
 const d=deps();
 for(const r of [make(payload,null),make(payload,'invalid')])assert.equal((await handleInquiry(r,d)).status,401);
 assert.equal((await handleInquiry(make(),deps({authenticate:async()=>({...user,email_confirmed_at:null})}))).status,403);
 assert.equal((await handleInquiry(make({...payload,email:'other@example.test'}),d)).status,403);
 assert.equal(d.count(),0);
});
test('strict field validation rejects malicious and invalid input',async()=>{
 const d=deps();
 for(const p of [{...payload,userId:user.id},{...payload,contactConsent:false},{...payload,phone:'-------'},{...payload,website:'javascript:alert(1)'},{...payload,sponsorshipInterest:'unknown'},{...payload,message:'x'.repeat(3001)}]){
  assert.equal((await handleInquiry(make(p),d)).status,422);
 }
 assert.equal(d.count(),0);
});
test('bounded JSON rejects oversized bodies before persistence',async()=>{
 const d=deps();
 assert.equal((await handleInquiry(make({...payload,message:'x'.repeat(16000)}),d)).status,413);
 assert.equal(d.count(),0);
});
test('sponsor and vendor submissions, normalized duplicate retry share a durable reference',async()=>{
 const d=deps();
 for(const p of [payload,{...payload,sponsorshipInterest:'presenting'}]){
  const a=await handleInquiry(make(p),d);assert.equal(a.status,201);assert.equal((await a.json()).applicationReference,ref);
  const b=await handleInquiry(make({...p,companyName:' '+p.companyName+' '}),d);assert.equal(b.status,200);assert.equal((await b.json()).applicationReference,ref);
 }
});
test('rate limit and ambiguous/unverified persistence fail closed',async()=>{
 assert.equal((await handleInquiry(make(),deps({persist:async()=>({status:'limited'})}))).status,429);
 assert.equal((await handleInquiry(make(),deps({persist:async()=>({status:'created',applicationReference:'fake'})}))).status,503);
 assert.equal((await handleInquiry(make(),deps({persist:async()=>{throw Error('failed')}}))).status,503);
});
