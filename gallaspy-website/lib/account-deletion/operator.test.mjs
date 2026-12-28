import test from 'node:test';
import assert from 'node:assert/strict';
import {operatorConfig,handleOperator} from './operator.mjs';
const owner='11111111-1111-4111-8111-111111111111', member='22222222-2222-4222-8222-222222222222';
const id='33333333-3333-4333-8333-333333333333',lease='44444444-4444-4444-8444-444444444444';
const user={id:owner,email_confirmed_at:'2026-12-24'};
const config={GALLASPY_ACCOUNT_DELETION_OPERATIONS_ENABLED:'true',GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS:owner};
const row={id,user_id:member,status:'requested',requested_at:'2026-12-24T12:00:00Z',due_at:'2026-12-31T12:00:00Z',operator_id:null,lease_until:null,lease_id:lease,email:'private@example.test'};
const summary={pending:1,unclaimed:1,due_within_24h:0,overdue:0,next_due:row.due_at};
function harness(overrides={}){
  const calls=[];
  const deps={
    authenticate:async t=>t==='valid'?user:null,
    role:async id=>{assert.equal(id,owner);return 'owner';},
    list:async()=>[row],summary:async()=>summary,
    target:async rid=>{assert.equal(rid,id);calls.push('target');return row;},
    claim:async (rid,actor)=>{assert.equal(rid,id);assert.equal(actor,owner);calls.push('claim');return lease;},
    renew:async (rid,actor,l)=>{assert.equal(rid,id);assert.equal(actor,owner);assert.equal(l,lease);calls.push('renew');return true;},
    release:async (rid,actor,l,reason)=>{assert.equal(rid,id);assert.equal(actor,owner);assert.equal(l,lease);assert.equal(reason,'billing');calls.push('release');return true;},
    ...overrides
  };
  const run=(input,token='valid',allowed=operatorConfig(config))=>handleOperator(new Request('https://example.test/admin',{
    method:input===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},
    ...(input===undefined?{}:{body:JSON.stringify(input)})
  }),deps,allowed);
  return {run,calls};
}
test('requires explicit enabled flag, valid distinct UUID allowlist, rejects preview',()=>{
  for(const e of [{},{...config,GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS:''},{...config,GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS:'foo'},{...config,GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS:owner+','+owner},{...config,VERCEL_ENV:'preview'}])assert.equal(operatorConfig(e),null);
  assert.equal(operatorConfig(config).has(owner),true);
});
test('disabled route does not authenticate',async()=>{let called=false;const h=harness({authenticate:async()=>{called=true;return user;}});assert.equal((await h.run(undefined,'valid',null)).status,503);assert.equal(called,false);});
test('unauthenticated, unverified and anonymous identities denied',async()=>{
  assert.equal((await harness().run(undefined,'bad')).status,401);
  for(const u of [{...user,email_confirmed_at:null},{...user,is_anonymous:true}])assert.equal((await harness({authenticate:async()=>u}).run()).status,401);
});
test('allowlist and current owner role each required',async()=>{
  assert.equal((await harness().run(undefined,'valid',new Set([member]))).status,403);
  for(const role of ['admin','member',null])assert.equal((await harness({role:async()=>role}).run()).status,403);
});
test('queue excludes user identity, private email, operator identity and lease from response',async()=>{
  const r=await harness().run();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
  const asText=await r.text();for(const sensitive of [owner,member,lease,'private@example.test','user_id','operator_id'])assert.ok(!asText.includes(sensitive));
  const j=JSON.parse(asText);assert.equal(j.requests[0].assignment,'unclaimed');assert.equal(j.summary.pending,1);
});
test('queue truncation is explicit',async()=>{const r=await harness({list:async()=>Array.from({length:101},()=>row)}).run();const j=await r.json();assert.equal(j.truncated,true);assert.equal(j.requests.length,100);});
test('own request is labeled and cannot be claimed or operated',async()=>{
  const own={...row,user_id:owner};const h=harness({target:async()=>own,list:async()=>[own]});
  assert.equal((await (await h.run()).json()).requests[0].ownRequest,true);
  for(const x of [{action:'claim',requestId:id},{action:'renew',requestId:id,lease},{action:'release',requestId:id,lease,reason:'billing'}])assert.equal((await h.run(x)).status,403);
  assert.deepEqual(h.calls,[]);
});
test('reject caller-controlled actor, user, completion, invalid reason, arbitrary action, large body',async()=>{
  for(const x of [{action:'claim',requestId:id,operatorId:member},{action:'claim',requestId:id,user_id:member},{action:'complete',requestId:id},{action:'delete',requestId:id},{action:'release',requestId:id,lease,reason:'private notes'},{action:'claim',requestId:id,filler:'x'.repeat(2000)}]){
    const h=harness();assert.equal((await h.run(x)).status,400);assert.deepEqual(h.calls,[]);
  }
});
test('claim returns only receipt and new lease; renew and release use authenticated owner',async()=>{
  const h=harness();
  assert.deepEqual(await (await h.run({action:'claim',requestId:id})).json(),{success:true,requestId:id,lease});
  assert.equal((await h.run({action:'renew',requestId:id,lease})).status,200);
  assert.equal((await h.run({action:'release',requestId:id,lease,reason:'billing'})).status,200);
  assert.deepEqual(h.calls,['target','claim','target','renew','target','release']);
});
test('completed/unknown target, rejected claim, expired renew/release fail closed',async()=>{
  for(const target of [null,{...row,status:'completed'}])assert.equal((await harness({target:async()=>target}).run({action:'claim',requestId:id})).status,409);
  assert.equal((await harness({claim:async()=>null}).run({action:'claim',requestId:id})).status,409);
  assert.equal((await harness({renew:async()=>false}).run({action:'renew',requestId:id,lease})).status,409);
  assert.equal((await harness({release:async()=>false}).run({action:'release',requestId:id,lease,reason:'billing'})).status,409);
});
test('invalid backend data and internal errors fail safely without detail',async()=>{
  for(const deps of [{summary:async()=>({...summary,overdue:2})},{list:async()=>[{...row,user_id:null}]},{role:async()=>{throw Error('private server details');}}]){
    const r=await harness(deps).run();assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private server details'));
  }
});
