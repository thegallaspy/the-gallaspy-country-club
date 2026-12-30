import test from 'node:test';
import assert from 'node:assert/strict';
import {readQueueView} from './queue-view.mjs';
const row={id:'00000000-0000-4000-8000-000000000001',status:'requested',requestedAt:'2026-12-23T12:00:00Z',
  dueAt:'2026-12-30T12:00:00Z',assignment:'unclaimed',ownRequest:false};
const summary={pending:1,unclaimed:1,dueWithin24h:1,overdue:0,nextDue:row.dueAt};
const payload={success:true,requests:[row],summary,truncated:false};
const response=(p,status=200)=>Response.json(p,{status});
test('access denial and server failure do not become zero cases',async()=>{
  for(const [status,state] of [[401,'signed-out'],[403,'denied'],[503,'unavailable'],[201,'unavailable']])
    assert.deepEqual(await readQueueView(response(payload,status)),{state});
});
test('whitelist strips customer and internal data',async()=>{
  const p={...payload,requests:[{...row,email:'synthetic@example.test',user_id:'private',lease:'secret'}],summary:{...summary,private:'secret'}};
  assert.deepEqual(await readQueueView(response(p)),{state:'ready',requests:[row],summary,truncated:false,inconsistent:false});
});
test('malformed payload or unexpected status fails closed',async()=>{
  for(const p of [{...payload,success:false},{...payload,truncated:null},{...payload,summary:{...summary,overdue:2}},
    {...payload,requests:[{...row,id:'bad'}]},{...payload,requests:[row,row]},
    {...payload,requests:[{...row,dueAt:row.requestedAt}]},{...payload,requests:[{...row,ownRequest:'false'}]}])
    assert.deepEqual(await readQueueView(response(p)),{state:'unavailable'});
  assert.deepEqual(await readQueueView(new Response('invalid')),{state:'unavailable'});
});
test('confirmed empty queue differs from unavailable or conflicting snapshot',async()=>{
  const empty={pending:0,unclaimed:0,dueWithin24h:0,overdue:0,nextDue:null};
  const actual=await readQueueView(response({...payload,requests:[],summary:empty}));
  assert.equal(actual.state,'ready'); assert.equal(actual.inconsistent,false);
  assert.equal((await readQueueView(response({...payload,requests:[]}))).inconsistent,true);
});
test('queue truncation and independent handling remain visible',async()=>{
  const p={...payload,truncated:true,requests:[{...row,ownRequest:true}],summary:{...summary,pending:101,unclaimed:101}};
  const v=await readQueueView(response(p)); assert.equal(v.state,'ready');assert.equal(v.truncated,true);assert.equal(v.requests[0].ownRequest,true);
});
test('existing authenticated operator handler feeds the view without leaking account identity',async()=>{
  const {handleOperator}=await import('./operator.mjs');
  const actor='00000000-0000-4000-8000-000000000011',other='00000000-0000-4000-8000-000000000012';
  const req=new Request('https://example.test/admin',{headers:{Authorization:'Bearer fake-test-token'}});
  const deps={authenticate:async()=>({id:actor,email_confirmed_at:'2026-12-23T12:00:00Z',is_anonymous:false}),
    operatorGrant:async()=>true,
    list:async()=>[{id:row.id,user_id:other,status:'requested',requested_at:row.requestedAt,due_at:row.dueAt,operator_id:null,lease_until:null}],
    summary:async()=>({pending:1,unclaimed:1,due_within_24h:1,overdue:0,next_due:row.dueAt})};
  const v=await readQueueView(await handleOperator(req,deps,new Set([actor])));
  assert.equal(v.state,'ready');assert.deepEqual(v.requests,[row]);assert.ok(!JSON.stringify(v).includes(other));
  assert.deepEqual(await readQueueView(await handleOperator(req,{...deps,operatorGrant:async()=>false},new Set([actor]))),{state:'denied'});
});
