import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSquarePaymentConfig } from "@/lib/square/payment-config";
import { getStandardMembershipSquarePlan } from "@/lib/square/standard-membership-config";
import { verifyStandardMembershipPlan } from "@/lib/square/verify-membership-plan";
import { MEMBERSHIP_DOCUMENTS_APPROVED, MEMBERSHIP_DOCUMENTS_APPROVED_ON } from "@/lib/membership/membership-document-registry";
import { STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY } from "@/lib/membership/standard-plan-policy";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const respond = (body: unknown, status = 200) => NextResponse.json(body, {status, headers: {"Cache-Control": "private, no-store"}});
// Read-only owner diagnostic: no customer, card, charge, or subscription is created.
export async function GET(request: NextRequest) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({error:"Authentication required"},401);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return respond({error:"Service unavailable"},503);
  try {
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error} = await db.auth.getUser(token);
    if (error || !user || user.is_anonymous || !user.email_confirmed_at) return respond({error:"Verified authentication required"},401);
    const {data:owner,error:roleError} = await db.from("gallaspy_admin_users").select("role").eq("user_id",user.id).eq("role","owner").maybeSingle();
    if (roleError || !owner) return respond({error:"Access denied"},403);
    let config;
    try { config=getSquarePaymentConfig(); } catch { return respond({success:false,configuration:"invalid_or_missing"},503); }
    const location = await fetch(config.baseUrl+"/v2/locations/"+encodeURIComponent(config.locationId),{
      headers:{Authorization:"Bearer "+config.accessToken,"Square-Version":config.apiVersion},
      cache:"no-store",signal:AbortSignal.timeout(10000)
    }).then(async r=>r.ok?await r.json():null).catch(()=>null);
    const locationVerified=location?.location?.id===config.locationId && location.location.status==="ACTIVE" && location.location.currency==="USD";
    const plans=await Promise.all((["monthly","annual"] as const).map(async plan=>{
      try { const expected=getStandardMembershipSquarePlan(plan); await verifyStandardMembershipPlan(expected.planVariationId,plan);return {plan,verified:true,initialPaymentCents:expected.initialPaymentCents,renewalAmountCents:expected.renewalAmountCents}; }
      catch { return {plan,verified:false}; }
    }));
    return respond({success:locationVerified&&plans.every(p=>p.verified),environment:config.environment,locationVerified,plans,documentsApproved:MEMBERSHIP_DOCUMENTS_APPROVED,documentsApprovedOn:MEMBERSHIP_DOCUMENTS_APPROVED_ON,releaseReady:STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY,enrollmentSwitch:process.env.SQUARE_MEMBERSHIP_ENROLLMENT_ENABLED==="true",webhookSwitch:process.env.GALLASPY_MEMBERSHIP_V2_WEBHOOK_ENABLED==="true",webhookDeliveryVerified:false});
  } catch {return respond({error:"Readiness verification unavailable"},503);}
}
