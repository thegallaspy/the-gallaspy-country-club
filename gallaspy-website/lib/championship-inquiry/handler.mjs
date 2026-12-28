import {createHash} from 'node:crypto';

const eventCode='the-gallaspy-2027';
const packages=new Set(['presenting','championship','official_event','hole','junior_falcon','marketplace_vendor','custom']);
const fields={companyName:160,contactName:160,email:254,phone:32,website:300,industry:100,estimatedBudget:100,partnershipType:100,proposedActivation:1500,message:3000,sponsorshipInterest:60,preferredContactMethod:10};
const optional=new Set(['website','proposedActivation','message']);
const headers={'Cache-Control':'private, no-store, max-age=0'};
const json=(body,status=200)=>Response.json(body,{status,headers});
class RequestError extends Error {constructor(status){super('Invalid request');this.status=status}}

export function normalizeInquiry(body,verifiedEmail){
  if(!body||typeof body!=='object'||Array.isArray(body)||body.contactConsent!==true||
    Object.keys(body).some(k=>!Object.hasOwn(fields,k)&&k!=='contactConsent'))throw new RequestError(422);
  const values={};
  for(const [key,max] of Object.entries(fields)){
    const raw=body[key];
    if(typeof raw!=='string')throw new RequestError(422);
    const value=raw.trim();
    if(value.length>max||(!value&&!optional.has(key))||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value))throw new RequestError(422);
    values[key]=value;
  }
  values.email=values.email.toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)||
    !/^[+()0-9.\s-]{7,32}$/.test(values.phone)||values.phone.replace(/\D/g,'').length<7||
    !packages.has(values.sponsorshipInterest)||!['email','phone'].includes(values.preferredContactMethod))throw new RequestError(422);
  if(values.email!==verifiedEmail.trim().toLowerCase())throw new RequestError(403);
  if(values.website){
    let u;try{u=new URL(values.website)}catch{throw new RequestError(422)}
    if(!['http:','https:'].includes(u.protocol)||!u.hostname.includes('.')||u.username||u.password)throw new RequestError(422);
  }
  return {...values,contactConsent:true};
}
async function readBody(request){
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new RequestError(415);
  if(Number(request.headers.get('content-length')||0)>16000)throw new RequestError(413);
  if(!request.body)throw new RequestError(400);
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,raw='';
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>16000){await reader.cancel();throw new RequestError(413)}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    return JSON.parse(raw);
  }catch(e){if(e instanceof RequestError)throw e;throw new RequestError(400)}
  finally{reader.releaseLock()}
}
export function availability(available){return json({success:true,eventCode,contractVersion:1,authenticationRequired:true,available:available===true})}
export async function handleInquiry(request,deps){
  try {
    if(request.method==='GET')return availability(await deps.ready());
    if(request.method!=='POST')return json({success:false,error:'Method not allowed.'},405);
    if(!await deps.ready())return json({success:false,error:'Inquiry service unavailable.'},503);
    const token=request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    if(!token||token.length>8192)return json({success:false,error:'Authentication required.'},401);
    const user=await deps.authenticate(token);
    if(!user)return json({success:false,error:'Authentication required.'},401);
    if(user.is_anonymous||!user.email_confirmed_at||!user.email||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id||''))return json({success:false,error:'Verified account required.'},403);
    const payload=normalizeInquiry(await readBody(request),user.email);
    // Canonical field order + verified identity; a retry after lost response returns the same reference.
    const fingerprint=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const saved=await deps.persist(user.id,fingerprint,payload);
    if(saved?.status==='limited')return json({success:false,error:'Submission limit reached.'},429);
    if(!['created','replayed'].includes(saved?.status)||!/^GAL27-[A-F0-9]{32}$/.test(saved?.applicationReference||''))throw new Error('Unverified storage result');
    return json({success:true,applicationReference:saved.applicationReference},saved.status==='created'?201:200);
  }catch(e){
    const status=e instanceof RequestError?e.status:503;
    return json({success:false,error:status===503?'Inquiry service unavailable.':'Review your inquiry or account details.'},status);
  }
}
