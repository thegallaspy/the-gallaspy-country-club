export type AccountAccessDecision =
  | {ok:true}
  | {ok:false;status:403;code:"ACCOUNT_CLOSED";message:string}
  | {ok:false;status:503;code:"ACCOUNT_ACCESS_UNAVAILABLE";message:string};
export function cutoffMode(env:Record<string,string|undefined>):"enforce"|"invalid"|"disabled";
export function decideAccountAccess(env:Record<string,string|undefined>, verifiedUserId:unknown,
  lookup:(id:string)=>PromiseLike<{data:unknown;error:unknown}>):Promise<AccountAccessDecision>;
export function sameAuthProject(actual:unknown,expected:unknown):boolean;
