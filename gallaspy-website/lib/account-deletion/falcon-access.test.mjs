import test from 'node:test';
import assert from 'node:assert/strict';
import {falconActor, falconCookieAllows} from './falcon-access.mjs';
const id='11111111-1111-1111-1111-111111111111';
const other='22222222-2222-2222-2222-222222222222';
const user={id,email_confirmed_at:'2026-12-30',is_anonymous:false};
const grant={success:true,access:{can_access_falcon_collection:true}};
const legacy={access:'falcon-society'};
const bound={...legacy,version:2,sub:id};
test('only confirmed, authenticated identities with explicit Falcon grant qualify',()=>{
 assert.equal(falconActor(user,grant),id);
 for(const invalid of [null,{...user,is_anonymous:true},{...user,email_confirmed_at:null},{...user,id:'invalid'}])assert.equal(falconActor(invalid,grant),null);
 for(const denied of [null,{success:false,access:grant.access},{success:true,access:{can_access_falcon_collection:false}}])assert.equal(falconActor(user,denied),null);
});
test('unbound legacy cookies only work while cutoff is explicitly disabled',async()=>{
 assert.equal(await falconCookieAllows('disabled',legacy,()=>null),true);
 for(const m of ['enforce','invalid'])assert.equal(await falconCookieAllows(m,legacy,()=>id),false);
});
test('bound cookie needs current same identity and server grant on every request',async()=>{
 for(const m of ['enforce','disabled']){
 assert.equal(await falconCookieAllows(m,bound,()=>id),true);
 for(const result of [null,other])assert.equal(await falconCookieAllows(m,bound,()=>result),false);
 assert.equal(await falconCookieAllows(m,bound,()=>{throw Error('unavailable')}),false);
 }
});
test('invalid mode, malformed token or wrong access never authorize',async()=>{
 for(const token of [null,{...bound,sub:'bad'},{...bound,access:'other'},{...bound,version:3}])assert.equal(await falconCookieAllows('enforce',token,()=>id),false);
 assert.equal(await falconCookieAllows('invalid',bound,()=>id),false);
});