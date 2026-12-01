import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import agreements from "../../../../../native-app/data/championship-agreements.json";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "capacitor://localhost", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", Vary: "Origin" } });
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

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "capacitor://localhost",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    Vary: "Origin",
  }});
}

// Owner-only, non-charging sandbox preparation and recovery.
// Never accepts a card token or writes official registration records.
export async function POST(request: NextRequest) {
  if (process.env.CHAMPIONSHIP_SANDBOX_ENABLED !== "true" ||
      process.env.SQUARE_ENVIRONMENT !== "sandbox") {
    return respond({ error: "Sandbox checkout disabled." }, 404);
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== "capacitor://localhost" && origin !== new URL(request.url).origin)
    return respond({ error: "Origin not allowed." }, 403);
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
    const { data: membership, error: membershipError } = await db.from("gallaspy_memberships")
      .select("membership_status").eq("user_id", user.id).maybeSingle();
    if (membershipError || membership?.membership_status === "suspended")
      return respond({ error: "Access denied." }, 403);

    const raw = await request.text();
    if (raw.length > 16000) return respond({ error: "Request too large." }, 413);
    let body;
    try { body = JSON.parse(raw); } catch { return respond({ error: "Invalid request." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        typeof body.attemptId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.attemptId))
      return respond({ error: "Valid attempt ID required." }, 400);
    const id = body.attemptId.toLowerCase();
    const lookup = () => db.from("championship_payment_attempts")
      .select("id,payment_state,reservation_expires_at,player_payload,agreement_snapshot,media_consent")
      .eq("id", id).eq("user_id", user.id).eq("environment", "sandbox").maybeSingle();
    let { data: attempt, error: lookupError } = await lookup();
    if (lookupError) return respond({ error: "Checkout recovery unavailable." }, 503);
    if (body.action === "status") {
      if (!attempt) return respond({ success: true, environment: "sandbox", paymentEnabled: false, attemptId: id, status: "not_found", resetAllowed: false });
      const { data: confirmation, error: confirmationError } = await db.from("championship_sandbox_confirmations")
        .select("confirmation_number,confirmed_at").eq("attempt_id", id).maybeSingle();
      if (confirmationError) return respond({ error: "Confirmation unavailable." }, 503);
      return respond({ success: true, environment: "sandbox", paymentEnabled: false, attemptId: id,
        status: confirmation ? "sandbox_confirmed" :
          attempt.payment_state === "reserved" && attempt.reservation_expires_at &&
          Date.parse(attempt.reservation_expires_at) <= Date.now() ? "expired" : attempt.payment_state,
        resetAllowed: !confirmation && (["expired", "failed_verified"].includes(attempt.payment_state) ||
          (attempt.payment_state === "reserved" && Boolean(attempt.reservation_expires_at) &&
           Date.parse(attempt.reservation_expires_at) <= Date.now())),
        reservationExpiresAt: attempt.reservation_expires_at,
        confirmationNumber: confirmation?.confirmation_number ?? null });
    }
    if (body.action !== "prepare") return respond({ error: "Unsupported action." }, 400);
    const size = body.shirtSize;
    if (typeof size !== "string" || !["Small","Medium","Large","XL","2XL","3XL"].includes(size))
      return respond({ error: "Invalid polo size." }, 400);
    const snapshot: Record<string, {accepted: boolean; contentHash: string; lastUpdated: string | null}> = {};
    for (const doc of agreements.documents) {
      if (body.acceptances?.[doc.acceptanceField] !== true || body.documentHashes?.[doc.id] !== doc.contentHash)
        return respond({ error: "Review the current tournament agreements." }, 409);
      snapshot[doc.id] = { accepted: true, contentHash: doc.contentHash, lastUpdated: doc.lastUpdated };
    }
    const media = body.mediaConsent === true;
    if (!attempt) {
      // Sandbox stores synthetic player details only.
      const { error: insertError } = await db.from("championship_payment_attempts").insert({
        id, registration_reference: "SB-" + id.replace(/-/g, ""), user_id: user.id,
        channel: "native_ios", environment: "sandbox", amount_cents: 20000, currency: "USD",
        player_payload: { firstName: "Sandbox", lastName: "Golfer", email: "sandbox@example.invalid", shirtSize: size },
        agreement_snapshot: snapshot, accepted_at: new Date().toISOString(), media_consent: media,
      });
      if (insertError && insertError.code !== "23505") return respond({ error: "Unable to prepare checkout." }, 503);
      const recovered = await lookup();
      if (recovered.error || !recovered.data) return respond({ error: "Unable to recover checkout." }, 409);
      attempt = recovered.data;
    }
    if (attempt.player_payload?.shirtSize !== size || attempt.media_consent !== media ||
        agreements.documents.some(doc => attempt?.agreement_snapshot?.[doc.id]?.contentHash !== doc.contentHash ||
          attempt?.agreement_snapshot?.[doc.id]?.accepted !== true))
      return respond({ error: "Checkout details changed. Recover the original attempt." }, 409);
    const { data: status, error: reserveError } = await db.rpc("gallaspy_reserve_championship_attempt", { p_attempt_id: id });
    if (reserveError) return respond({ error: "Unable to reserve checkout." }, 503);
    const recovered = await lookup();
    if (recovered.error || !recovered.data) return respond({ error: "Reservation recovery unavailable." }, 503);
    return respond({ success: status === "reserved", environment: "sandbox", paymentEnabled: false,
      attemptId: id, status, reservationExpiresAt: recovered.data.reservation_expires_at,
      amountCents: 20000, currency: "USD" }, status === "reserved" ? 200 : 409);
  } catch {
    return respond({ error: "Sandbox request unavailable. Recover the original attempt." }, 503);
  }
}
