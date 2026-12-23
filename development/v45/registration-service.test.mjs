import test from 'node:test';
import assert from 'node:assert/strict';
import {createChampionshipService, priceAt} from './registration-service.mjs';

const USER='10000000-0000-4000-8000-000000000001';
const OTHER='10000000-0000-4000-8000-000000000002';
const OP='20000000-0000-4000-8000-000000000001';
const KEY='30000000-0000-4000-8000-000000000001';
const P='40000000-0000-4000-8000-000000000001';
const policies={terms:'t1',refund:'r1',waiver:'w1',rules:'g1'};
const env={SUPABASE_URL:'https://isolated-test.example',GALLASPY_CHAMPIONSHIP_TEST_SUPABASE_URL:'https://isolated-test.example',
 GALLASPY_CHAMPIONSHIP_SANDBOX_ENABLED:'1',SQUARE_ENVIRONMENT:'sandbox',
 SQUARE_ACCESS_TOKEN:'fake-test-only',SQUARE_LOCATION_ID:'test-location'};
const players=Array.from({length:4},(_,i)=>({firstName:'Test',lastName:'Golfer'+i,email:'golfer'+i+'@example.test',division:i%2?'womens':'mens'}));
const request={requestKey:KEY,players,policyVersions:policies,acceptedPurchasePolicies:true};
const goodPay={operationId:OP,expectedAmountCents:40000,sourceId:'cnon:card-nonce-ok'};
const bearer='Bearer fake-account-token';
function setup(overrides={}) {
 let op={id:OP,purchaser_user_id:USER,event_code:'the-gallaspy-2027',state:'reserved',
  player_quantity:4,price_per_player_cents:10000,total_amount_cents:40000,currency:'USD',
  expires_at:'2026-12-23T20:00:00Z',square_environment:'sandbox',square_location_id:env.SQUARE_LOCATION_ID};
 const calls=[],charges=[];
 const payment={id:'fake-payment-id',status:'COMPLETED',reference_id:OP,amount_money:{amount:40000,currency:'USD'},
  source_type:'CARD',location_id:env.SQUARE_LOCATION_ID};
 const query=()=>{const filters={};return {
    select(){return this},eq(k,v){filters[k]=v;return this},
    async maybeSingle(){return {data:Object.entries(filters).every(([k,v])=>op[k]===v)?{...op}:null,error:null}},
 }};
 const db={auth:{async getUser(){return {data:{user:{id:overrides.user??USER,email:'purchaser@example.test',
     email_confirmed_at:overrides.unverified?null:'2026-12-23',is_anonymous:false}}}}},
   from(){return query()},
   async rpc(name,args){
    calls.push({name,args});
    if(name.endsWith('_reserve')) return {data:{...op},error:null};
    if(name.endsWith('_begin_payment')){
      if(op.state!=='reserved') return {data:{started:false,operation:{...op}},error:null};
      op={...op,state:'processing'};
      return {data:{started:true,operation:{...op}},error:null};
    }
    if(name.endsWith('_observe_payment')){
      op={...op,square_payment_id:args.p_payment_id};
      return {data:{...op},error:null};
    }
    if(name.endsWith('_finalize')){
      if(overrides.failFinalize) return {error:{message:'DB unavailable'}};
      op={...op,state:args.p_status==='COMPLETED'?'confirmed':'failed'};
      return {data:{...op},error:null};
    }
    if(name.endsWith('_claim')){
      return {data:{id:P,first_name:'Test',last_name:'Golfer',division:'mens'},error:null};
    }
    throw Error('unexpected RPC');
   }};
 const fetchImpl=async(url,opts)=>{
   charges.push({url,method:opts.method,body:opts.body?JSON.parse(opts.body):undefined});
   if(overrides.timeout) throw Error('timeout');
   return {ok:overrides.httpError!==true,json:async()=>({payment:{...payment,...overrides.payment,...(opts.method==='GET'?overrides.recoveryPayment:{})}})};
 };
 const service=createChampionshipService({db,env:{...env,...overrides.env},fetchImpl});
 return {service,calls,charges,getOp:()=>op};
}
test('Eastern pricing boundaries and closure',()=>{
 assert.equal(priceAt('2026-12-09T04:59:59Z'),null);
 assert.equal(priceAt('2026-12-09T05:00:00Z'),10000);
 assert.equal(priceAt('2027-02-02T04:59:59Z'),10000);
 assert.equal(priceAt('2027-02-02T05:00:00Z'),15000);
 assert.equal(priceAt('2027-05-02T03:59:59Z'),15000);
 assert.equal(priceAt('2027-05-02T04:00:00Z'),20000);
 assert.equal(priceAt('2027-06-02T03:59:59Z'),20000);
 assert.equal(priceAt('2027-06-02T04:00:00Z'),null);
});
test('group and individual reservations use authenticated owner and normalized golfer details',async()=>{
 const {service,calls}=setup();
 for(const n of [1,4]){
  await service.reserve(bearer,{...request,players:players.slice(0,n),purchaser_user_id:OTHER},'native');
  const args=calls.at(-1).args;
  assert.equal(args.p_players.length,n);
  assert.equal(args.p_user,USER);
  assert.equal(args.p_email,'purchaser@example.test');
  assert.equal(args.p_channel,'native');
 }
});
test('rejects zero, five, duplicate addresses and missing policies',async()=>{
 const {service,calls}=setup();
 for(const bad of [{...request,players:[]},{...request,players:[...players,players[0]]},
  {...request,players:[players[0],{...players[1],email:players[0].email.toUpperCase()}]},
  {...request,acceptedPurchasePolicies:false}]) await assert.rejects(()=>service.reserve(bearer,bad,'native'));
 assert.equal(calls.length,0);
});
test('production, wrong project, wrong environment and unverified identity fail closed',async()=>{
 for(const override of [{env:{SQUARE_ENVIRONMENT:'production'}},
  {env:{SUPABASE_URL:'https://wrong.example'}},
  {env:{SUPABASE_URL:'https://thongxydgabymmriuwke.supabase.co',GALLASPY_CHAMPIONSHIP_TEST_SUPABASE_URL:'https://thongxydgabymmriuwke.supabase.co'}},
  {unverified:true}]){
  const {service,calls,charges}=setup(override);
  await assert.rejects(()=>service.reserve(bearer,request,'native'));
  assert.equal(calls.length,0);assert.equal(charges.length,0);
 }
});
test('other owner cannot initiate charge or read order',async()=>{
 const {service,charges}=setup({user:OTHER});
 await assert.rejects(()=>service.pay(bearer,goodPay),{code:'operation_not_found'});
 await assert.rejects(()=>service.getPurchase(bearer,OP),{code:'operation_not_found'});
 assert.equal(charges.length,0);
});
test('wrong total and non-card input cannot reach payment start',async()=>{
 const {service,calls,charges}=setup();
 await assert.rejects(()=>service.pay(bearer,{...goodPay,expectedAmountCents:1}),{code:'amount_changed'});
 for(const sourceId of ['CASH','EXTERNAL','ccof:fake','cnon:gift-card-nonce-ok'])
  await assert.rejects(()=>service.pay(bearer,{...goodPay,sourceId}),{code:'invalid_card_token'});
 assert.equal(calls.length,0); assert.equal(charges.length,0);
});
test('group has exactly one Square request using durable operation ID and server amount',async()=>{
 const {service,calls,charges}=setup();
 const r=await service.pay(bearer,goodPay);
 assert.equal(r.state,'confirmed');assert.equal(r.paymentConfirmed,true);
 await service.pay(bearer,goodPay);
 assert.equal(charges.length,1);
 assert.equal(charges[0].body.idempotency_key,OP);
 assert.equal(charges[0].body.reference_id,OP);
 assert.equal(charges[0].body.amount_money.amount,40000);
 assert.equal(charges[0].url,'https://connect.squareupsandbox.com/v2/payments');
 assert.ok(!JSON.stringify(calls).includes(goodPay.sourceId));
});
test('overlapping payment requests have only one winner',async()=>{
 const {service,charges}=setup();
 await Promise.all([service.pay(bearer,goodPay),service.pay(bearer,goodPay)]);
 assert.equal(charges.length,1);
});
test('ambiguous provider response or failed database finalize holds seats, no second charge',async()=>{
 for(const override of [{timeout:true},{httpError:true},{failFinalize:true},{payment:{status:'PENDING'}},
  {payment:{reference_id:'wrong'}},{payment:{amount_money:{amount:1,currency:'USD'}}},
  {payment:{location_id:'wrong'}},{payment:{source_type:'CASH'}}]){
  const {service,charges,getOp}=setup(override);
  const r=await service.pay(bearer,goodPay);
  assert.equal(r.state,'processing');assert.equal(r.requiresReconciliation,true);
  await service.pay(bearer,goodPay);
  assert.equal(charges.length,1);
  assert.equal(getOp().state,'processing');
 }
});
test('worker reconciles known payment by GET without creating a new charge',async()=>{
 const {service,charges,getOp}=setup({payment:{status:'PENDING'},recoveryPayment:{status:'COMPLETED'}});
 const first=await service.pay(bearer,goodPay);
 assert.equal(first.state,'processing');assert.equal(getOp().square_payment_id,'fake-payment-id');
 const r=await service.reconcileFromSquare(OP);
 assert.equal(r.state,'confirmed');
 assert.deepEqual(charges.map(v=>v.method),['POST','GET']);
});
test('confirmed provider failure releases via terminal state; claim uses authenticated email not input',async()=>{
 const {service,calls}=setup({payment:{status:'FAILED'}});
 assert.equal((await service.pay(bearer,goodPay)).state,'failed');
 await service.claim(bearer,{credentialId:P,acceptedPlayerPolicies:true,mediaConsent:false,
   policyVersions:policies,email:'someone-else@example.test',userId:OTHER});
 const args=calls.at(-1).args;
 assert.equal(args.p_user,USER);assert.equal(args.p_verified_email,'purchaser@example.test');
});
