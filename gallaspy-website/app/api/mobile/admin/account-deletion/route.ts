import {createClient} from "@supabase/supabase-js";
import {handleOperator,operatorConfig} from "@/lib/account-deletion/operator.mjs";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const unavailable=()=>Response.json({success:false,error:"Account deletion administration is unavailable."},
  {status:503,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
async function run(request:Request){
  const allowed=operatorConfig(process.env);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!allowed||!url||!anon||!secret)return unavailable();
  try {
    const auth=createClient(url,anon,options);
    const admin=createClient(url,secret,options);
    const rpc=async (name:string,args:Record<string,string>={})=>{
      const {data,error}=await admin.rpc(name,args);
      if(error)throw Error("Queue operation failed");
      return data;
    };
    return await handleOperator(request,{
      async authenticate(token:string){
        const {data,error}=await auth.auth.getUser(token);
        return error?null:data.user;
      },
      async operatorGrant(id:string){
        const {data,error}=await admin.from("gallaspy_account_deletion_operator_grants")
          .select("active").eq("user_id",id).maybeSingle();
        if(error)throw Error("Scoped grant check failed");
        return data?.active===true;
      },
      async list(){
        const {data,error}=await admin.from("gallaspy_account_deletion_requests")
          .select("id,user_id,status,requested_at,due_at,operator_id,lease_until")
          .in("status",["requested","processing"]).order("due_at").order("id").limit(101);
        if(error)throw Error("Queue lookup failed");
        return data;
      },
      async summary(){
        const data=await rpc("gallaspy_deletion_queue_summary_v1");
        if(!Array.isArray(data)||data.length!==1)throw Error("Invalid queue summary");
        return data[0];
      },
      async target(id:string){
        const {data,error}=await admin.from("gallaspy_account_deletion_requests")
          .select("user_id,status").eq("id",id).maybeSingle();
        if(error)throw Error("Request lookup failed");
        if(!data)return null;
        // Ordinary scoped operators cannot handle accounts with any current admin role.
        const privileged=await admin.from("gallaspy_admin_users").select("user_id")
          .eq("user_id",data.user_id).maybeSingle();
        if(privileged.error)throw Error("Protected identity check failed");
        const scoped=await admin.from("gallaspy_account_deletion_operator_grants").select("active")
          .eq("user_id",data.user_id).maybeSingle();
        if(scoped.error)throw Error("Protected identity check failed");
        return {...data,privileged:privileged.data!==null||scoped.data?.active===true};
      },
      inventory:(id:string,actor:string,lease:string)=>rpc("gallaspy_deletion_case_inventory_v1",{p_request:id,p_operator:actor,p_lease:lease}),
      claim:(id:string,actor:string)=>rpc("gallaspy_claim_deletion_v1",{p_request:id,p_operator:actor}),
      renew:(id:string,actor:string,lease:string)=>rpc("gallaspy_renew_deletion_v1",{p_request:id,p_operator:actor,p_lease:lease}),
      release:(id:string,actor:string,lease:string,reason:string)=>rpc("gallaspy_release_deletion_v1",{p_request:id,p_operator:actor,p_lease:lease,p_reason:reason})
    },allowed);
  }catch{return unavailable();}
}
export const GET=run;
export const POST=run;

