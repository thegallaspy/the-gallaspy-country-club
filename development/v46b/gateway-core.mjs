// Development-only checkout; trusted HTTPS ingress is enforced by gateway.mjs.
import {randomUUID} from 'node:crypto';

export const POLICIES=Object.freeze({terms:'synthetic-v45-terms-1',refund:'synthetic-v45-refund-1',waiver:'synthetic-v45-waiver-1',rules:'synthetic-v45-rules-1'});
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
export class BridgeError extends Error {
  constructor(code,status=400){super(code);this.code=code;this.status=status;}
}
const fail=(code,status)=>{throw new BridgeError(code,status);};
export function privateIPv4(s){
  if(typeof s!=='string'||!/^\d{1,3}(\.\d{1,3}){3}$/.test(s))return false;
  const a=s.split('.').map(Number);
  if(a.some(n=>n>255)||a.join('.')!==s)return false;
  return a[0]===10||(a[0]===172&&a[1]>=16&&a[1]<=31)||(a[0]===192&&a[1]===168);
}
export function verifyQuote(q){
  if(!q||q.eventCode!=='the-gallaspy-2027'||q.currency!=='USD'||q.maxPlayersPerPurchase!==4||
    q.registrationEnabled!==true||![10000,15000,20000].includes(q.pricePerPlayerCents)||
    !Number.isInteger(q.remainingSeats)||q.remainingSeats<0||q.remainingSeats>24||
    !Object.entries(POLICIES).every(([k,v])=>q.policyVersions?.[k]===v))fail('unexpected_test_quote',503);
  return q;
}
const operationStates=['reserved','processing','confirmed','expired','failed'];
function verifyOperation(op){
  if(!uuid(op?.operationId)||!operationStates.includes(op.state)||!Number.isInteger(op.quantity)||
    op.quantity<1||op.quantity>4||![10000,15000,20000].includes(op.pricePerPlayerCents)||
    op.totalAmountCents!==op.quantity*op.pricePerPlayerCents||op.currency!=='USD'||
    op.paymentConfirmed!==(op.state==='confirmed')||typeof op.expiresAt!=='string'||!Number.isFinite(Date.parse(op.expiresAt)))fail('unexpected_operation',503);
  return {operationId:op.operationId,state:op.state,quantity:op.quantity,pricePerPlayerCents:op.pricePerPlayerCents,
    totalAmountCents:op.totalAmountCents,currency:op.currency,expiresAt:op.expiresAt,paymentConfirmed:op.paymentConfirmed,
    ...(op.state==='confirmed'&&typeof op.registrationNumber==='string'&&op.registrationNumber.length<=80?{registrationNumber:op.registrationNumber}:{})};
}
export function makeBridge({profiles,upstream,newKey=randomUUID,checkout=false,applicationId}){
  if(checkout && !/^sandbox-sq0idb-[A-Za-z0-9_-]+$/.test(applicationId??''))fail('sandbox_application_required',503);
  const records=new Map(), busy=new Set();
  const sessionId=randomUUID();
  if(profiles.length!==5||new Set(profiles.map(p=>p.slot)).size!==5||
    profiles.some(p=>!Number.isInteger(p.slot)||p.slot<1||p.slot>5||
      !/^v46-[a-f0-9]+-golfer-[1-5]@example\.test$/.test(p.email)))fail('invalid_test_profiles',503);
  const publicProfiles=profiles.map(({slot,firstName,lastName,email})=>({slot,firstName,lastName,email}));
  async function state(slot){
    const rec=records.get(slot);
    if(!rec)return {purchase:null,pendingReservation:false};
    if(!rec.id)return {purchase:null,pendingReservation:true};
    const op=verifyOperation(await upstream(slot,'status',{operationId:rec.id}));
    if(op.operationId!==rec.id)fail('unexpected_operation',503);
    return {purchase:op,pendingReservation:false,paymentAttempted:rec.paymentAttempted===true};
  }
  async function submit(slot,rec){
    const op=verifyOperation(await upstream(slot,'reserve',rec.input));
    if(op.quantity!==rec.input.players.length)fail('unexpected_operation',503);
    rec.id=op.operationId;
    return {purchase:op,pendingReservation:false};
  }
  return async function handle(action,slot,body={}){
    if(action==='bootstrap')return {sessionId,profiles:publicProfiles,quote:verifyQuote(await upstream(null,'quote')),checkout, ...(checkout?{applicationId}:{})};
    if(!['quote','state','reserve','resume','claimable',...(checkout?['pay','claim']:[])].includes(action))fail('not_found',404);
    if(!publicProfiles.some(p=>p.slot===slot))fail('test_identity_required',401);
    if(action==='quote')return verifyQuote(await upstream(null,'quote'));
    if(action==='claimable')return await upstream(slot,'claimable',{});
    if(busy.has(slot))fail('operation_busy',409);
    busy.add(slot);
    try{
      if(action==='state')return await state(slot);
      if(action==='claim'){
        if(!uuid(body.credentialId)||body.acceptedPlayerPolicies!==true||typeof body.mediaConsent!=='boolean')fail('invalid_claim');
        const passes=await upstream(slot,'claimable',{});
        if(!Array.isArray(passes))fail('unexpected_passes',503);
        const pass=passes.find(p=>p.credentialId===body.credentialId);
        if(!pass)fail('player_not_found',404);
        if(!Object.entries(POLICIES).every(([k,v])=>pass.policyVersions?.[k]===v))fail('unexpected_test_policy',503);
        await upstream(slot,'claim',{credentialId:pass.credentialId,policyVersions:POLICIES,
          acceptedPlayerPolicies:true,mediaConsent:body.mediaConsent});
        return await upstream(slot,'claimable',{});
      }
      if(action==='pay'){
        const rec=records.get(slot);
        if(!rec?.id||body.operationId!==rec.id)fail('operation_not_found',404);
        const current=(await state(slot)).purchase;
        if(current.state!=='reserved')return {purchase:current,pendingReservation:false};
        if(rec.paymentAttempted)fail('payment_status_required',409);
        if(body.expectedAmountCents!==current.totalAmountCents)fail('amount_changed',409);
        if(Date.parse(current.expiresAt)<=Date.now())fail('reservation_expired',409);
        if(typeof body.sourceId!=='string'||body.sourceId.length>2048||
          !/^cnon:[A-Za-z0-9_-]+$/.test(body.sourceId)||/^cnon:gift-card/i.test(body.sourceId))fail('invalid_card_token');
        // At most one attempted payment per bridge record. On uncertainty, query status only.
        // The DB independently locks payment start and Square uses the operation UUID as its idempotency key.
        rec.paymentAttempted=true;
        const op=verifyOperation(await upstream(slot,'pay',{operationId:rec.id,
          expectedAmountCents:current.totalAmountCents,sourceId:body.sourceId}));
        if(op.operationId!==rec.id||op.totalAmountCents!==current.totalAmountCents||
          op.quantity!==current.quantity)fail('unexpected_operation',503);
        return {purchase:op,pendingReservation:false,paymentAttempted:true};
      }
      if(action==='resume'){
        const rec=records.get(slot);
        if(!rec)return {purchase:null,pendingReservation:false};
        return rec.id?await state(slot):await submit(slot,rec);
      }
      // Every identity gets at most one purchase in this test session.
      // Pending reservations are recovered with the exact original idempotency key.
      if(records.has(slot))fail('use_existing_reservation',409);
      const q=verifyQuote(await upstream(null,'quote'));
      if(body.acceptedPurchasePolicies!==true||!Array.isArray(body.players)||
        body.players.length<1||body.players.length>4||body.players.length>q.remainingSeats||
        body.players[0]?.slot!==slot||new Set(body.players.map(p=>p.slot)).size!==body.players.length)
        fail('invalid_test_roster');
      const players=body.players.map(p=>{
        const profile=publicProfiles.find(x=>x.slot===p.slot);
        if(!profile||!['mens','womens'].includes(p.division))fail('invalid_test_roster');
        const {firstName,lastName,email}=profile;
        return {firstName,lastName,email,division:p.division};
      });
      if(body.expectedPricePerPlayerCents!==q.pricePerPlayerCents)fail('quote_changed',409);
      const rec={id:null,input:{requestKey:newKey(),players,policyVersions:POLICIES,acceptedPurchasePolicies:true}};
      records.set(slot,rec); // store before the first request
      return await submit(slot,rec);
    }finally{busy.delete(slot);}
  };
}
