// Run ONLY after install.sh, from the website package's lib/championship-v45.
// Synthetic isolated Auth accounts, no real emails or customer credentials.
// --pay explicitly opts into a Square Sandbox test transaction.
import {createClient} from '@supabase/supabase-js';
import {randomUUID,randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import {readSandboxConfig,buildSandboxService} from './sandbox-runtime.mjs';

const supported=new Set(['--configure','--pay']);
for(const arg of process.argv.slice(2))if(!supported.has(arg))throw new Error('Unsupported flag');
const cfg=readSandboxConfig(process.env);
const {db}=buildSandboxService(createClient,cfg);
const event='the-gallaspy-2027';
const policies={terms:'synthetic-v45-terms-1',refund:'synthetic-v45-refund-1',waiver:'synthetic-v45-waiver-1',rules:'synthetic-v45-rules-1'};
const authOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const tag=randomUUID().slice(0,12);
const say=message=>console.log('PASS: '+message);
const fail=message=>{throw new Error(message);};

async function api(channel,action,token,body,expected=200) {
 const path=channel==='native'?'/api/mobile/championship/sandbox/':'/api/invitational/sandbox/';
 const response=await fetch(cfg.origin+path+action,{
   method:action==='quote'?'GET':'POST',redirect:'error',cache:'no-store',
   headers:{'x-gallaspy-sandbox':'v45',accept:'application/json',
     ...(token?{authorization:'Bearer '+token}:{}),
     ...(action==='quote'?{}:{'content-type':'application/json'})},
   ...(action==='quote'?{}:{body:JSON.stringify(body??{})}),signal:AbortSignal.timeout(35000),
 });
 let result;try{result=await response.json();}catch{fail('Sandbox API returned non-JSON ('+action+')');}
 if(response.status!==expected) {
   // No token or response body printed. Only a constrained error code.
   const code=typeof result?.error==='string'&&/^[a-z_]{1,60}$/.test(result.error)?result.error:'unexpected_state';
   fail(action+': expected HTTP '+expected+', got '+response.status+' ('+code+')');
 }
 return result;
}
async function account(i) {
 const email='v45-'+tag+'-player-'+i+'@example.test';
 const password=randomBytes(24).toString('base64url')+'A1!';
 const {data,error}=await db.auth.admin.createUser({email,password,email_confirm:true});
 if(error||!data.user?.id)fail('Isolated test identity could not be created');
 const client=createClient(cfg.url,cfg.publicKey,authOptions);
 const signIn=await client.auth.signInWithPassword({email,password});
 if(signIn.error||!signIn.data.session?.access_token||signIn.data.user?.id!==data.user.id)
   fail('Isolated password authentication failed');
 return {email,id:data.user.id,token:signIn.data.session.access_token};
}
async function main() {
 // Never provision against a database containing historical unlinked receipts.
 const legacy=await db.from('invitational_registrations').select('id',{count:'exact',head:true})
  .is('championship_operation_id',null);
 if(legacy.error||legacy.count!==0)fail('Unexpected legacy records or missing V4.4C migration');
 if(process.argv.includes('--configure')) {
   const ops=await db.from('championship_registration_operations').select('id',{count:'exact',head:true});
   if(ops.error||ops.count!==0)fail('Configure is allowed only on a fresh isolated V4.4C database');
   const {data,error}=await db.from('championship_events').update({
     capacity:24,registration_enabled:true,square_environment:'sandbox',
     square_location_id:cfg.squareLocation,policy_versions:policies
   }).eq('event_code',event).eq('registration_enabled',false).select('event_code').single();
   if(error||data?.event_code!==event)fail('Isolated synthetic event configuration failed');
   say('Synthetic sandbox event enabled with 24 test seats, not final championship capacity');
 }
 const native=await api('native','quote');
 const website=await api('website','quote');
 assert.equal(native.eventCode,event);assert.equal(website.eventCode,event);
 assert.equal(native.registrationEnabled,true);assert.equal(website.registrationEnabled,true);
 assert.equal(native.currency,'USD');assert.equal(native.maxPlayersPerPurchase,4);
 assert.equal(native.pricePerPlayerCents,website.pricePerPlayerCents);
 assert.deepEqual(native.policyVersions,policies);
 assert.deepEqual(website.policyVersions,policies);
 say('Native and website routes return the same server quote and policies');
 const users=await Promise.all([1,2,3,4].map(account));
 say('Four synthetic accounts authenticated through isolated Supabase Auth');
 const players=users.map((u,i)=>({firstName:'Synthetic',lastName:'Player '+(i+1),email:u.email,division:i%2?'womens':'mens'}));
 const requestKey=randomUUID();
 const input={requestKey,players,policyVersions:policies,acceptedPurchasePolicies:true};
 const auth=users[0].token;
 const reserve=await api('native','reserve',auth,input);
 assert.equal(reserve.quantity,4);assert.equal(reserve.state,'reserved');
 assert.equal(reserve.totalAmountCents,4*native.pricePerPlayerCents);
 const replay=await api('native','reserve',auth,input);
 assert.equal(replay.operationId,reserve.operationId);
 say('Four-player reservation, server-calculated total and request replay verified');
 const status=await api('website','status',auth,{operationId:reserve.operationId});
 assert.equal(status.operationId,reserve.operationId);
 await api('website','status',users[1].token,{operationId:reserve.operationId},404);
 const before=await api('native','claimable',users[1].token,{});
 assert.equal(before.length,0);
 say('Cross-channel owner access works; wrong account and unpaid player credentials blocked');
 if(!process.argv.includes('--pay')){
   console.log('STOP: Payment intentionally not requested. Reservation expires normally. Run with --pay to explicitly test the Square sandbox.');
   return;
 }
 // Provider test nonce documented by Square; not generated from a real card.
 const payInput={operationId:reserve.operationId,expectedAmountCents:reserve.totalAmountCents,sourceId:'cnon:card-nonce-ok'};
 const paid=await api('website','pay',auth,payInput);
 assert.equal(paid.state,'confirmed');assert.equal(paid.paymentConfirmed,true);
 const confirmed=await api('native','status',auth,{operationId:reserve.operationId});
 assert.equal(confirmed.state,'confirmed');
 assert.equal(confirmed.players.length,4);
 assert.equal(new Set(confirmed.players.map(p=>p.credentialId)).size,4);
 assert.ok(confirmed.registrationNumber);
 // Deliberately replay the same logical operation, never a new payment operation.
 const paidReplay=await api('native','pay',auth,payInput);
 assert.equal(paidReplay.state,'confirmed');
 const receipts=await db.from('invitational_registrations').select('id',{count:'exact',head:true})
  .eq('championship_operation_id',reserve.operationId);
 assert.equal(receipts.error,null);assert.equal(receipts.count,1);
 say('Square sandbox transaction completed, with one persisted receipt and four credentials');
 const getClaims=await Promise.all(users.map(u=>api('native','claimable',u.token,{})));
 for(let i=0;i<4;i++){
  assert.equal(getClaims[i].length,1);
  assert.equal(getClaims[i][0].credentialId,confirmed.players[i].credentialId);
 }
 await api('native','claim',users[1].token,{credentialId:confirmed.players[0].credentialId,
   policyVersions:policies,acceptedPlayerPolicies:true,mediaConsent:false},404);
 const claims=await Promise.all(users.map((u,i)=>api('native','claim',u.token,{
   credentialId:confirmed.players[i].credentialId,policyVersions:policies,acceptedPlayerPolicies:true,mediaConsent:false
 })));
 assert.ok(claims.every((p,i)=>p.claimed===true&&p.credentialId===confirmed.players[i].credentialId));
 say('Each golfer independently claimed the correct credential; wrong-player claim rejected');
 console.log('PASS: V4.5A END-TO-END SANDBOX SMOKE');
 console.log('PASS: No real funds or production registration records used');
}
main().catch(error=>{
 // The reporter must never dump auth/provider objects, request headers, or secrets.
 console.error('FAIL:',error instanceof Error?error.message:'Unexpected sandbox smoke failure');
 process.exitCode=1;
});
