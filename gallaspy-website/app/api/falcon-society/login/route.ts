import { NextResponse } from "next/server";
import {
  createFalconSocietySession,
  currentFalconActor,
  falconAccessMode,
  getFalconSocietyCookieName,
} from "@/lib/falcon-society-auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password =
      typeof body?.password === "string" ? body.password.trim() : "";

    const mode = falconAccessMode();
    if (mode === "invalid") return NextResponse.json({error:"Member access verification unavailable."},{status:503});
    let actor: string | null = null;
    if (mode === "enforce") {
      actor = await currentFalconActor();
      if (!actor) return NextResponse.json({error:"Sign in to an eligible Falcon Society or founding leadership account in My Gallaspy first."},{status:403});
    }

    const memberPassword = process.env.FALCON_SOCIETY_MEMBER_PASSWORD;

    if (!memberPassword) {
      console.error("FALCON_SOCIETY_MEMBER_PASSWORD is not configured.");

      return NextResponse.json(
        { error: "Member access is not configured." },
        { status: 500 }
      );
    }

    if (!password || password !== memberPassword) {
      return NextResponse.json(
        { error: "Incorrect member password." },
        { status: 401 }
      );
    }

    const token = await createFalconSocietySession(actor ?? undefined);

    const response = NextResponse.json({
      success: true,
    });

    response.cookies.set({
      name: getFalconSocietyCookieName(),
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Falcon Society login error:", error);

    return NextResponse.json(
      { error: "Unable to process member access." },
      { status: 500 }
    );
  }
}
