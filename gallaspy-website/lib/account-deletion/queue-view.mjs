// Whitelist the queue fields for a read-only, server-rendered staff dashboard.
// No account identifiers, email addresses, lease secrets, or errors are rendered.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const count=v=>Number.isSafeInteger(v)&&v>=0;
export async function readQueueView(response){
  if(response.status===401)return {state:'signed-out'};
  if(response.status===403)return {state:'denied'};
  if(response.status!==200)return {state:'unavailable'};
  try{
    const p=await response.json(), s=p?.summary;
    if(p?.success!==true||!Array.isArray(p.requests)||p.requests.length>100||typeof p.truncated!=='boolean'||
      !s||!['pending','unclaimed','dueWithin24h','overdue'].every(k=>count(s[k]))||
      s.unclaimed>s.pending||s.overdue+s.dueWithin24h>s.pending||
      (s.pending===0?s.nextDue!==null:!date(s.nextDue)))return {state:'unavailable'};
    const seen=new Set();
    const requests=p.requests.map(r=>{
      if(!r||typeof r.id!=='string'||!uuid.test(r.id)||seen.has(r.id.toLowerCase())||
        !['requested','processing'].includes(r.status)||!date(r.requestedAt)||!date(r.dueAt)||
        Date.parse(r.dueAt)<=Date.parse(r.requestedAt)||
        !['mine','assigned','unclaimed'].includes(r.assignment)||typeof r.ownRequest!=='boolean')throw Error('invalid queue');
      seen.add(r.id.toLowerCase());
      return {id:r.id,status:r.status,requestedAt:r.requestedAt,dueAt:r.dueAt,assignment:r.assignment,ownRequest:r.ownRequest};
    });
    // Concurrent reads may disagree. Never report a definitively empty queue
    // if the list and aggregate have different snapshots.
    const inconsistent=(s.pending===0)!==(requests.length===0);
    return {state:'ready',requests,summary:{pending:s.pending,unclaimed:s.unclaimed,
      dueWithin24h:s.dueWithin24h,overdue:s.overdue,nextDue:s.nextDue},truncated:p.truncated,inconsistent};
  }catch{return {state:'unavailable'};}
}
