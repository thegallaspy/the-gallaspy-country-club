import { checkAccountAccess } from "@/lib/account-deletion/account-access";
import { isProductionMembershipEnrollmentEnabled } from "@/lib/square/membership-client";
import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getSquareMembershipConfig } from "@/lib/square/membership-client";
import { enrollStandardMemberV2 } from "@/lib/square/enroll-standard-member-v2";
import {
  getStandardMembershipQuote,
  isStandardMembershipPlan,
  STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY,
} from "@/lib/membership/standard-plan-policy";
import { validateMembershipLegalAcceptance } from "@/lib/membership/validate-legal-acceptance";
import { matchesStandardBilling } from "@/lib/membership/standard-billing-v2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (!origin || !host || new URL(origin).host !== host ||
        !["http:", "https:"].includes(new URL(origin).protocol)) {
      return NextResponse.json({error: "Invalid request origin"}, {status: 403});
    }

    const square = getSquareMembershipConfig();
    if ((square.environment !== "sandbox" && !isProductionMembershipEnrollmentEnabled()) ||
        process.env.SQUARE_MEMBERSHIP_ENROLLMENT_ENABLED !== "true") {
      return NextResponse.json({error: "Enrollment is not enabled"}, {status: 503});
    }

    const supabase = await createClient();
    const {data: {user}, error: authError} = await supabase.auth.getUser();
    if (authError || !user || !user.email || !user.email_confirmed_at) {
      return NextResponse.json({error: "Verified sign-in required"}, {status: 401});
    }
    const accountAccess=await checkAccountAccess(user.id);
    if(!accountAccess.ok)return NextResponse.json({code:accountAccess.code,error:accountAccess.message},{status:accountAccess.status,headers:{"Cache-Control":"private, no-store"}});
    const raw = await request.text();
    if (raw.length > 4096) {
      return NextResponse.json({error: "Invalid enrollment request"}, {status: 413});
    }
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || body.consent !== true ||
        typeof body.cardToken !== "string" || typeof body.fullName !== "string") {
      return NextResponse.json({error: "Card, name and recurring consent are required"}, {status: 422});
    }

    // Validate the approved plan and exact prices before any Square action.
    if (!isStandardMembershipPlan(body.plan)) {
      return NextResponse.json(
        {error: "A valid membership plan is required"},
        {status: 422}
      );
    }

    const quote = getStandardMembershipQuote(body.plan);

    if (
      !matchesStandardBilling(body.plan, {
        initiationFeeCents: body.initiationFeeCents,
        initialPaymentCents: body.initialPaymentCents,
        renewalAmountCents: body.renewalAmountCents,
        renewalInterval: body.renewalInterval,
      }) ||
      quote.currency !== "USD"
    ) {
      return NextResponse.json(
        {error: "Membership pricing does not match the approved plan"},
        {status: 422}
      );
    }

    // The existing Square service is monthly-only and does not yet
    // implement the initiation fee, annual billing, or signed terms.
    // Fail closed even in sandbox until the new workflow is verified.
    const legalError = validateMembershipLegalAcceptance(
      body,
      body.fullName,
      body.plan
    );

    if (legalError) {
      return NextResponse.json(
        {error: legalError},
        {status: 422}
      );
    }

    if (!STANDARD_MEMBERSHIP_LIVE_ENROLLMENT_READY) {
      return NextResponse.json(
        {error: "Membership enrollment is being finalized"},
        {status: 503}
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      return NextResponse.json({error: "Enrollment unavailable"}, {status: 503});
    }
    const admin = createAdminClient(url, key, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
    const result = await enrollStandardMemberV2(admin, {
      userId: user.id,
      email: user.email,
      fullName: body.fullName,
      sourceId: body.cardToken,
      body,
    });
    return NextResponse.json({success: true, ...result, membership_active: false});
  } catch {
    // Do not log exception text: upstream providers may echo card nonces.
    console.error("Standard enrollment blocked; requires safe reconciliation");
    return NextResponse.json({
      success: false,
      error: "Enrollment could not be completed. Do not retry payment; contact support to confirm its status.",
    }, {status: 503});
  }
}
