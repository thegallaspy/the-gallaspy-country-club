import test from 'node:test';
import assert from 'node:assert/strict';
import {deletionDays,handleDeletion} from './handler.mjs';
const user={id:'11111111-1111-4111-8111-111111111111',email:'fake@example.test',email_confirmed_at:'2026-12-24'};
const id='22222222-2222-4222-8222-222222222222';
const challenge='33333333-3333-4333-8333-333333333333';
const row={id,status:'requested',requested_at:'2026-12-24T12:00:00Z',due_at:'2026-12-31T12:00:00Z',user_id:user.id};
const config={GALLASPY_ACCOUNT_DELETION_ENABLED:'true',GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY:'true',GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'true',GALLASPY_ACCOUNT_ACCESS_CUTOFF_COVERAGE_VERIFIED:'true',GALLASPY_ACCOUNT_DELETION_MAX_DAYS:'7'};
function harness(overrides={}) {
  let receipt=null;const calls=[];
  const deps={
    authenticate:async token=>token==='valid'?user:null,
    getRequest:async uid=>{assert.equal(uid,user.id);return receipt;},
    reserve:async u=>{assert.equal(u.id,user.id);calls.push('reserve');return challenge;},
    sendCode:async email=>{assert.equal(email,user.email);calls.push('send');return true;},
    takeAttempt:async (u,c)=>{assert.equal(u.id,user.id);calls.push('attempt');return c===challenge;},
    verifyCode:async (u,c)=>{assert.equal(u.id,user.id);calls.push('verify');return c==='123456';},
    confirm:async (u,c,d)=>{assert.equal(u.id,user.id);assert.equal(c,challenge);assert.equal(d,7);calls.push('confirm');receipt=row;return receipt;},
    ...overrides
  };
  const req=(body,token='valid')=>new Request('https://example.test/api/mobile/account/deletion',{
    method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});
  const run=(body,token,days=7)=>handleDeletion(req(body,token),deps,days);
  return {run,calls};
}
test('fail closed without explicit fulfillment readiness and reject previews',()=>{
  assert.equal(deletionDays({}),null);assert.equal(deletionDays(config),7);
  assert.equal(deletionDays({...config,VERCEL_ENV:'preview'}),null);
  assert.equal(deletionDays({...config,GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY:'false'}),null);
  for(const flag of ['GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED','GALLASPY_ACCOUNT_ACCESS_CUTOFF_COVERAGE_VERIFIED']){
    assert.equal(deletionDays({...config,[flag]:undefined}),null);
    assert.equal(deletionDays({...config,[flag]:'false'}),null);
  }
  for (const value of ['1','6','8','14','30','31','07',' 7 ','']) {
    assert.equal(deletionDays({...config,GALLASPY_ACCOUNT_DELETION_MAX_DAYS:value}),null);
  }
  assert.equal(deletionDays({...config,GALLASPY_ACCOUNT_DELETION_MAX_DAYS:'7x'}),null);
});
test('disabled route does not even authenticate',async()=>{const h=harness({authenticate:()=>{throw Error('must not run')}});assert.equal((await h.run(undefined,'valid',null)).status,503);});
test('invalid authentication and unverified email are rejected',async()=>{
  assert.equal((await harness().run(undefined,'wrong')).status,401);
  assert.equal((await harness({authenticate:async()=>({...user,email_confirmed_at:null})}).run()).status,401);
});
test('GET returns availability and no receipt',async()=>{const r=await harness().run();assert.deepEqual(await r.json(),{success:true,maxDays:7,request:null});assert.equal(r.headers.get('cache-control'),'no-store');});
test('caller cannot choose another account, email, or extra fields',async()=>{
  for(const body of [{action:'start',user_id:id},{action:'start',email:'other@example.test'},{action:'confirm',challenge,code:'123456',userId:id},{action:'delete'},[],'hi']){
    const h=harness();assert.equal((await h.run(body)).status,400);assert.deepEqual(h.calls,[]);
  }
});
test('challenge first; verified address only; no new account credentials returned',async()=>{
  const h=harness();const r=await h.run({action:'start'});assert.deepEqual(await r.json(),{success:true,challenge,maxDays:7});
  assert.deepEqual(h.calls,['reserve','send']);
});
test('cooldown blocks sending',async()=>{const h=harness({reserve:async()=>null});assert.equal((await h.run({action:'start'})).status,429);assert.deepEqual(h.calls,[]);});
test('wrong code cannot enqueue',async()=>{const h=harness();assert.equal((await h.run({action:'confirm',challenge,code:'999999'})).status,400);assert.deepEqual(h.calls,['attempt','verify']);});
test('expired, consumed or foreign challenge does not verify OTP',async()=>{const h=harness();assert.equal((await h.run({action:'confirm',challenge:id,code:'123456'})).status,409);assert.deepEqual(h.calls,['attempt']);});
test('verified code queues durable receipt and replays without creating another',async()=>{
  const h=harness();let r=await h.run({action:'confirm',challenge,code:'123456'});
  assert.equal(r.status,202);const receipt=(await r.json()).request;
  assert.equal(receipt.status,'requested');assert.equal(receipt.id,id);assert.equal(receipt.user_id,undefined);
  r=await h.run({action:'confirm',challenge,code:'123456'});assert.equal(r.status,200);assert.deepEqual((await r.json()).request,receipt);
  assert.deepEqual(h.calls,['attempt','verify','confirm']);assert.deepEqual((await (await h.run()).json()).request,receipt);
});
test('database failure never claims completion or exposes downstream errors',async()=>{
  const h=harness({confirm:async()=>{throw Error('private details')}});
  const r=await h.run({action:'confirm',challenge,code:'123456'});
  assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private details'));
});
test('oversized JSON body rejected',async()=>{const h=harness();assert.equal((await h.run({action:'start',filler:'x'.repeat(3000)})).status,400);assert.deepEqual(h.calls,[]);});

test('only the seven-day policy is accepted by the handler',async()=>{
  const h=harness({authenticate:()=>{throw Error('must not run')}});
  for(const days of [1,6,8,14,30,'7']) assert.equal((await h.run(undefined,'valid',days)).status,503);
});
test('receipt must fall within approved seven calendar days, including DST',async()=>{
  const late={...row,due_at:'2027-01-07T12:00:00Z'};
  assert.equal((await harness({getRequest:async()=>late}).run()).status,503);
  const spring={...row,requested_at:'2027-03-10T15:00:00Z',due_at:'2027-03-17T14:00:00Z'};
  const autumn={...row,requested_at:'2027-11-03T14:00:00Z',due_at:'2027-11-10T15:00:00Z'};
  for(const receipt of [row,spring,autumn]) assert.equal((await harness({getRequest:async()=>receipt}).run()).status,200);
});
