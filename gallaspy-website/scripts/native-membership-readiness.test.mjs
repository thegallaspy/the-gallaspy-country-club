// Run from the website directory with Node >=22.13.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {join} from 'node:path';
const root=process.env.GALLASPY_TEST_DIR||'lib/membership';
const url=source=>'data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source,{mode:'strip'})).toString('base64');
const policy=url(readFileSync(join(root,'standard-plan-policy.ts'),'utf8'));
const source=readFileSync(join(root,'native-membership-readiness.ts'),'utf8');
const {membershipQuoteResponse,membershipPreflightResponse}=await import(url(source.replace("from './standard-plan-policy'","from "+JSON.stringify(policy))));
const now=Date.now();
const id='11111111-1111-4111-8111-111111111111';
const user={id,email:'synthetic@example.test',email_confirmed_at:new Date(now).toISOString(),is_anonymous:false};
const request=(token='synthetic-test')=>new Request('https://example.test/api/mobile/membership/preflight?userId=22222222-2222-4222-8222-222222222222',{headers:token?{Authorization:'Bearer '+token}:{}});
const flags=value=>{
  assert.equal(value.enrollmentAvailable,false);
  assert.equal(value.paymentAuthorized,false);
  assert.equal(value.membershipActivated,false);
};
const deps=(identity=user,records=[],calls=[])=>({
  async authenticate(token){assert.equal(token,'synthetic-test');calls.push('auth');return identity;},
  async exists(table,userId){assert.equal(userId,id);calls.push(table);return records.includes(table);}
});
test('server quote reflects existing approved prices and blocks all actions',async()=>{
  const r=membershipQuoteResponse(now);const q=await r.json();
  assert.equal(r.status,200);assert.ok(r.headers.get('Cache-Control').includes('no-store'));
  assert.equal(q.quotedAt,new Date(now).toISOString());
  const {monthly:m,annual:a}=q.plans;
  assert.equal(m.initialPaymentCents,35000);assert.equal(m.initiationFeeCents,25000);
  assert.equal(m.renewalAmountCents,10000);assert.equal(m.firstYearCents,145000);
  assert.equal(a.initialPaymentCents,100000);assert.equal(a.initiationFeeCents,0);
  assert.equal(a.renewalAmountCents,100000);assert.equal(a.firstYearCents,100000);
  assert.equal(q.annualFirstYearSavingsCents,45000);
  assert.equal(m.foundingMemberEligiblePlan,false);assert.equal(a.foundingMemberEligiblePlan,true);
  for(const plan of [m,a]){assert.equal(plan.foundingMemberReserved,false);assert.equal(plan.automaticRenewalAuthorized,false);}
  flags(q.readiness);
});
test('signed out and malformed authorization cannot trigger identity or database reads',async()=>{
  for(const req of [request(''),request('two words')]){
    const calls=[];const r=await membershipPreflightResponse(req,deps(user,[],calls));
    assert.equal(r.status,401);assert.deepEqual(calls,[]);
  }
});
test('invalid identity rejected without querying database',async()=>{
  const calls=[];const r=await membershipPreflightResponse(request(),deps(null,[],calls));
  assert.equal(r.status,401);assert.deepEqual(calls,['auth']);
});
test('unverified or anonymous identity does not enter protected lookups',async()=>{
  for(const identity of [{...user,email_confirmed_at:undefined},{...user,is_anonymous:true}]){
    const calls=[];const r=await membershipPreflightResponse(request(),deps(identity,[],calls));
    assert.equal(r.status,200);const b=await r.json();assert.equal(b.status,'verified_account_required');flags(b);assert.deepEqual(calls,['auth']);
  }
});
test('everyday golfer passes account preflight, without enrollment or access changes',async()=>{
  const calls=[];const r=await membershipPreflightResponse(request(),deps(user,[],calls),()=>now);
  const b=await r.json();assert.equal(b.status,'account_preflight_passed');assert.equal(b.userId,id);flags(b);
  assert.equal(calls.includes('gallaspy_standard_enrollment_attempts'),true);
  assert.equal(calls.includes('gallaspy_membership_initiation_payments'),true);
});
test('all existing member and admin records protected',async()=>{
  for(const table of ['gallaspy_admin_users','gallaspy_memberships']){
    const calls=[];const r=await membershipPreflightResponse(request(),deps(user,[table],calls));
    const b=await r.json();assert.equal(b.status,'protected_account');flags(b);
    assert.equal(calls.includes('gallaspy_standard_enrollment_attempts'),false);
  }
});
test('any existing enrollment, subscription, legal, billing, initiation or application record requires reconciliation',async()=>{
  for(const table of ['gallaspy_standard_enrollment_attempts','gallaspy_standard_subscriptions','gallaspy_membership_initiation_payments','gallaspy_membership_billing_consents','gallaspy_membership_legal_acceptances','gallaspy_membership_signed_records','gallaspy_membership_applications']){
    const b=await (await membershipPreflightResponse(request(),deps(user,[table]))).json();
    assert.equal(b.status,'reconciliation_required');flags(b);
  }
});
test('database lookup failure is not interpreted as an eligible account',async()=>{
  for(const table of ['gallaspy_admin_users','gallaspy_standard_subscriptions']){
    const d=deps();d.exists=async current=>{if(current===table)throw Error('private provider details');return false;};
    const r=await membershipPreflightResponse(request(),d);
    assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private provider details'));
  }
});
test('real native release validators accept server contract (optional local source)',async t=>{
  const native=process.env.GALLASPY_NATIVE_MODELS;
  if(!native){t.skip('local native model directory not supplied');return;}
  const nativePlan=url(readFileSync(join(native,'membershipPlanModel.ts'),'utf8'));
  const quotes=await import(url(readFileSync(join(native,'membershipQuoteApi.ts'),'utf8').replace("from './membershipPlanModel'","from "+JSON.stringify(nativePlan))));
  const preflight=await import(url(readFileSync(join(native,'membershipPreflightModel.ts'),'utf8')));
  const q=quotes.verifyMembershipQuotes(await membershipQuoteResponse(now).json(),now);
  assert.equal(q.annualFirstYearSavingsCents,45000);
  for(const [records,want] of [[[],'account_preflight_passed'],[['gallaspy_admin_users'],'protected_account'],[['gallaspy_standard_enrollment_attempts'],'reconciliation_required']]){
    const result=await (await membershipPreflightResponse(request(),deps(user,records),()=>now)).json();
    assert.equal(preflight.verifyNativePreflight(result,id,now),want);
  }
});

