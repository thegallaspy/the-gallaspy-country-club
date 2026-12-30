const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function falconActor(user,membership){
  return typeof user?.id==='string'&&uuid.test(user.id)&&!!user.email_confirmed_at&&user.is_anonymous!==true&&
    membership?.success===true&&membership?.access?.can_access_falcon_collection===true?user.id:null;
}
export async function falconCookieAllows(mode,payload,lookup){
  if(!payload||payload.access!=='falcon-society'||!['disabled','enforce'].includes(mode))return false;
  const bound=payload.version===2&&typeof payload.sub==='string'&&uuid.test(payload.sub);
  if(!bound)return mode==='disabled'&&payload.version===undefined&&payload.sub===undefined;
  // Even if enforcement is rolled back, never downgrade an identity-bound cookie.
  try{return await lookup()===payload.sub;}catch{return false;}
}
