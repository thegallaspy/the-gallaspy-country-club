import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { GET as membershipStatus } from "@/app/api/mobile/membership/route";
import { cutoffMode } from "@/lib/account-deletion/access-decision.mjs";
import { falconCookieAllows, falconActor } from "@/lib/account-deletion/falcon-access.mjs";

const COOKIE_NAME = "falcon_society_session";

function getSecret() {
  const secret = process.env.FALCON_SOCIETY_SESSION_SECRET;
  if (!secret) throw new Error("Member access is not configured.");
  return new TextEncoder().encode(secret);
}

export function falconAccessMode() {
  return cutoffMode(process.env);
}

// The same identity whose bearer token is confirmed by Auth must also receive
// a freshly verified Falcon/founder entitlement from the membership service.
export async function currentFalconActor() {
  try {
    const client = await createClient();
    const { data: { session }, error: sessionError } = await client.auth.getSession();
    if (sessionError || !session?.access_token) return null;
    const { data: { user }, error } = await client.auth.getUser(session.access_token);
    if (error || !user?.id || !user.email_confirmed_at || user.is_anonymous === true) return null;
    const result = await membershipStatus(new NextRequest("https://thegallaspy.com/api/mobile/membership",{
      headers:{Authorization:`Bearer ${session.access_token}`}
    }));
    if (!result.ok) return null;
    return falconActor(user,await result.json());
  } catch { return null; }
}

export async function createFalconSocietySession(actor?: string) {
  const mode = falconAccessMode();
  if (mode === "invalid" || (mode === "enforce" && !actor)) throw new Error("Member access verification unavailable.");
  let jwt = new SignJWT({ access: "falcon-society", ...(actor ? {version:2}: {}) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d");
  if (actor) jwt = jwt.setSubject(actor);
  return jwt.sign(getSecret());
}

export async function verifyFalconSocietySession(token?: string) {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getSecret(), {algorithms:["HS256"]});
    return falconCookieAllows(falconAccessMode(),payload,currentFalconActor);
  } catch { return false; }
}

export function getFalconSocietyCookieName() {
  return COOKIE_NAME;
}
