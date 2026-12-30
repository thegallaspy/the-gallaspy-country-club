import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { deletionDays, handleDeletion } from "@/lib/account-deletion/handler.mjs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type VerifiedUser = { id: string; email: string };
const options = {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const fields = "id,status,requested_at,due_at";

async function processRequest(request: Request) {
  const days = deletionDays(process.env);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!days || !url || !anon || !secret) {
    return Response.json({success:false,error:"Account deletion is currently unavailable. Please try again later."},
      {status:503,headers:{"Cache-Control":"no-store"}});
  }
  try {
    const auth = () => createClient(url,anon,options);
    const admin = createClient(url,secret,options);
    const emailBinding = (user: VerifiedUser) =>
      createHmac("sha256",secret).update(user.id + ":" + user.email.toLowerCase()).digest("hex");
    const getRequest = async (id: string) => {
      const {data,error} = await admin.from("gallaspy_account_deletion_requests").select(fields).eq("user_id",id).maybeSingle();
      if(error) throw new Error("Request lookup failed");
      return data;
    };
    return await handleDeletion(request,{
      async authenticate(token: string) {
        const {data,error} = await auth().auth.getUser(token);
        return error ? null : data.user;
      },
      getRequest,
      async reserve(user: VerifiedUser) {
        const {data,error} = await admin.rpc("gallaspy_reserve_deletion_challenge_v1",{p_user:user.id,p_email_binding:emailBinding(user)});
        if(error) throw new Error("Challenge reservation failed");
        return data;
      },
      async sendCode(email: string) {
        const {error} = await auth().auth.signInWithOtp({email,options:{shouldCreateUser:false}});
        return !error;
      },
      async takeAttempt(user: VerifiedUser,challenge: string) {
        const {data,error} = await admin.rpc("gallaspy_take_deletion_attempt_v1",{p_user:user.id,p_challenge:challenge,p_email_binding:emailBinding(user)});
        if(error) throw new Error("Challenge verification failed");
        return data === true;
      },
      async verifyCode(user: VerifiedUser,code: string) {
        const client = auth();
        const {data,error} = await client.auth.verifyOtp({email:user.email,token:code,type:"email"});
        const verified = !error && Boolean(data.session) && data.user?.id === user.id &&
          data.user.email?.toLowerCase() === user.email.toLowerCase() && Boolean(data.user.email_confirmed_at);
        if(data.session) await client.auth.signOut({scope:"local"}).catch(()=>{});
        return verified;
      },
      async confirm(user: VerifiedUser,challenge: string,maxDays: number) {
        const {data,error} = await admin.rpc("gallaspy_confirm_deletion_request_v1",{
          p_user:user.id,p_challenge:challenge,p_email_binding:emailBinding(user),p_days:maxDays});
        if(error) throw new Error("Request confirmation failed");
        return data ? getRequest(user.id) : null;
      }
    },days);
  } catch {
    return Response.json({success:false,error:"Account deletion is currently unavailable. Please try again later."},
      {status:503,headers:{"Cache-Control":"no-store"}});
  }
}
export const GET = processRequest;
export const POST = processRequest;
