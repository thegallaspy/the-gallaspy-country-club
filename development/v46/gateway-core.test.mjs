import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeBridge,privateIPv4,POLICIES} from './gateway-core.mjs';
const profiles=Array.from({length:5},(_,i)=>({slot:i+1,firstName:'Synthetic',lastName:'Golfer '+(i+1),email:'v46-a123-golfer-'+(i+1)+'@example.test',access:'never-return'}));
const q={eventCode:'the-gallaspy-2027',currency:'USD',registrationEnabled:true,maxPlayersPerPurchase:4,pricePerPlayerCents:10000,remainingSeats:24,policyVersions:POLICIES};
const id='11111111-1111-4111-8111-111111111111';
const key='22222222-2222-4222-8222-222222222222';
const op=n=>({operationId:id,state:'reserved',quantity:n,pricePerPlayerCents:10000,totalAmountCents:n*10000,currency:'USD',expiresAt:'2026-12-23T22:00:00Z',paymentConfirmed:false});
const input=n=>({players:Array.from({length:n},(_,i)=>({slot:i+1,division:'mens'})),expectedPricePerPlayerCents:10000,acceptedPurchasePolicies:true});
function fixture({failFirst=false,quote=q}={}){
 const calls=[];let saved;
 const upstream=async(slot,action,body)=>{
  calls.push({slot,action,body});
  if(action==='quote')return quote;
  if(action==='reserve'){
   saved=body;
   if(failFirst){failFirst=false;throw new Error('simulated network loss');}
   return op(body.players.length);
  }
  if(action==='status'){assert.equal(body.operationId,id);return op(saved.players.length);}
  if(action==='claimable')return [];
  throw new Error('unexpected action');
 };
 return {handle:makeBridge({profiles,upstream,newKey:()=>key}),calls};
}
test('private IPv4 exact ranges only',()=>{
 for(const v of ['10.0.0.1','172.16.0.1','172.31.255.1','192.168.1.8'])assert.equal(privateIPv4(v),true);
 for(const v of ['0.0.0.0','8.8.8.8','172.32.1.1','192.168.01.2','192.168.256.1','127.0.0.1','::1'])assert.equal(privateIPv4(v),false);
});
test('bootstrap never returns identity tokens; no payment or arbitrary action',async()=>{
 const {handle,calls}=fixture();
 const data=await handle('bootstrap',null,{});
 assert.equal(data.profiles.length,5);assert.ok(!JSON.stringify(data).includes('never-return'));
 for(const action of ['pay','claim','reconcile','admin'])await assert.rejects(handle(action,1,{}),/not_found/);
 assert.equal(calls.length,1);
});
test('all roster quantities use server generated key and synthetic profiles',async()=>{
 for(const n of [1,2,3,4]){
  const {handle,calls}=fixture();const result=await handle('reserve',1,input(n));
  assert.equal(result.purchase.quantity,n);assert.equal(result.purchase.totalAmountCents,n*10000);
  assert.equal(result.purchase.paymentConfirmed,false);
  const reserve=calls.find(x=>x.action==='reserve');
  assert.equal(reserve.slot,1);assert.equal(reserve.body.requestKey,key);
  assert.equal(reserve.body.players.length,n);
  assert.ok(reserve.body.players.every(p=>p.email.endsWith('@example.test')));
  await assert.rejects(handle('reserve',1,input(n)),/use_existing_reservation/);
  assert.equal((await handle('state',1,{})).purchase.operationId,id);
  assert.equal((await handle('state',5,{})).purchase,null);
  assert.deepEqual(await handle('claimable',5,{}),[]);
 }
});
test('uncertain reservation resumes original key and roster',async()=>{
 const {handle,calls}=fixture({failFirst:true});
 await assert.rejects(handle('reserve',1,input(4)),/simulated network loss/);
 assert.equal((await handle('state',1,{})).pendingReservation,true);
 await assert.rejects(handle('reserve',1,input(1)),/use_existing_reservation/);
 assert.equal((await handle('resume',1,{})).purchase.quantity,4);
 const reservations=calls.filter(x=>x.action==='reserve');
 assert.equal(reservations.length,2);assert.deepEqual(reservations[0].body,reservations[1].body);
});
test('malformed roster, wrong purchaser, stale quote and wrong event fail closed',async()=>{
 for(const bad of [{...input(0)},{...input(5)},{...input(2),players:[{slot:1,division:'mens'},{slot:1,division:'womens'}]},
  {...input(1),players:[{slot:2,division:'mens'}]},{...input(1),expectedPricePerPlayerCents:20000},
  {...input(1),acceptedPurchasePolicies:false}]){
  const {handle,calls}=fixture();await assert.rejects(handle('reserve',1,bad));
  assert.equal(calls.filter(x=>x.action==='reserve').length,0);
 }
 const {handle}=fixture({quote:{...q,policyVersions:{terms:'production'}}});
 await assert.rejects(handle('bootstrap',null,{}),/unexpected_test_quote/);
});
