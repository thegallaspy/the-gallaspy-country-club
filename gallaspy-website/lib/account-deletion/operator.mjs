// Server-only scoped account deletion coordination. No live deletion or completion action.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REASONS=new Set(['handoff','billing','identity','storage','retention','other']);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const send=(body,status=200)=>Response.json(body,{status,headers});
const fail=(status,error)=>send({success:false,error},status);
const unavailable=()=>fail(503,'Account deletion administration is unavailable.');
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
export function operatorConfig(env) {
  if(env.GALLASPY_ACCOUNT_DELETION_OPERATIONS_ENABLED!=='true'||
    (env.VERCEL_ENV&&env.VERCEL_ENV!=='production'))return null;
  const ids=(env.GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS||'').split(',').map(v=>v.trim().toLowerCase());
  if(ids.length<1||ids.length>10||ids.some(v=>!UUID.test(v))||new Set(ids).size!==ids.length)return null;
  return new Set(ids);
}
async function body(req) {
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Error('json');
  const r=req.body?.getReader();if(!r)throw Error('body');
  let n=0,s='';const d=new TextDecoder('utf-8',{fatal:true});
  try {
    for(;;){const {value,done}=await r.read();if(done)break;n+=value.byteLength;if(n>1024)throw Error('length');s+=d.decode(value,{stream:true});}
    s+=d.decode();return JSON.parse(s);
  }catch(e){await r.cancel().catch(()=>{});throw e;}finally{r.releaseLock();}
}
function rowForOperator(row,actor) {
  if(!row||!UUID.test(row.id)||!['requested','processing'].includes(row.status)||
     !validDate(row.requested_at)||!validDate(row.due_at)||
     !UUID.test(row.user_id)|| (row.operator_id!==null&&!UUID.test(row.operator_id))||
     (row.lease_until!==null&&!validDate(row.lease_until)))throw Error('invalid row');
  const active=row.operator_id!==null&&row.lease_until!==null&&Date.parse(row.lease_until)>Date.now();
  return {id:row.id,status:row.status,requestedAt:row.requested_at,dueAt:row.due_at,
    assignment:active?(row.operator_id===actor?'mine':'assigned'):'unclaimed',
    ownRequest:row.user_id===actor};
}
function normalizeSummary(s){
  if(!s||!['pending','unclaimed','due_within_24h','overdue'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)||
    s.unclaimed>s.pending||s.due_within_24h+s.overdue>s.pending||
    (s.pending===0?s.next_due!==null:!validDate(s.next_due)))throw Error('invalid summary');
  return {pending:s.pending,unclaimed:s.unclaimed,dueWithin24h:s.due_within_24h,overdue:s.overdue,nextDue:s.next_due};
}
function normalizeInventory(rows){
  if(!Array.isArray(rows)||rows.length>500)throw Error('invalid inventory');
  const ident=/^[A-Za-z_][A-Za-z0-9_]{0,62}$/;
  const actions=new Set(['NO ACTION','RESTRICT','CASCADE','SET NULL','SET DEFAULT','UNKNOWN']);
  return rows.map(row=>{
    if(!row||typeof row.relation_name!=='string'||!row.relation_name.startsWith('public.')||
       !ident.test(row.relation_name.slice(7))||typeof row.column_name!=='string'||!ident.test(row.column_name)||
       !actions.has(row.delete_action)||!['direct_fk_count_only','unreadable_requires_review'].includes(row.coverage)||
       (row.coverage==='direct_fk_count_only'?!Number.isSafeInteger(row.matched_rows)||row.matched_rows<0:row.matched_rows!==null))
       throw Error('invalid inventory row');
    return {relation:row.relation_name,column:row.column_name,deleteAction:row.delete_action,matchedRows:row.matched_rows,coverage:row.coverage};
  });
}
// All identities and permissions come from server adapters, never client fields.
export async function handleOperator(req,deps,allowed) {
  if(!(allowed instanceof Set)||allowed.size===0)return unavailable();
  if(!['GET','POST'].includes(req.method))return fail(405,'Method not allowed.');
  const bearer=req.headers.get('authorization')?.match(/^Bearer ([^\s]{1,8192})$/);
  if(!bearer)return fail(401,'Sign in required.');
  try {
    const u=await deps.authenticate(bearer[1]);
    if(!u||!UUID.test(u.id)||!validDate(u.email_confirmed_at)||u.is_anonymous!==false||u.deleted_at||
      (u.banned_until&&(!validDate(u.banned_until)||Date.parse(u.banned_until)>Date.now())))return fail(401,'Verified account required.');
    const actor=u.id.toLowerCase();
    if(!allowed.has(actor)||await deps.operatorGrant(actor)!==true)return fail(403,'Authorized account-deletion operator required.');
    if(req.method==='GET'){
      const [rows,summary]=await Promise.all([deps.list(),deps.summary()]);
      if(!Array.isArray(rows)||rows.length>101)throw Error('invalid list');
      const requests=rows.slice(0,100).map(row=>rowForOperator(row,actor));
      return send({success:true,requests,summary:normalizeSummary(summary),truncated:rows.length===101});
    }
    let input;try{input=await body(req);}catch{return fail(400,'Invalid request.');}
    if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.requestId!=='string'||!UUID.test(input.requestId))return fail(400,'Invalid request.');
    const keys=Object.keys(input).sort().join(',');
    const claim=input.action==='claim'&&keys==='action,requestId';
    const renewal=input.action==='renew'&&keys==='action,lease,requestId'&&typeof input.lease==='string'&&UUID.test(input.lease);
    const release=input.action==='release'&&keys==='action,lease,reason,requestId'&&typeof input.lease==='string'&&UUID.test(input.lease)&&REASONS.has(input.reason);
    const inventory=input.action==='inventory'&&keys==='action,lease,requestId'&&typeof input.lease==='string'&&UUID.test(input.lease);
    if(!claim&&!renewal&&!release&&!inventory)return fail(400,'Invalid request.');
    const target=await deps.target(input.requestId);
    if(!target||!UUID.test(target.user_id)||!['requested','processing'].includes(target.status))return fail(409,'Request is unavailable.');
    if(target.user_id.toLowerCase()===actor)return fail(403,'An independent operator must handle this request.');
    if(target.privileged!==false)return fail(403,'Independent governance review is required.');
    if(inventory){
      const rows=normalizeInventory(await deps.inventory(input.requestId,actor,input.lease));
      return send({success:true,requestId:input.requestId,coverage:'direct_public_uuid_foreign_keys_only',
        readyToDelete:false,rows});
    }
    if(claim){
      const lease=await deps.claim(input.requestId,actor);
      if(lease===null)return fail(409,'Request is unavailable or already assigned.');
      if(typeof lease!=='string'||!UUID.test(lease))throw Error('invalid lease');
      return send({success:true,requestId:input.requestId,lease});
    }
    const ok=renewal?await deps.renew(input.requestId,actor,input.lease):await deps.release(input.requestId,actor,input.lease,input.reason);
    if(ok!==true)return fail(409,'Lease unavailable or expired.');
    return send({success:true,requestId:input.requestId});
  }catch{return unavailable();}
}

