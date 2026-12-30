import { requireAccountAccess, AccountAccessFault } from "@/lib/account-deletion/account-access";
import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const ORIGIN = "capacitor://localhost";

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Access-Control-Allow-Origin": ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Cache-Control": "no-store",
      Vary: "Origin",
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      Vary: "Origin",
    },
  });
}

function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !secretKey) {
    throw new Error("Foursome service unavailable.");
  }

  const options = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  };

  return {
    auth: createClient(url, anonKey, options),
    admin: createClient(url, secretKey, options),
  };
}

async function authenticatedPlayer(
  request: NextRequest,
  auth: SupabaseClient,
  admin: SupabaseClient,
) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7).trim();

  if (!token) return null;

  const { data, error } = await auth.auth.getUser(token);

  if (error || !data.user?.email) return null;

  await requireAccountAccess(data.user.id);
  const { data: player, error: playerError } = await admin
    .from("gallaspy_players")
    .select("id")
    .eq("email", data.user.email.toLowerCase())
    .maybeSingle();

  if (playerError || !player) return null;

  return player;
}

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ") ||
      !authorization.slice(7).trim()) {
    return respond(
      { success: false, error: "Verified player sign-in required." },
      401,
    );
  }

  try {
    const { auth, admin } = clients();

    const player = await authenticatedPlayer(request, auth, admin);

    if (!player) {
      return respond(
        { success: false, error: "Verified player sign-in required." },
        401,
      );
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const roundId = request.nextUrl.searchParams.get("round");
    if (roundId && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(roundId)) {
      return respond({success:false,error:"Invalid round link."},400);
    }
    const query = admin
      .from("gallaspy_foursomes")
      .select(
        "id, host_player_id, course_name, round_date, tee_time, playing_style, max_players, status",
      )
      .gte("round_date", today)
      .in("status", ["open", "full"])
      .order("round_date", { ascending: true })
      .order("tee_time", { ascending: true })
      .limit(100);
    const {data,error} = await (roundId ? query.eq("id",roundId) : query);

    if (error) {
      console.error("Foursome discovery failed:", error.message);
      return respond(
        { success: false, error: "Unable to load foursomes." },
        500,
      );
    }

    const rounds = data ?? [];
    const roundIds = rounds.map(round => round.id);

    const approvedCount = new Map<string, number>();
    const ownRequests = new Map<string, string>();

    if (roundIds.length) {
      // Batch the counts for the displayed rounds instead of issuing one
      // database request per round. This keeps discovery responsive as the
      // Gallaspy community grows. Do not expose requester identities.
      const { data: approved, error: approvedError } = await admin
        .from("gallaspy_foursome_requests")
        .select("foursome_id")
        .in("foursome_id", roundIds)
        .eq("status", "approved")
        .limit(1001);

      // Fail closed instead of presenting incorrect availability if the
      // underlying records unexpectedly exceed the bounded query.
      if (approvedError || !approved || approved.length > 1000) {
        console.error("Unable to count approved golfers for discovery.");
        return respond(
          { success: false, error: "Unable to load foursomes." },
          500,
        );
      }

      for (const request of approved) {
        approvedCount.set(
          request.foursome_id,
          (approvedCount.get(request.foursome_id) ?? 0) + 1,
        );
      }
      const {data: personal, error: personalError} = await admin
        .from("gallaspy_foursome_requests").select("foursome_id,status")
        .eq("player_id",player.id).in("foursome_id",roundIds).limit(100);
      if (personalError || !personal) return respond({success:false,error:"Unable to verify your round requests."},503);
      for (const item of personal) ownRequests.set(item.foursome_id,item.status);
    }

    return respond({
      success: true,
      foursomes: rounds.map(round => {
        const confirmedPlayers =
          1 + (approvedCount.get(round.id) ?? 0);

        const spotsLeft = Math.max(
          0,
          round.max_players - confirmedPlayers,
        );

        return {
          ...round,
          confirmed_players: confirmedPlayers,
          spots_left: round.status === "open" ? spotsLeft : 0,
          is_host: round.host_player_id === player.id,
          my_request_status: ownRequests.get(round.id) ?? null,
        };
      }),
      player_id: player.id,
    });
  } catch (error) {
    if(error instanceof AccountAccessFault)return respond({success:false,code:error.decision.code,error:error.decision.message},error.decision.status);
    return respond(
      { success: false, error: "Foursome service unavailable." },
      503,
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { auth, admin } = clients();

    const player = await authenticatedPlayer(request, auth, admin);

    if (!player) {
      return respond(
        { success: false, error: "Verified player sign-in required." },
        401,
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return respond(
        { success: false, error: "Invalid request." },
        400,
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(
        { success: false, error: "Invalid round details." },
        400,
      );
    }

    const input = body as Record<string, unknown>;

    const course =
      typeof input.course_name === "string"
        ? input.course_name.trim()
        : "";

    const date =
      typeof input.round_date === "string"
        ? input.round_date
        : "";

    const time =
      typeof input.tee_time === "string"
        ? input.tee_time
        : "";

    const style =
      typeof input.playing_style === "string"
        ? input.playing_style
        : "social";

    const maxPlayers: number =
      typeof input.max_players === "number"
        ? input.max_players
        : input.max_players === undefined
          ? 4
          : NaN;

    const validStyles = [
      "social",
      "beginner",
      "competitive",
      "all",
    ];

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date + "T00:00:00Z").toISOString().slice(0, 10) === date;

    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

    if (
      course.length < 2 ||
      course.length > 100 ||
      !validDate ||
      !validTime ||
      !validStyles.includes(style) ||
      !Number.isInteger(maxPlayers) ||
      maxPlayers < 2 ||
      maxPlayers > 4
    ) {
      return respond(
        { success: false, error: "Check the course, date, tee time, and playing style." },
        400,
      );
    }

    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    if (date < today) {
      return respond(
        { success: false, error: "Choose a future round date." },
        400,
      );
    }

    const { data, error } = await admin
      .from("gallaspy_foursomes")
      .insert({
        host_player_id: player.id,
        course_name: course,
        round_date: date,
        tee_time: time,
        playing_style: style,
        max_players: maxPlayers,
        status: "open",
      })
      .select(
        "id, course_name, round_date, tee_time, playing_style, status",
      )
      .single();

    if (error) {
      console.error("Foursome hosting failed:", error.message);
      return respond(
        { success: false, error: "Unable to host this round." },
        500,
      );
    }

    return respond({ success: true, foursome: data }, 201);
  } catch (error) {
    if(error instanceof AccountAccessFault)return respond({success:false,code:error.decision.code,error:error.decision.message},error.decision.status);
    return respond(
      { success: false, error: "Foursome service unavailable." },
      503,
    );
  }
}
