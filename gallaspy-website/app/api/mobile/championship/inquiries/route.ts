import {createClient} from '@supabase/supabase-js';
import {handleInquiry} from '@/lib/championship-inquiry/handler.mjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};

async function route(request:Request){
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Independent flag; existing website form and live payment flags are untouched.
  const enabled=process.env.GALLASPY_NATIVE_CHAMPIONSHIP_INQUIRIES_ENABLED==='true';
  // Draft phase is strictly local Supabase; no hosted project can accept a submission.
  let local=false;
  try{const parsed=new URL(url||'');local=parsed.protocol==='http:'&&['127.0.0.1','localhost'].includes(parsed.hostname);}catch{}
  const configured=Boolean(url&&anon&&secret&&enabled&&local&&process.env.VERCEL!=='1');
  const admin=configured?createClient(url!,secret!,options):null;
  return handleInquiry(request,{
    async ready(){
      if(!admin)return false;
      const {data,error}=await admin.rpc('gallaspy_native_inquiry_ready');
      return !error&&data===true;
    },
    async authenticate(token:string){
      if(!configured)return null;
      const {data,error}=await createClient(url!,anon!,options).auth.getUser(token);
      return error?null:data.user;
    },
    async persist(userId:string,fingerprint:string,payload:Record<string,unknown>){
      if(!admin)throw new Error('Unavailable');
      const {data,error}=await admin.rpc('gallaspy_submit_native_inquiry',{
        p_user_id:userId,p_fingerprint:fingerprint,p_payload:payload,
      });
      if(error)throw new Error('Unavailable');
      return data;
    },
  });
}
export const GET=route;
export const POST=route;
