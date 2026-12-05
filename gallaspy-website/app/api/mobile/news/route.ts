import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
const headers = {
  "Access-Control-Allow-Origin": "capacitor://localhost",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Cache-Control": "no-store",
  Vary: "Origin",
};
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const fields = "id,slug,title,entry_type,excerpt,body,cover_image_url,publication_status,is_featured,published_at,updated_at";
const types = ["announcement", "club_story", "dispatch"];
const statuses = ["draft", "scheduled", "published", "archived"];
function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !secret) return null;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  return { auth: createClient(url, anon, options), db: createClient(url, secret, options) };
}
async function authorized(request: NextRequest, c: NonNullable<ReturnType<typeof clients>>) {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return false;
  const { data, error } = await c.auth.auth.getUser(token);
  if (error || !data.user) return false;
  const access = await c.db.from("gallaspy_admin_users").select("role").eq("user_id", data.user.id).maybeSingle();
  return !access.error && ["owner", "admin"].includes(access.data?.role ?? "");
}
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers }); }
export async function GET(request: NextRequest) {
  try {
    const c = clients();
    if (!c) return reply({ success: false }, 503);
    const manage = request.nextUrl.searchParams.get("manage") === "1";
    if (manage && !await authorized(request, c)) return reply({ success: false, error: "Administrator access required." }, 403);
    let query = c.db.from("gallaspy_journal_entries").select(fields).in("entry_type", types);
    if (!manage) query = query.in("publication_status", ["published", "scheduled"]).lte("published_at", new Date().toISOString());
    const { data, error } = await query.order("is_featured", { ascending: false }).order("published_at", { ascending: false, nullsFirst: false }).limit(100);
    if (error) return reply({ success: false, error: "News unavailable." }, 503);
    return reply({ success: true, entries: data ?? [] });
  } catch { return reply({ success: false, error: "News unavailable." }, 503); }
}
export async function POST(request: NextRequest) {
  try {
    const c = clients();
    if (!c) return reply({ success: false }, 503);
    if (!await authorized(request, c)) return reply({ success: false, error: "Administrator access required." }, 403);
    const input = await request.json();
    if (!input || typeof input !== "object" || Array.isArray(input)) return reply({ success: false }, 400);
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const body = typeof input.body === "string" ? input.body.trim() : "";
    if (!title || title.length > 160 || !body || body.length > 20000 || !types.includes(input.entry_type) || !statuses.includes(input.publication_status)) return reply({ success: false, error: "Invalid article." }, 400);
    const now = new Date().toISOString();
    let date: string | null = null;
    if (input.publication_status === "scheduled") {
      if (typeof input.published_at !== "string" || !Number.isFinite(Date.parse(input.published_at)) || Date.parse(input.published_at) <= Date.now()) return reply({ success: false, error: "Choose a future publication date." }, 400);
      date = new Date(input.published_at).toISOString();
    } else if (input.publication_status === "published") date = now;
    const row = { title, body, excerpt: body.slice(0, 240), entry_type: input.entry_type, publication_status: input.publication_status, is_featured: input.is_featured === true, published_at: date, updated_at: now };
    if (input.id != null && (typeof input.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.id))) return reply({ success: false, error: "Invalid article ID." }, 400);
    const result = input.id ? await c.db.from("gallaspy_journal_entries").update(row).eq("id", input.id).in("entry_type", types).select(fields).single() : await c.db.from("gallaspy_journal_entries").insert({ ...row, slug: "club-news-" + crypto.randomUUID(), eyebrow: "Club news", author_name: "The Gallaspy Golf Club" }).select(fields).single();
    if (result.error) return reply({ success: false, error: "Unable to save article." }, 409);
    return reply({ success: true, entry: result.data });
  } catch { return reply({ success: false, error: "Unable to save article." }, 400); }
}
