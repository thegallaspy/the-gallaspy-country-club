import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCheckoutCollector} from './nativeCheckoutCore.ts';
const base={dev:true,platform:'ios',applicationId:'sandbox-sq0idb-test',flag:true};
test('nonce submitted exactly once only after card entry closes',async()=>{
 const collect=createCheckoutCollector();let complete,submit=0;
 const run=collect({...base,loadSdk:async()=>({initialize:async()=>{},start:async cb=>{cb({nonce:'cnon:test'});cb({nonce:'cnon:duplicate'});},complete:async cb=>{complete=cb;}}),
 submit:async nonce=>{assert.equal(nonce,'cnon:test');submit++;}});
 await new Promise(r=>setImmediate(r));assert.equal(submit,0);
 assert.equal(await collect({...base,loadSdk:async()=>{throw Error('blocked');}}),'busy');
 complete();complete();assert.equal(await run,'submitted');assert.equal(submit,1);
});
test('tokenization only, cancel and failure are not payment success',async()=>{
 const collect=createCheckoutCollector();
 const sdk=(nonce)=>async()=>({initialize:async()=>{},start:async(onNonce,onCancel)=>nonce===null?onCancel():onNonce({nonce}),complete:async cb=>cb()});
 assert.equal(await collect({...base,loadSdk:sdk('cnon:test')}),'tokenized');
 let count=0;const submit=async()=>{count++;};
 assert.equal(await collect({...base,loadSdk:sdk(null),submit}),'canceled');
 assert.equal(await collect({...base,loadSdk:sdk('bad'),submit}),'failed');
 assert.equal(count,0);
 assert.equal(await collect({...base,applicationId:'live',loadSdk:sdk('cnon:test'),submit}),'unavailable');
 assert.equal(await collect({...base,loadSdk:sdk('cnon:test'),submit:async()=>{throw Error('uncertain');}}),'failed');
});
