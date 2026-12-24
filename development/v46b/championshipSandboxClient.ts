// Native development transport only; no service keys, live account sessions,
// production URL, card data, or public tunnel.
export type Profile={slot:number;firstName:string;lastName:string;email:string};
export type Division='mens'|'womens';
export type Quote={eventCode:string;currency:'USD';pricePerPlayerCents:number;remainingSeats:number;maxPlayersPerPurchase:4;registrationEnabled:true};
export type Operation={registrationNumber?:string;operationId:string;state:'reserved'|'processing'|'confirmed'|'expired'|'failed';quantity:number;pricePerPlayerCents:number;totalAmountCents:number;currency:'USD';expiresAt:string;paymentConfirmed:boolean};
export type PurchaseState={purchase:Operation|null;pendingReservation:boolean;paymentAttempted?:boolean};
export type Connection={origin:string;pair:string;secure?:boolean};
export type TestSession={sessionId:string;profiles:Profile[];quote:Quote;checkout:boolean;applicationId?:string};
export type PlayerInput={slot:number;division:Division};
export type TestPass={credentialId:string;firstName:string;lastName:string;division:Division;claimed:boolean};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v);
const prices=[10000,15000,20000];
const safeError=()=>new Error('Unexpected response from the local test server.');
export function parseConnection(origin:string,pair:string,expectedOrigin?:string):Connection{
  const candidate=origin.trim();
  if(/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.ts\.net:8443$/.test(candidate)&&
    candidate===expectedOrigin&&/^[a-f0-9]{32}$/i.test(pair.trim()))
    return {origin:candidate,pair:pair.trim().toLowerCase(),secure:true};
  const m=/^http:\/\/(\d{1,3}(?:\.\d{1,3}){3}):8091\/?$/.exec(origin.trim());
  if(!m||!pair.trim().match(/^[a-f0-9]{32}$/i))throw new Error('Enter the private URL and pairing code from your Mac.');
  const n=m[1].split('.').map(Number);
  const privateIp=n.every(x=>x>=0&&x<=255)&&n.join('.')===m[1]&&(
    m[1]==='127.0.0.1'||n[0]===10||(n[0]===172&&n[1]>=16&&n[1]<=31)||(n[0]===192&&n[1]===168));
  if(!privateIp)throw new Error('Only a private IPv4 test bridge on port 8091 is allowed.');
  return {origin:'http://'+m[1]+':8091',pair:pair.trim().toLowerCase()};
}
export function verifyQuote(value:unknown):Quote{
  if(!obj(value)||value.eventCode!=='the-gallaspy-2027'||value.currency!=='USD'||
    value.maxPlayersPerPurchase!==4||value.registrationEnabled!==true||
    !prices.includes(Number(value.pricePerPlayerCents))||typeof value.pricePerPlayerCents!=='number'||
    typeof value.remainingSeats!=='number'||!Number.isInteger(value.remainingSeats)||value.remainingSeats<0||value.remainingSeats>24)
    throw safeError();
  return value as unknown as Quote;
}
export function verifySession(value:unknown):TestSession{
  if(!obj(value)||!uuid(value.sessionId)||!Array.isArray(value.profiles)||value.profiles.length!==5)throw safeError();
  const profiles=value.profiles.map((p):Profile=>{
    if(!obj(p)||typeof p.slot!=='number'||!Number.isInteger(p.slot)||p.slot<1||p.slot>5||
      typeof p.firstName!=='string'||typeof p.lastName!=='string'||typeof p.email!=='string'||
      !/^v46-[a-f0-9]+-golfer-[1-5]@example\.test$/.test(p.email))throw safeError();
    return {slot:p.slot,firstName:p.firstName,lastName:p.lastName,email:p.email};
  });
  if(new Set(profiles.map(p=>p.slot)).size!==5||new Set(profiles.map(p=>p.email)).size!==5)throw safeError();
  if(value.checkout===true&&(typeof value.applicationId!=='string'||!/^sandbox-sq0idb-[A-Za-z0-9_-]+$/.test(value.applicationId)))throw safeError();
  return {sessionId:value.sessionId,profiles,quote:verifyQuote(value.quote),
    checkout:value.checkout===true,applicationId:value.checkout===true?value.applicationId as string:undefined};
}
export function verifyState(value:unknown):PurchaseState{
  if(!obj(value)||typeof value.pendingReservation!=='boolean')throw safeError();
  if(value.purchase===null)return {purchase:null,pendingReservation:value.pendingReservation};
  const op=value.purchase;
  if(!obj(op)||!uuid(op.operationId)||value.pendingReservation||typeof op.state!=='string'||
    !['reserved','processing','confirmed','expired','failed'].includes(op.state)||typeof op.quantity!=='number'||
    !Number.isInteger(op.quantity)||op.quantity<1||op.quantity>4||typeof op.pricePerPlayerCents!=='number'||
    !prices.includes(op.pricePerPlayerCents)||op.totalAmountCents!==op.pricePerPlayerCents*op.quantity||
    op.currency!=='USD'||typeof op.expiresAt!=='string'||!Number.isFinite(Date.parse(op.expiresAt))||
    op.paymentConfirmed!==(op.state==='confirmed'))throw safeError();
  if(value.paymentAttempted!==undefined&&typeof value.paymentAttempted!=='boolean')throw safeError();
  if(op.registrationNumber!==undefined&&(typeof op.registrationNumber!=='string'||op.registrationNumber.length>80))throw safeError();
  return {purchase:op as unknown as Operation,pendingReservation:false,paymentAttempted:value.paymentAttempted===true};
}
export function verifyPasses(value:unknown):TestPass[]{
  if(!Array.isArray(value))throw safeError();
  return value.map((p):TestPass=>{
    if(!obj(p)||!uuid(p.credentialId)||typeof p.firstName!=='string'||typeof p.lastName!=='string'||
      (p.division!=='mens'&&p.division!=='womens')||typeof p.claimed!=='boolean')throw safeError();
    return {credentialId:p.credentialId,firstName:p.firstName,lastName:p.lastName,division:p.division,claimed:p.claimed};
  });
}
type Action='bootstrap'|'quote'|'reserve'|'resume'|'state'|'claimable'|'pay'|'claim';
const messages:Record<string,string>={
  pairing_required:'The pairing code was rejected.',test_session_expired:'The Mac test session expired. Restart the bridge when no reservation is unresolved.',
  quote_changed:'The server price changed. Refresh the quote first.',operation_busy:'A request is still in progress. Check the existing reservation.',
  use_existing_reservation:'An existing reservation must be checked or resumed.',invalid_test_roster:'Check the test roster and available seats.',
  capacity_unavailable:'There are not enough test seats.',player_already_reserved:'A golfer is already reserved.',
  payment_status_required:'A payment attempt exists. Refresh status; do not pay again.',
  amount_changed:'The reserved total changed. Refresh server status.',
  reservation_expired:'This reservation expired. No payment may start.',
  player_not_found:'No confirmed pass belongs to this test identity.',
  local_api_unreachable:'The local registration API is unavailable.',
};
export async function callBridge(connection:Connection,action:Action,slot:number,body:object={},expectedOrigin?:string):Promise<unknown>{
  const config=parseConnection(connection.origin,connection.pair,expectedOrigin);
  if((action==='pay'||action==='claim')&&!config.secure)throw new Error('Secure HTTPS checkout is required.');
  if(!config.secure&&'sourceId' in body)throw new Error('Card tokens are prohibited on the HTTP test bridge.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),40000);
  try{
    const res=await fetch(config.origin+(config.secure?'/v46b/':'/v46/')+action,{method:'POST',redirect:'error',
      headers:{'content-type':'application/json','x-gallaspy-v46-pair':config.pair,'x-gallaspy-v46-persona':String(slot)},
      body:JSON.stringify(body),signal:controller.signal});
    const data:unknown=await res.json();
    if(!res.ok){
      const code=obj(data)&&typeof data.error==='string'?data.error:'';
      throw new Error(messages[code]||'The isolated test request was not confirmed.');
    }
    return data;
  }catch(error){
    if(error instanceof Error&&Object.values(messages).includes(error.message))throw error;
    throw new Error('Test connection or request not confirmed. Check the Mac bridge and existing reservation.');
  }finally{clearTimeout(timer);}
}
