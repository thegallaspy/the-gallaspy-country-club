import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";
const headers = {
  "Access-Control-Allow-Origin": "capacitor://localhost",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Cache-Control": "public, max-age=60, s-maxage=300",
  Vary: "Origin",
};
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: status === 200 ? headers : { ...headers, "Cache-Control": "no-store" } });
export function OPTIONS() { return new NextResponse(null, { status: 204, headers }); }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const pointTypes = ["green_front", "green_center", "green_back"];
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("course_id");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (id !== null && !uuid.test(id)) return reply({success:false,error:"Invalid course identifier."},400);
  if (!url || !key) return reply({success:false,error:"Course maps unavailable."},503);
  try {
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const courses = db.from("gallaspy_courses").select("id,name,city,state,country,source_name,verified_at").eq("is_archived",false).eq("verification_status","verified").not("verified_at","is",null).not("source_name","is",null);
    if (!id) {
      const {data,error} = await courses.order("name").order("id").limit(200);
      if (error) throw error;
      return reply({success:true,courses:(data||[]).filter(c=>c.source_name?.trim())});
    }
    const {data:course,error:courseError} = await courses.eq("id",id).maybeSingle();
    if (courseError) throw courseError;
    if (!course?.source_name?.trim()) return reply({success:false,error:"Verified course not found."},404);
    const {data:holes,error:holeError} = await db.from("gallaspy_course_holes").select("id,hole_number,par").eq("course_id",id).order("hole_number").limit(19);
    if (holeError) throw holeError;
    const numbers = (holes || []).map(hole => hole.hole_number);
    if (new Set(numbers).size !== numbers.length || numbers.length > 18) {
      return reply({ success: false, error: "This course requires a verified layout before GPS yardages can be displayed." }, 409);
    }
    const ids = (holes||[]).map(h=>h.id);
    if (!ids.length) return reply({success:true,course,holes:[]});
    const {data:features,error:featureError} = await db.from("gallaspy_course_map_features")
      .select("hole_id,feature_type,label,latitude,longitude,source_name,verified_at")
      .in("hole_id",ids).in("feature_type",pointTypes).not("verified_at","is",null).not("source_name","is",null).limit(1000);
    if (featureError) throw featureError;
    const verified=(features||[]).filter(f=>f.source_name?.trim()&&Number.isFinite(f.latitude)&&Math.abs(f.latitude)<=90&&Number.isFinite(f.longitude)&&Math.abs(f.longitude)<=180);
    return reply({success:true,course,holes:(holes||[]).map(h=>({number:h.hole_number,par:h.par,features:verified.filter(f=>f.hole_id===h.id).map(({hole_id,...feature})=>feature)}))});
  } catch {
    return reply({success:false,error:"Course mapping service temporarily unavailable."},503);
  }
}
