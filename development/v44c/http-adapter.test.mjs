import test from 'node:test';
import assert from 'node:assert/strict';
import {createHandler} from './http-adapter.mjs';
const body=(data)=>new Request('https://example.test/api',{method:'POST',headers:{'content-type':'application/json',
 authorization:'Bearer fake-test'},body:JSON.stringify(data)});
test('trusted channel and no-store; ignores caller-supplied channel',async()=>{
 const handler=createHandler({reserve:async(auth,input,channel)=>({auth,channel})},{channel:'native',action:'reserve'});
 const response=await handler(body({channel:'website'}));
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.equal((await response.json()).channel,'native');
});
test('uncertain payment returns HTTP 202, never success or retry instruction',async()=>{
 const handler=createHandler({pay:async()=>({state:'processing',requiresReconciliation:true})},{channel:'native',action:'pay'});
 const response=await handler(body({}));
 assert.equal(response.status,202);assert.equal((await response.json()).requiresReconciliation,true);
});
test('rejects oversized JSON and forbids mounting reconciliation',async()=>{
 assert.throws(()=>createHandler({}, {channel:'native',action:'reconcileFromSquare'}));
 const handler=createHandler({pay:async()=>{throw Error('must not execute')}},{channel:'native',action:'pay'});
 const response=await handler(body({token:'x'.repeat(20000)}));
 assert.equal(response.status,413);
});
