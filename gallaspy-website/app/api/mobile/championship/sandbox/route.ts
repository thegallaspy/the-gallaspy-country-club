import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import agreements from "../../../../../native-app/data/championship-agreements.json";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Owner-only read-only readiness probe. No payment or reservation is created.
export async function GET(request: NextRequest) {
  if (process.env.CHAMPIONSHIP_SANDBOX_ENABLED !== "true" ||
      process.env.SQUARE_ENVIRONMENT !== "sandbox") {
    return respond({ error: "Sandbox checkout disabled." }, 404);
  }
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Authentication required." }, 401);
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return respond({ error: "Service unavailable." }, 503);
  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error || !user || user.is_anonymous || !user.email_confirmed_at)
      return respond({ error: "Verified authentication required." }, 401);
    const { data: owner, error: roleError } = await db.from("gallaspy_admin_users")
      .select("role").eq("user_id", user.id).eq("role", "owner").maybeSingle();
    if (roleError || !owner) return respond({ error: "Access denied." }, 403);
    const { error: tableError } = await db.from("championship_payment_attempts")
      .select("id", { head: true, count: "exact" }).limit(1);
    if (tableError) return respond({ error: "Transaction storage unavailable." }, 503);
    return respond({
      environment: "sandbox",
      paymentEnabled: false,
      readiness: "database_reachable",
      amountCents: 20000,
      currency: "USD",
      poloSizes: ["Small", "Medium", "Large", "XL", "2XL", "3XL"],
      agreements: agreements.documents.map(doc => ({
        id: doc.id, acceptanceField: doc.acceptanceField, contentHash: doc.contentHash,
      })),
    });
  } catch {
    return respond({ error: "Service unavailable." }, 503);
  }
}
