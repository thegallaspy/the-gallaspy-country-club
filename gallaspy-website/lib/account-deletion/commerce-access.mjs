import {cutoffMode,sameAuthProject} from './access-decision.mjs';
// Public website guest checkout is not an application privilege. A native
// token may be account-bound, so its owner must be examined in the database.
export function commerceCutoffMode(env,commerceUrl,protectedChannel){
  if(!protectedChannel)return 'disabled';
  const mode=cutoffMode(env);
  if(mode==='enforce'&&!sameAuthProject(commerceUrl,env.NEXT_PUBLIC_SUPABASE_URL))return 'invalid';
  return mode;
}
export function accountCheckoutDenied(claim){
  return claim?.claimed===false&&['account_closed','owner_required','owner_mismatch'].includes(claim.claim_status);
}
