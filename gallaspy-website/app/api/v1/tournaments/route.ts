import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

type TournamentAction = "join-priority" | "cup-available" | "cup-hole";
type Match = {
  slot: number;
  crest_player: string;
  falcon_player: string;
  crest_label: string;
  falcon_label: string;
};
type Hole = { slot: number; hole: number; winner: "crest" | "falcon" | "halved" };

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function cors(request: Request) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  const origin = request.headers.get("origin");
  if (origin === "capacitor://localhost" || origin === "https://localhost") {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function respond(request: Request, body: unknown, status = 200) {
  return Response.json(body, { status, headers: cors(request) });
}

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: cors(request) });
}

async function context(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) throw new ApiError(401, "Sign in to My Gallaspy first.");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !secret) throw new ApiError(503, "Tournament service unavailable.");

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const auth = createClient(url, anon, options);
  const { data: { user }, error } = await auth.auth.getUser(token);
  if (error || !user) throw new ApiError(401, "Sign in again to continue.");
  if (!user.email_confirmed_at) throw new ApiError(403, "Verify your email first.");

  // Service privileges are server-only. Never accept a caller-supplied player ID.
  const db = createClient(url, secret, options);
  const { data: player, error: playerError } = await db
    .from("gallaspy_players")
    .select("id")
    .eq("auth_user_id", user.id)
    .eq("player_status", "active")
    .maybeSingle();
  if (playerError) throw new ApiError(503, "Unable to verify your Player ID.");
  if (!player) throw new ApiError(403, "An active linked Gallaspy Player ID is required.");
  return { db, playerId: player.id as string };
}

async function cup(db: Awaited<ReturnType<typeof context>>["db"]) {
  const { data, error } = await db
    .from("gallaspy_cup_2027")
    .select("state,announcement,crest_captain,falcon_captain")
    .eq("event_year", 2027)
    .maybeSingle();
  if (error || !data) throw new ApiError(503, "Cup information is temporarily unavailable.");
  return data;
}

async function body(request: Request) {
  const size = request.headers.get("content-length");
  if (size && (+size > 2048 || !Number.isFinite(+size))) {
    throw new ApiError(413, "Request too large.");
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).length > 2048) {
    throw new ApiError(413, "Request too large.");
  }
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("Invalid body");
    }
    return value as Record<string, unknown>;
  } catch {
    throw new ApiError(400, "Invalid request.");
  }
}

function failure(request: Request, error: unknown) {
  if (error instanceof ApiError) {
    return respond(request, { success: false, error: error.message }, error.status);
  }
  console.error("Gallaspy tournament request failed");
  return respond(request, { success: false, error: "Tournament service unavailable." }, 503);
}

export async function GET(request: Request) {
  try {
    const { db, playerId } = await context(request);
    const view = new URL(request.url).searchParams.get("view");
    if (view === "priority") {
      const { data, error } = await db
        .from("gallaspy_championship_priority")
        .select("player_id")
        .eq("player_id", playerId)
        .maybeSingle();
      if (error) throw new ApiError(503, "Priority registration is temporarily unavailable.");
      return respond(request, { success: true, playerId, confirmed: !!data });
    }
    if (view !== "cup") throw new ApiError(400, "Unknown tournament view.");
    const event = await cup(db);
    const { data: declaration, error: declarationError } = await db
      .from("gallaspy_cup_availability")
      .select("player_id")
      .eq("player_id", playerId)
      .maybeSingle();
    if (declarationError) throw new ApiError(503, "Cup availability temporarily unavailable.");

    // Do not reveal private pairings during the preview stage.
    if (event.state === "preview") {
      return respond(request, {
        success: true,
        state: "preview",
        announcement: event.announcement,
        declared: !!declaration,
        matches: [],
      });
    }

    if (!["published", "live", "completed"].includes(event.state)) {
      throw new ApiError(503, "Cup status unavailable.");
    }

    const { data: matches, error: matchError } = await db
      .from("gallaspy_cup_matches_2027")
      .select("slot,crest_player,falcon_player,crest_label,falcon_label")
      .order("slot", { ascending: true });
    if (matchError) throw new ApiError(503, "Cup pairings unavailable.");

    const { data: holes, error: holeError } = await db
      .from("gallaspy_cup_holes_2027")
      .select("slot,hole,winner")
      .order("hole", { ascending: true });
    if (holeError) throw new ApiError(503, "Cup scores unavailable.");

    return respond(request, {
      success: true,
      state: event.state,
      announcement: event.announcement,
      declared: !!declaration,
      matches: ((matches || []) as Match[]).map(match => ({
        slot: match.slot,
        crest: match.crest_label,
        falcon: match.falcon_label,
        canScore: event.state === "live" && [
          match.crest_player, match.falcon_player,
          event.crest_captain, event.falcon_captain,
        ].includes(playerId),
        holes: ((holes || []) as Hole[])
          .filter(hole => hole.slot === match.slot)
          .map(hole => ({ hole: hole.hole, winner: hole.winner })),
      })),
    });
  } catch (error) {
    return failure(request, error);
  }
}

export async function POST(request: Request) {
  try {
    const { db, playerId } = await context(request);
    const input = await body(request);
    const action = input.action as TournamentAction;
    if (!["join-priority", "cup-available", "cup-hole"].includes(action)) {
      throw new ApiError(400, "Unknown tournament action.");
    }

    if (action === "join-priority") {
      // Player ID is the primary key; duplicate submissions are idempotent.
      const { error } = await db.from("gallaspy_championship_priority")
        .upsert({ player_id: playerId }, { onConflict: "player_id", ignoreDuplicates: true });
      if (error) throw new ApiError(503, "Could not record priority interest.");
      return respond(request, { success: true, confirmed: true });
    }

    const event = await cup(db);
    if (action === "cup-available") {
      if (event.state !== "preview") throw new ApiError(409, "Cup availability is closed.");
      const { error } = await db.rpc("gallaspy_declare_cup_availability", { p_player: playerId });
      if (error) throw new ApiError(409, "Unable to declare availability. Refresh and retry.");
      return respond(request, { success: true, declared: true });
    }

    if (event.state !== "live") throw new ApiError(409, "Cup scoring is not live.");
    if (typeof input.slot !== "number" || !Number.isInteger(input.slot) || input.slot < 1 || input.slot > 8 ||
        typeof input.hole !== "number" || !Number.isInteger(input.hole) || input.hole < 1 || input.hole > 18 ||
        !["falcon", "crest", "halved"].includes(input.winner as string)) {
      throw new ApiError(400, "Invalid match result.");
    }

    // Atomic DB function verifies assignment, sequence, event state, and conflicts.
    const { error } = await db.rpc("gallaspy_cup_score_hole", {
      p_player: playerId,
      p_slot: input.slot,
      p_hole: input.hole,
      p_winner: input.winner,
    });
    if (error) throw new ApiError(409, "Result not saved. Refresh the match before retrying.");
    return respond(request, { success: true, saved: true });
  } catch (error) {
    return failure(request, error);
  }
}
