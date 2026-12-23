// Server-only adapter. Import only from trusted Node/server routes, never Expo.
// No live routes are mounted by this module. See README.md for coordinated cutover.
const EVENT = 'the-gallaspy-2027';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SANDBOX = 'https://connect.squareupsandbox.com';
const PROTECTED_PROJECTS = ['thongxydgabymmriuwke','jyjxrnvnakxdrnqnwkjp'];
const policyKeys = ['terms', 'refund', 'waiver', 'rules'];

export class RegistrationError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
const fail = (code, status) => { throw new RegistrationError(code, status); };
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const uuid = value => typeof value === 'string' && UUID.test(value);
function text(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail('invalid_input');
  return value.trim();
}
function email(value) {
  const e = text(value, 254).toLowerCase();
  if (!EMAIL.test(e)) fail('invalid_email');
  return e;
}
function versions(value) {
  if (!object(value) || Object.keys(value).length !== policyKeys.length) fail('invalid_policies');
  return Object.fromEntries(policyKeys.map(k => [k, text(value[k], 100)]));
}
function playerList(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 4) fail('invalid_quantity');
  const players = value.map(p => {
    if (!object(p) || !['mens','womens'].includes(p.division)) fail('invalid_player');
    const result = { firstName: text(p.firstName, 80), lastName: text(p.lastName, 80),
      email: email(p.email), division: p.division };
    for (const [key, max] of [['phone',40],['city',100],['state',100],['shirtSize',30]]) {
      if (p[key] !== undefined && p[key] !== null && p[key] !== '') result[key] = text(p[key],max);
    }
    return result;
  });
  if (new Set(players.map(p => p.email)).size !== players.length) fail('duplicate_player_email');
  return players;
}
export function priceAt(date) {
  const t = +new Date(date);
  if (t >= +new Date('2026-12-09T05:00:00Z') && t < +new Date('2027-02-02T05:00:00Z')) return 10000;
  if (t >= +new Date('2027-02-02T05:00:00Z') && t < +new Date('2027-05-02T04:00:00Z')) return 15000;
  if (t >= +new Date('2027-05-02T04:00:00Z') && t < +new Date('2027-06-02T04:00:00Z')) return 20000;
  return null;
}
const knownErrors = new Map([
  ['registration_closed', 409], ['capacity_unavailable', 409], ['idempotency_conflict', 409],
  ['duplicate_player_email', 400], ['invalid_player', 400], ['invalid_players', 400],
  ['invalid_request', 400], ['invalid_quantity', 400], ['invalid_claim', 400],
  ['player_already_reserved', 409], ['policy_version_changed', 409],
  ['operation_not_found', 404], ['player_not_found', 404], ['event_not_found', 404],
  ['configuration_changed', 409], ['legacy_reconciliation_required', 503],
]);
function safeDbError(error) {
  // Never return Postgres error details or row data to clients.
  if (knownErrors.has(error?.message)) fail(error.message, knownErrors.get(error.message));
  fail('registration_service_unavailable', 503);
}
function checkConfig(env) {
  // Explicit sandbox-only gate and explicit isolated Supabase URL. Fail closed
  // if pointed at the shared registration production project.
  let actual, expected;
  try {
    actual = new URL(env.SUPABASE_URL);
    expected = new URL(env.GALLASPY_CHAMPIONSHIP_TEST_SUPABASE_URL);
  } catch { fail('registration_disabled', 503); }
  const local = env.GALLASPY_CHAMPIONSHIP_TEST_MODE === 'local' &&
    actual.protocol === 'http:' && actual.hostname === '127.0.0.1' && actual.port === '54321';
  if ((!local && actual.protocol !== 'https:') || actual.origin !== expected.origin ||
      actual.username || actual.password || actual.pathname !== '/' || actual.search || actual.hash ||
      PROTECTED_PROJECTS.some(ref => actual.hostname.includes(ref)) ||
      env.GALLASPY_CHAMPIONSHIP_SANDBOX_ENABLED !== '1' ||
      env.SQUARE_ENVIRONMENT !== 'sandbox' ||
      !env.SQUARE_ACCESS_TOKEN || !env.SQUARE_LOCATION_ID) fail('registration_disabled', 503);
}
function publicOperation(op) {
  if (!op) fail('operation_not_found', 404);
  return {
    operationId: op.id, state: op.state, quantity: op.player_quantity,
    pricePerPlayerCents: op.price_per_player_cents,
    totalAmountCents: op.total_amount_cents, currency: op.currency,
    expiresAt: op.expires_at,
    paymentConfirmed: op.state === 'confirmed',
    requiresReconciliation: op.state === 'processing',
  };
}
function verifySquarePayment(payment, operation, location) {
  // Verify identity and monetary attributes even if Square returns HTTP 200.
  if (!object(payment) || typeof payment.id !== 'string' || !payment.id ||
      payment.source_type !== 'CARD' ||
      payment.reference_id !== operation.id ||
      payment.amount_money?.amount !== operation.total_amount_cents ||
      payment.amount_money?.currency !== operation.currency ||
      payment.location_id !== location ||
      !['COMPLETED','FAILED','CANCELED','APPROVED','PENDING'].includes(payment.status)) return null;
  return {
    p_operation: operation.id, p_payment_id: payment.id, p_reference: payment.reference_id,
    p_amount: payment.amount_money.amount, p_currency: payment.amount_money.currency,
    p_environment: 'sandbox', p_location: payment.location_id,
    p_status: payment.status, p_receipt_url: typeof payment.receipt_url === 'string' &&
      /^https:\/\//.test(payment.receipt_url) ? payment.receipt_url : null,
  };
}
export function createChampionshipService({db, env, fetchImpl = globalThis.fetch}) {
  async function rpc(name, args) {
    const {data, error} = await db.rpc('gallaspy_v44c_' + name, args);
    if (error) safeDbError(error);
    return data;
  }
  async function identity(bearer) {
    if (typeof bearer !== 'string' || !bearer.startsWith('Bearer ') || bearer.length > 8192)
      fail('authentication_required', 401);
    const token = bearer.slice(7).trim();
    if (!token) fail('authentication_required', 401);
    const {data, error} = await db.auth.getUser(token);
    const u = data?.user;
    if (error || !uuid(u?.id) || !u?.email_confirmed_at || !u.email || u.is_anonymous)
      fail('verified_account_required', 401);
    return {id: u.id, email: email(u.email)};
  }
  async function ownedOperation(id, user) {
    if (!uuid(id)) fail('invalid_operation');
    const {data, error} = await db.from('championship_registration_operations')
      .select('*').eq('id', id).eq('purchaser_user_id', user.id).eq('event_code', EVENT).maybeSingle();
    if (error) safeDbError(error);
    if (!data) fail('operation_not_found',404);
    return data;
  }
  async function byIdForWorker(id) {
    if (!uuid(id)) fail('invalid_operation');
    const {data, error} = await db.from('championship_registration_operations')
      .select('*').eq('id', id).eq('event_code', EVENT).maybeSingle();
    if (error) safeDbError(error);
    if (!data) fail('operation_not_found',404);
    return data;
  }
  async function finalize(operation, payment) {
    const args = verifySquarePayment(payment, operation, env.SQUARE_LOCATION_ID);
    if (!args) return { ...publicOperation(operation), requiresReconciliation: true };
    try {
      const {p_status, p_receipt_url, ...observedArgs}=args;
      const observed=await rpc('observe_payment',observedArgs);
      if(observed.state!=='processing') return publicOperation(observed);
      if(!['COMPLETED','FAILED','CANCELED'].includes(p_status)) return publicOperation(observed);
      return publicOperation(await rpc('finalize',{...observedArgs,p_status,p_receipt_url}));
    } catch { return { ...publicOperation(operation), requiresReconciliation: true }; }
  }
  function squareHeaders() {
    return {Authorization:'Bearer '+env.SQUARE_ACCESS_TOKEN,'Content-Type':'application/json',
      'Square-Version':'2026-07-15'};
  }
  async function quote() {
    checkConfig(env);
    const result=await rpc('quote',{p_event:EVENT});
    if (!result) fail('event_not_found',404);
    return result;
  }
  // Reserve takes a durable random key generated once by the purchaser client.
  // channel MUST come from the trusted calling route, not the request body.
  async function reserve(bearer, input, channel) {
    checkConfig(env);
    const u = await identity(bearer);
    if (!object(input) || !uuid(input.requestKey) || input.acceptedPurchasePolicies !== true ||
        !['website','native'].includes(channel)) fail('invalid_request');
    const op = await rpc('reserve', {
      p_event:EVENT, p_user:u.id, p_email:u.email, p_key:input.requestKey, p_channel:channel,
      p_players:playerList(input.players), p_versions:versions(input.policyVersions), p_accepted:true,
    });
    return publicOperation(op);
  }
  async function pay(bearer, input) {
    checkConfig(env);
    const u = await identity(bearer);
    if (!object(input) || !uuid(input.operationId)) fail('invalid_request');
    const before = await ownedOperation(input.operationId, u);
    if (before.state !== 'reserved') return publicOperation(before);
    if (!Number.isSafeInteger(input.expectedAmountCents) ||
        input.expectedAmountCents !== before.total_amount_cents) fail('amount_changed',409);
    const sourceId = text(input.sourceId, 2048);
    if (!/^cnon:[A-Za-z0-9_-]+$/.test(sourceId) || /^cnon:gift-card/i.test(sourceId)) fail('invalid_card_token');
    // Source token is transient. Never put it in the DB, logs, URLs or an outbox.
    // This code intentionally does not re-submit a processing operation.
    const started = await rpc('begin_payment', {
      p_operation:before.id, p_user:u.id, p_environment:'sandbox', p_location:env.SQUARE_LOCATION_ID,
    });
    const operation = started.operation;
    if (started.started !== true) return publicOperation(operation);
    try {
      const result = await fetchImpl(SANDBOX+'/v2/payments', {
        method:'POST', headers:squareHeaders(), signal:AbortSignal.timeout(25000),
        body:JSON.stringify({
          source_id:sourceId, idempotency_key:operation.id,
          amount_money:{amount:operation.total_amount_cents,currency:operation.currency},
          location_id:env.SQUARE_LOCATION_ID, autocomplete:true, reference_id:operation.id,
        }),
      });
      // A 4xx/5xx response, timeout, malformed reply, nonterminal payment, or
      // failed DB finalize is NOT permission to retry with a different key.
      if (!result.ok) return publicOperation(operation);
      const payload = await result.json();
      return await finalize(operation, payload.payment);
    } catch { return publicOperation(operation); }
  }
  async function getPurchase(bearer, id) {
    checkConfig(env);
    const u = await identity(bearer);
    const operation = await ownedOperation(id, u);
    const result = publicOperation(operation);
    if (operation.state !== 'confirmed') return result;
    const {data:reg,error:regErr} = await db.from('invitational_registrations')
      .select('registration_number').eq('id',operation.registration_id).single();
    if (regErr) safeDbError(regErr);
    const {data:players,error} = await db.from('championship_players')
      .select('id,player_position,first_name,last_name,division,player_accepted_at')
      .eq('operation_id',operation.id).order('player_position');
    if (error) safeDbError(error);
    return {...result, registrationNumber:reg.registration_number,
      players:players.map(p=>({credentialId:p.id,position:p.player_position,firstName:p.first_name,
        lastName:p.last_name,division:p.division,claimed:!!p.player_accepted_at}))};
  }
  // List only confirmed players addressed to the authenticated verified mailbox.
  // Credential identifier is a locator, NOT a password or authorization token.
  async function claimablePlayers(bearer) {
    checkConfig(env);
    const u = await identity(bearer);
    const {data,error} = await db.from('championship_players')
      .select('id,first_name,last_name,division,claimed_user_id,championship_registration_operations!inner(event_code,state,policy_versions)')
      .eq('email',u.email).eq('championship_registration_operations.event_code',EVENT)
      .eq('championship_registration_operations.state','confirmed');
    if (error) safeDbError(error);
    return data.filter(p=>!p.claimed_user_id || p.claimed_user_id===u.id).map(p=>({
      credentialId:p.id,firstName:p.first_name,lastName:p.last_name,division:p.division,
      claimed:p.claimed_user_id===u.id,policyVersions:p.championship_registration_operations.policy_versions,
    }));
  }
  async function claim(bearer,input) {
    checkConfig(env);
    const u = await identity(bearer);
    if (!object(input)||!uuid(input.credentialId)||input.acceptedPlayerPolicies!==true||
        typeof input.mediaConsent!=='boolean') fail('invalid_claim');
    const p = await rpc('claim',{
      p_player:input.credentialId,p_user:u.id,p_verified_email:u.email,
      p_versions:versions(input.policyVersions),p_accepted:true,p_media:input.mediaConsent,
    });
    return {credentialId:p.id,firstName:p.first_name,lastName:p.last_name,division:p.division,claimed:true};
  }
  // NOT an HTTP route. A protected worker/operator may use a previously found
  // Square payment ID (for example from a signature-validated webhook).
  // No new CreatePayment, and no release if the outcome cannot be verified.
  async function reconcileFromSquare(operationId,paymentId) {
    checkConfig(env);
    const op = await byIdForWorker(operationId);
    if (op.state!=='processing') return publicOperation(op);
    if (op.square_environment!=='sandbox'||op.square_location_id!==env.SQUARE_LOCATION_ID)
      fail('configuration_changed',409);
    paymentId=paymentId ?? op.square_payment_id;
    if (typeof paymentId!=='string'||!paymentId||paymentId.length>192) fail('invalid_payment_id');
    if(op.square_payment_id && paymentId!==op.square_payment_id) fail('payment_mismatch',409);
    try {
      const res=await fetchImpl(SANDBOX+'/v2/payments/'+encodeURIComponent(paymentId),{
        method:'GET',headers:squareHeaders(),signal:AbortSignal.timeout(25000),
      });
      if (!res.ok) return publicOperation(op);
      const payload=await res.json();
      if(payload?.payment?.id!==paymentId) return publicOperation(op);
      return await finalize(op,payload.payment);
    } catch { return publicOperation(op); }
  }
  return {quote,reserve,pay,getPurchase,claimablePlayers,claim,reconcileFromSquare};
}
