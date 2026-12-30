import "server-only";
import { createClient } from "@supabase/supabase-js";
import { decideAccountAccess, sameAuthProject, type AccountAccessDecision } from "./access-decision.mjs";

export type AccountAccessDenied = Extract<AccountAccessDecision,{ok:false}>;
export class AccountAccessFault extends Error {
  constructor(public readonly decision: AccountAccessDenied) {
    super(decision.message);
    this.name="AccountAccessFault";
  }
}

/** Call only after the existing route has verified the actor with Auth.
 * Pass the Auth URL actually used by that route. Never accept a caller's target UUID.
 */
export async function checkAccountAccess(verifiedUserId:string, verifiedAuthUrl=process.env.NEXT_PUBLIC_SUPABASE_URL) {
  return decideAccountAccess(process.env, verifiedUserId, async id=>{
    // A foreign project with no deletion row must never look like an active account.
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!url||!key||!sameAuthProject(verifiedAuthUrl,url))throw Error("Account access configuration unavailable");
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const {data,error}=await db.rpc("gallaspy_account_active_v1",{p_verified_user:id});
    return {data,error};
  });
}

export async function requireAccountAccess(verifiedUserId:string, verifiedAuthUrl=process.env.NEXT_PUBLIC_SUPABASE_URL) {
  const decision=await checkAccountAccess(verifiedUserId,verifiedAuthUrl);
  if(!decision.ok)throw new AccountAccessFault(decision);
}
