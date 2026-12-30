import test from 'node:test';
import assert from 'node:assert/strict';
import {cutoffMode,decideAccountAccess,sameAuthProject} from './access-decision.mjs';
const actor='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const on={GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'true'};
const noQuery=()=>{throw Error('unexpected query')};
test('feature is inert by default and makes no additional DB request', async()=>{
  let calls=0;
  for(const env of [{},{GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'false'}]){
    assert.equal(cutoffMode(env),'disabled');
    assert.deepEqual(await decideAccountAccess(env,actor,async()=>{calls++;return {data:false,error:null}}),{ok:true});
  }
  assert.equal(calls,0);
});
test('misconfigured or inconsistent intake fails closed rather than skipping check',async()=>{
  for(const env of [{GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'TRUE'},{GALLASPY_ACCOUNT_DELETION_ENABLED:'true'},
    {GALLASPY_ACCOUNT_DELETION_ENABLED:'true',GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED:'false'}]){
    assert.equal(cutoffMode(env),'invalid');
    assert.equal((await decideAccountAccess(env,actor,noQuery)).status,503);
  }
});
test('active or grace-period actor retains existing authorization; not a role grant',async()=>{
  assert.deepEqual(await decideAccountAccess(on,actor,async id=>{assert.equal(id,actor);return {data:true,error:null}}),{ok:true});
});
test('deadline reached and completed cases denied',async()=>{
  const result=await decideAccountAccess(on,actor,async()=>({data:false,error:null}));
  assert.equal(result.status,403);assert.equal(result.code,'ACCOUNT_CLOSED');
});
test('errors, missing and malformed decision cannot grant access',async()=>{
  for(const value of [null,{}, {data:null,error:null},{data:'true',error:null},{data:1,error:null},{data:[true],error:null},
    {data:true,error:{message:'private internal details'}}]){
    const r=await decideAccountAccess(on,actor,async()=>value);
    assert.equal(r.status,503);assert.equal(r.code,'ACCOUNT_ACCESS_UNAVAILABLE');
    assert.ok(!JSON.stringify(r).includes('private internal details'));
  }
  assert.equal((await decideAccountAccess(on,actor,noQuery)).status,503);
});
test('malformed or absent verified identity cannot be accepted even with disabled mode',async()=>{
  for(const id of [null,'',{},'wrong-id',undefined])for(const env of [{},on])assert.equal((await decideAccountAccess(env,id,noQuery)).status,503);
});
test('no cache: same actor loses access after new server decision; another golfer unaffected',async()=>{
  let deadline=false;const lookup=async id=>({data:id===other||!deadline,error:null});
  assert.equal((await decideAccountAccess(on,actor,lookup)).ok,true);
  deadline=true;
  assert.equal((await decideAccountAccess(on,actor,lookup)).status,403);
  assert.equal((await decideAccountAccess(on,other,lookup)).ok,true);
});
test('the same verified Auth project only; wrong DB cannot return false reassurance',()=>{
  for(const [actual,expected,ok] of [
    ['https://a.supabase.co/','https://a.supabase.co',true],
    ['https://a.supabase.co','https://b.supabase.co',false],
    ['http://127.0.0.1:54321','http://127.0.0.1:54322',false],
    [' https://a.supabase.co ','https://a.supabase.co',true],
    ['https://user:pass@a.supabase.co','https://a.supabase.co',false],
    ['https://a.supabase.co?bad=1','https://a.supabase.co',false],
    ['https://a.supabase.co/tenant-a','https://a.supabase.co/tenant-b',false],
    [undefined,'https://a.supabase.co',false]])assert.equal(sameAuthProject(actual,expected),ok);
});
