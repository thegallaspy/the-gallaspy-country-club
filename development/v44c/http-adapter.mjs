// Optional server route wiring for the sandbox integration. Deliberately not
// installed under app/api; integrate against the latest Mac sources first.
import {RegistrationError} from './registration-service.mjs';

const MAX_BODY_BYTES=16*1024;
function json(body,status=200){
 return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
async function limitedJSON(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))
  throw new RegistrationError('json_required',415);
 const size=request.headers.get('content-length');
 if(size!==null && (!/^\d+$/.test(size)||Number(size)>MAX_BODY_BYTES))
  throw new RegistrationError('request_too_large',413);
 if(!request.body) throw new RegistrationError('invalid_request',400);
 const reader=request.body.getReader();let chunks=[],n=0;
 try {
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   n+=value.byteLength;
   if(n>MAX_BODY_BYTES){await reader.cancel();throw new RegistrationError('request_too_large',413);}
   chunks.push(value);
  }
  const bytes=new Uint8Array(n);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!data||typeof data!=='object'||Array.isArray(data)) throw new Error('invalid JSON object');
  return data;
 }catch(error){
  if(error instanceof RegistrationError)throw error;
  throw new RegistrationError('invalid_json',400);
 }finally{reader.releaseLock();}
}
// Each route binding sets a trusted channel and action in code. The public API
// contains no worker/reconcile action; deploy authenticated rate limits before
// exposure. Website sends explicit bearer auth; no ambient cookie auth.
export function createHandler(service,{channel,action}){
 if(!['website','native'].includes(channel)||
   !['quote','reserve','pay','status','claimable','claim'].includes(action))
  throw new Error('Invalid championship route binding');
 return async request=>{
  try{
   if(action==='quote'){
    if(request.method!=='GET')return json({error:'method_not_allowed'},405);
    return json(await service.quote());
   }
   if(request.method!=='POST')return json({error:'method_not_allowed'},405);
   const input=await limitedJSON(request);
   const bearer=request.headers.get('authorization');
   let result;
   switch(action){
    case 'reserve': result=await service.reserve(bearer,input,channel);break;
    case 'pay': result=await service.pay(bearer,input);break;
    case 'status': result=await service.getPurchase(bearer,input.operationId);break;
    case 'claimable': result=await service.claimablePlayers(bearer);break;
    case 'claim': result=await service.claim(bearer,input);break;
   }
   if(action==='pay'&&result.state==='processing')return json(result,202);
   if((action==='pay'||action==='reserve')&&['expired','failed'].includes(result.state))return json(result,409);
   return json(result);
  }catch(error){
   if(error instanceof RegistrationError)return json({error:error.code},error.status);
   // Never echo request body, raw Square response, token or DB error.
   return json({error:'registration_service_unavailable'},503);
  }
 };
}
