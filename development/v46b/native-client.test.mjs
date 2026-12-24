import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseConnection,verifyQuote,verifyState,verifySession,verifyPasses} from './championshipSandboxClient.ts';
const pair='a'.repeat(32);
const quote={eventCode:'the-gallaspy-2027',currency:'USD',pricePerPlayerCents:10000,maxPlayersPerPurchase:4,registrationEnabled:true,remainingSeats:24};
const id='11111111-1111-4111-8111-111111111111';
const op={operationId:id,state:'reserved',quantity:4,pricePerPlayerCents:10000,totalAmountCents:40000,currency:'USD',expiresAt:'2026-12-23T22:00:00Z',paymentConfirmed:false};
test('local addresses only; reject hosted, altered port, paths and traversal',()=>{
 for(const origin of ['http://127.0.0.1:8091','http://192.168.1.2:8091','http://10.0.1.1:8091','http://172.31.0.1:8091/'])assert.equal(parseConnection(origin,pair).pair,pair);
 for(const origin of ['https://thegallaspy.com','http://127.0.0.1:8090','http://0.0.0.0:8091','http://8.8.8.8:8091','http://192.168.1.2:8091/x','http://192.168.1.2:8091@attacker.com','http://192.168.1.02:8091'])assert.throws(()=>parseConnection(origin,pair));
 assert.throws(()=>parseConnection('http://127.0.0.1:8091','bad'));
});
test('server quote and reservation values must be internally consistent',()=>{
 assert.equal(verifyQuote(quote).pricePerPlayerCents,10000);
 assert.throws(()=>verifyQuote({...quote,pricePerPlayerCents:'10000'}));
 assert.throws(()=>verifyQuote({...quote,registrationEnabled:false}));
 assert.equal(verifyState({purchase:op,pendingReservation:false}).purchase.totalAmountCents,40000);
 assert.throws(()=>verifyState({purchase:{...op,totalAmountCents:10000},pendingReservation:false}));
 assert.throws(()=>verifyState({purchase:{...op,paymentConfirmed:true},pendingReservation:false}));
 assert.throws(()=>verifyState({purchase:op,pendingReservation:true}));
 assert.deepEqual(verifyState({purchase:null,pendingReservation:true}),{purchase:null,pendingReservation:true});
});
test('only isolated synthetic test profiles and valid credential structure',()=>{
 const profiles=Array.from({length:5},(_,i)=>({slot:i+1,email:'v46-abcdef-golfer-'+(i+1)+'@example.test',firstName:'Synthetic',lastName:'Golfer '+(i+1)}));
 assert.equal(verifySession({sessionId:id,profiles,quote}).profiles.length,5);
 assert.throws(()=>verifySession({sessionId:id,profiles:[...profiles.slice(0,4),{...profiles[4],email:'real@example.com'}],quote}));
 assert.deepEqual(verifyPasses([]),[]);
 assert.throws(()=>verifyPasses([{credentialId:'not-a-credential'}]));
});
test('secure origin must be exactly configured; no payment or claim over HTTP',async()=>{
 const {callBridge}=await import('./championshipSandboxClient.ts');
 const origin='https://test.tailnet-name.ts.net:8443';
 assert.equal(parseConnection(origin,pair,origin).secure,true);
 for(const other of [origin+'/','https://other.tailnet-name.ts.net:8443','https://test.tailnet-name.ts.net','https://test.tailnet-name.ts.net:8443@evil.com'])assert.throws(()=>parseConnection(other,pair,origin));
 assert.throws(()=>parseConnection(origin,pair));
 const lan=parseConnection('http://192.168.1.2:8091',pair);
 const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw new Error('must not run');};
 try{
  await assert.rejects(callBridge(lan,'pay',1,{sourceId:'cnon:example'}),/Secure HTTPS/);
  await assert.rejects(callBridge(lan,'claim',1,{}),/Secure HTTPS/);
  await assert.rejects(callBridge(lan,'reserve',1,{sourceId:'cnon:example'}),/prohibited/);
  assert.equal(calls,0);
 }finally{globalThis.fetch=old;}
});
