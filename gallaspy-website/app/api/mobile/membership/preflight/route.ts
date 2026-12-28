import {createClient} from '@supabase/supabase-js';
import {membershipPreflightResponse} from '@/lib/membership/native-membership-readiness';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};

export async function GET(request:Request){
  return membershipPreflightResponse(request,{
    async authenticate(token){
      const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if(!url||!key)throw new Error('Auth unavailable');
      const client=createClient(url,key,options);
      const {data,error}=await client.auth.getUser(token);
      return error?null:data.user;
    },
    async exists(table,userId){
      const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
      if(!url||!key)throw new Error('Verification unavailable');
      const server=createClient(url,key,options);
      // Only the identity returned by Auth can be used as userId.
      // Read the existence marker, never financial fields or other customer records.
      const {data,error}=await server.from(table).select('user_id').eq('user_id',userId).limit(1).maybeSingle();
      if(error)throw new Error('Verification unavailable');
      return data!==null;
    },
  });
}
