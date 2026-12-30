const APPROVED_DAYS = 7;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "no-store", "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" };
const send = (body, status = 200) => Response.json(body, {status, headers});
const fail = (error, status) => send({success:false,error},status);
const unavailable = () => fail("Account deletion is currently unavailable. Please try again later.",503);
function publicRequest(row) {
  if (!row || !UUID.test(row.id) || !["requested","processing","completed"].includes(row.status)
      || !Number.isFinite(Date.parse(row.requested_at)) || !Number.isFinite(Date.parse(row.due_at))) {
    throw new Error("Invalid deletion request");
  }
  // Seven Eastern calendar days may be 167, 168, or 169 elapsed hours
  // across daylight-saving transitions.
  const hours = (Date.parse(row.due_at) - Date.parse(row.requested_at)) / 3600000;
  if (hours < 167 || hours > 169) throw new Error("Invalid deletion deadline");
  return {id:row.id,status:row.status,requestedAt:row.requested_at,dueAt:row.due_at};
}
async function readBody(request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new Error("JSON required");
  const stream = request.body?.getReader();
  if (!stream) throw new Error("Body required");
  let length = 0;
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let body = "";
  try {
    while (true) {
      const {value,done} = await stream.read();
      if (done) break;
      length += value.byteLength;
      if (length > 2048) throw new Error("Body too large");
      body += decoder.decode(value,{stream:true});
    }
    body += decoder.decode();
    return JSON.parse(body);
  } catch (error) {
    await stream.cancel().catch(()=>{});
    throw error;
  } finally { stream.releaseLock(); }
}
export function deletionDays(env) {
  if (env.GALLASPY_ACCOUNT_DELETION_ENABLED !== "true" ||
      env.GALLASPY_ACCOUNT_ACCESS_CUTOFF_ENABLED !== "true" ||
      env.GALLASPY_ACCOUNT_ACCESS_CUTOFF_COVERAGE_VERIFIED !== "true" ||
      env.GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY !== "true" ||
      (env.VERCEL_ENV && env.VERCEL_ENV !== "production")) return null;
  return env.GALLASPY_ACCOUNT_DELETION_MAX_DAYS === String(APPROVED_DAYS) ? APPROVED_DAYS : null;
}
// All dependencies operate using a verified user ID only; no user target is accepted from JSON.
export async function handleDeletion(request, deps, days) {
  if (days !== APPROVED_DAYS) return unavailable();
  if (!["GET","POST"].includes(request.method)) return fail("Method not allowed.",405);
  const bearer = request.headers.get("authorization")?.match(/^Bearer ([^\s]{1,8192})$/);
  if (!bearer) return fail("Authentication required.",401);
  try {
    const user = await deps.authenticate(bearer[1]);
    if (!user || !UUID.test(user.id) || !user.email || !user.email_confirmed_at || user.is_anonymous) {
      return fail("Sign in with a verified email address.",401);
    }
    if (request.method === "GET") {
      const existing = await deps.getRequest(user.id);
      return send({success:true,maxDays:days,request:existing ? publicRequest(existing) : null});
    }
    let input;
    try {input = await readBody(request);} catch {return fail("Invalid request.",400);}
    if (!input || typeof input !== "object" || Array.isArray(input)) return fail("Invalid request.",400);
    const keys = Object.keys(input).sort().join(",");
    const start = input.action === "start" && keys === "action";
    const confirm = input.action === "confirm" && keys === "action,challenge,code" &&
      typeof input.challenge === "string" && UUID.test(input.challenge) &&
      typeof input.code === "string" && /^\d{6,8}$/.test(input.code);
    if (!start && !confirm) return fail("Invalid request.",400);
    const existing = await deps.getRequest(user.id);
    if (existing) return send({success:true,maxDays:days,request:publicRequest(existing)});
    if (start) {
      const challenge = await deps.reserve(user);
      if (!challenge) return fail("Please wait at least 60 seconds before requesting another code.",429);
      if (!UUID.test(challenge)) throw new Error("Invalid challenge");
      if (!await deps.sendCode(user.email)) return fail("Unable to send a verification code. Please wait and try again.",503);
      return send({success:true,challenge,maxDays:days});
    }
    if (!await deps.takeAttempt(user,input.challenge)) {
      return fail("Code session expired or unavailable. Request a new code.",409);
    }
    if (!await deps.verifyCode(user,input.code)) return fail("Unable to verify the code. Check your email or request a new code.",400);
    const receipt = await deps.confirm(user,input.challenge,days);
    if (!receipt) {
      const prior = await deps.getRequest(user.id);
      if (prior) return send({success:true,maxDays:days,request:publicRequest(prior)});
      return fail("Code session expired. Request a new code.",409);
    }
    return send({success:true,maxDays:days,request:publicRequest(receipt)},202);
  } catch {
    // Do not log tokens, code, email, or downstream error objects.
    return unavailable();
  }
}
