// The caller has authenticated this exact UUID with the relevant Auth project.
// This is an additional deny-only gate, never a grant of role or membership.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowed=()=>({ok:true});
const denied=()=>({ok:false,status:403,code:'ACCOUNT_CLOSED',message:'Your account access has ended. Contact club support for any remaining paid obligations.'});
const unavailable=()=>({ok:false,status:503,code:'ACCOUNT_ACCESS_UNAVAILABLE',message:'Account access verification is temporarily unavailable.'});
export function cutoffMode(env){
  if(env.GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED==='true')return 'enforce';
  // Do not allow an enabled closure system to operate with its guard missing.
  if(env.GALLASPY_ACCOUNT_DELETION_ENABLED==='true'||
     (env.GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED!==undefined&&env.GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED!=='false'))return 'invalid';
  return 'disabled';
}
export async function decideAccountAccess(env, verifiedUserId, lookup){
  if(typeof verifiedUserId!=='string'||!uuid.test(verifiedUserId))return unavailable();
  const mode=cutoffMode(env);
  if(mode==='disabled')return allowed();
  if(mode!=='enforce')return unavailable();
  try{
    const result=await lookup(verifiedUserId);
    if(!result||result.error||typeof result.data!=='boolean')return unavailable();
    return result.data===true?allowed():denied();
  }catch{return unavailable();}
}
export function sameAuthProject(actual,expected){
  try{
    const a=new URL(actual),b=new URL(expected);
    if(!['https:','http:'].includes(a.protocol)||!['https:','http:'].includes(b.protocol)||
       a.username||a.password||b.username||b.password||a.search||b.search||a.hash||b.hash)return false;
    return a.origin===b.origin&&a.pathname.replace(/\/+$/,'')===b.pathname.replace(/\/+$/,'');
  }catch{return false;}
}
