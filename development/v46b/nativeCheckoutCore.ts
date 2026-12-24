// Square callback lifecycle. Card details and one-time nonce never enter React
// state, persistent storage or logs. Checkout starts only after sheet closure.
export type CheckoutSdk={
  initialize:(id:string)=>Promise<unknown>;
  start:(onNonce:(details:unknown)=>void,onCancel:()=>void)=>Promise<unknown>;
  complete:(onClosed:()=>void)=>Promise<unknown>;
};
export type CollectionResult='submitted'|'tokenized'|'canceled'|'failed'|'busy'|'unavailable';
export function createCheckoutCollector(){
  let active=false;
  return async function collect({dev,platform,applicationId,flag,loadSdk,submit}:
    {dev:boolean;platform:string;applicationId:unknown;flag:boolean;loadSdk:()=>Promise<CheckoutSdk>;
      submit?:(nonce:string)=>Promise<void>}):Promise<CollectionResult>{
    if(!dev||platform!=='ios'||flag!==true||typeof applicationId!=='string'||
       !/^sandbox-sq0idb-[A-Za-z0-9_-]+$/.test(applicationId))return 'unavailable';
    if(active)return 'busy';
    active=true;
    let sdk:CheckoutSdk;
    try{sdk=await loadSdk();await sdk.initialize(applicationId);}catch{active=false;return 'failed';}
    return new Promise(resolve=>{
      let done=false,closing=false;
      const finish=(result:CollectionResult,closed:boolean)=>{
        if(done)return;
        done=true;if(closed)active=false;resolve(result);
      };
      const onNonce=(details:unknown)=>{
        if(done||closing)return;
        closing=true;
        const value=details&&typeof details==='object'&&'nonce' in details?details.nonce:null;
        let nonce=typeof value==='string'&&value.length<=2048&&/^cnon:[A-Za-z0-9_-]+$/.test(value)&&!/^cnon:gift-card/i.test(value)?value:null;
        let closed=false;
        void Promise.resolve().then(()=>sdk.complete(()=>{
          if(done||closed)return;
          closed=true;
          const oneTime=nonce;nonce=null;
          if(!oneTime){finish('failed',true);return;}
          if(!submit){finish('tokenized',true);return;}
          // No automatic retries. The caller handles any uncertain submission.
          void Promise.resolve().then(()=>submit(oneTime)).then(()=>finish('submitted',true),()=>finish('failed',true));
        })).catch(()=>{nonce=null;if(!closed)finish('failed',false);});
      };
      void Promise.resolve().then(()=>sdk.start(onNonce,()=>{
        if(!closing)finish('canceled',true);
      })).catch(()=>{if(!closing)finish('failed',false);});
    });
  };
}
