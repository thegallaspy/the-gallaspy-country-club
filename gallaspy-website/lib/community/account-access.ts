import { NextRequest } from "next/server";
import { GET as verifyMembership } from "@/app/api/mobile/membership/route";

export async function verifyCommunityAccount(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";

  if (!/^Bearer [^\s]+$/.test(authorization) ||
      authorization.length > 4103) {
    return {
      allowed: false,
      status: 401,
      error: "Sign in to My Gallaspy."
    };
  }

  try {
    const response = await verifyMembership(request);

    if (!response.ok) {
      return {
        allowed: false,
        status: response.status === 401 ? 401 : 503,
        error: "Unable to verify your MyGallaspy account."
      };
    }

    const result = await response.json();

    if (result?.success !== true) {
      return {
        allowed: false,
        status: 503,
        error: "Account verification unavailable."
      };
    }

    if (result.membership?.access_status === "suspended" ||
        result.membership?.status === "suspended") {
      return {
        allowed: false,
        status: 403,
        error: "Community access requires review. Contact club support."
      };
    }

    return {
      allowed: true,
      status: 200,
      error: "",
      officialMember: result.membership?.is_official_member === true
    };
  } catch {
    return {
      allowed: false,
      status: 503,
      error: "Community verification unavailable."
    };
  }
}
