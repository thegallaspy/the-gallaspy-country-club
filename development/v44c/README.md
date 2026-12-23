# Gallaspy V4.4C — championship transaction foundation

**Status: staged source, sandbox only.** None of these files mount a live endpoint or change deployed data. Do not merge or deploy as a replacement for the Mac's newer uncommitted files. The current GitHub baseline is older than the local source reports. This directory is intentionally additive.

## Confirmed registration model
- The Gallaspy Championship I: June 21, 2027, 10 AM Eastern, Sugar Creek Golf & Tennis.
- One purchase pays for 1–4 golfers, not a team competition. Each golfer has their own unique ID, Men's/Women's division, identity and separately recorded policy acceptance. A group purchase is only a payment grouping.
- 18-hole individual stroke play. Scoring and admission must later look up the **individual claimed paid player**, not the purchaser or purchase number. No shared scorecard or membership entitlement.
- Server-calculated per-player rates (America/New_York dates): Dec 9–Feb 1 $100, Feb 2–May 1 $150, May 2–June 1 $200; closed June 2 at midnight Eastern. One through four cost 100/200/300/400, 150/300/450/600, 200/400/600/800 USD respectively. Reservation TTL up to 10 minutes, clipped at pricing boundaries.
- Capacity is intentionally **unset** (business range 48–72, final fixed cap pending). Event is seeded disabled. Set final capacity and approved versions only after test and release review.
- Each entry requires its own distinct email and division. Purchaser may reserve seats for others, but buying is not proof of their identity. A group roster may mix divisions; scoring remains individual. The purchaser's purchase acknowledgements do not claim or waive on behalf of other golfers.
- Individual credential identifier is a random UUID, not an authentication secret. The golfer signs in to an independently verified mailbox, explicitly claims the matching confirmed entry, accepts the individual policy versions and chooses media consent. The service checks the verified Supabase identity server-side. The credential does not grant membership or account access by itself.

## Contents
- `foundation.sql`: additive migration source. Creates event, registration operation and per-player tables. SQL RPCs are security-invoker, service-role only; browser roles receive no table or execute privileges (including TRUNCATE). Includes reservation, payment-start, provider-ID journal, finalize, claim, advisory quote and a legacy insert guard. Legacy receipt table is preserved, with a nullable operation FK; existing rows are never deleted.
- `registration-service.mjs`: server-only reference adapter; calls Supabase Auth and RPCs, uses an explicit isolated Square sandbox gate. Hard-blocks the shared production project. It does not construct a Supabase client; the caller must create the server client with actual matching isolated SUPABASE_URL and a server-only key.
- `http-adapter.mjs`: framework-neutral Response/Request handler to mount deliberately, using route-bound channel/action, explicit bearer auth, response no-store, bounded JSON request and HTTP 202 for unresolved payment. Never mount reconciliation as a customer route.
- `registration-service.test.mjs` and `http-adapter.test.mjs`: Node test runner mocks. No external requests.
- `isolated-tests.sql`: database transaction assertions with synthetic records, rolled back. Must be run on an empty, separate test database. Requires psql and a clock within the registration window; tests pricing boundaries separately. Not a live migration.
- `isolated-baseline.sql`: synthetic local-only fixture matching the legacy columns used by the foundation, for local SQL tests when existing migrations do not recreate the audited registration table. NOT a production migration or a claim to all legacy schema behavior.

## Transaction contract

1. `quote` returns unit-price, policy versions, current advisory remaining seats and readiness. It is not a reservation or payment authorization.
2. `reserve`: authenticate the bearer token with Supabase Auth getUser and verified email, normalize 1–4 player records, check accepted purchase policies and current version, serialize using the event row lock, calculate cents using server time, then create the operation and roster together. The client persists one UUID requestKey for this logical purchase; replay only identical purchaser/roster/policy/channel input. A modified roster requires a new explicit purchase after expiration or confirmed cancellation; no silent fresh key.
3. `pay`: authenticated purchaser provides operationId, confirmed expectedAmountCents, and transient Square card nonce. The database grants exactly one transition to processing. Square reference_id and idempotency_key are the operation UUID. Amount and location are from the committed snapshot, not client input. The code rejects cash/external/stored card sources. No raw card number, CVV, nonce, auth token or provider error payload is written to a DB, URL, log or queue by this adapter.
4. Check Square payment reference, ID, amount, currency, source, location and status. Journal verified payment ID first; finalize exactly once using a SQL transaction that writes the legacy receipt and marks the operation confirmed. The roster becomes claimable only on confirmed state. A DB failure never grants paid status to a customer.
5. Unknown provider results, timeout, HTTP error, malformed response, pending payment or failed finalization stay processing, preserve seats and return a reconciliation-required status. No automatic retry or release of processing operations. Unpaid reservations alone expire. A worker can retrieve a known provider ID with GetPayment, verify it and finish or record a definitive FAILED/CANCELED state. If no ID is available, find it through a signature-verified webhook or a restricted reconciliation job searching Square by time/location/reference; never infer failure from an empty initial search. Do not implement retries with new idempotency keys. Safe cancellation/refund flows are release blockers.
6. `status` reads only the purchaser's operation and after confirmation displays purchase number + individual non-secret credential identifiers; `claimable` lists only entries matching the caller's verified mailbox; `claim` binds one confirmed credential to that account and stores its individual acknowledgment and media choice.
7. A future scorecard/check-in authorization must require confirmed payment, the corresponding claimed user ID, required individual consent, and current eligibility. Implement explicit cancellation/refund/revocation state before any live use.

### Request contract

A route chooses channel (`website` or `native`) server-side. All except quote require explicit Bearer authorization. Use a single shared server implementation.

| Action | Method | JSON body |
| --- | --- | --- |
| quote | GET | none |
| reserve | POST | requestKey (UUID), players (1–4 objects), policyVersions, acceptedPurchasePolicies (true) |
| pay | POST | operationId, expectedAmountCents, sourceId (one-time Square card token) |
| status | POST | operationId |
| claimable | POST | {} |
| claim | POST | credentialId, policyVersions, acceptedPlayerPolicies (true), mediaConsent (boolean) |

Player object: firstName, lastName, email, division (`mens`/`womens`), optional phone, city, state, shirtSize. Use existing form validation and preserve required fields/handicap data at integration; this draft does not yet implement handicap verification or net scoring. Policy versions: terms, refund, waiver, rules strings from reviewed server policy documents; no defaults were invented. The app must render the actual documents and obtain the acknowledgements before sending flags. Do not assume an organizer can accept another golfer's individual waiver.

## Verification instructions

From repository root run:
```sh
node --test development/v44c/*.test.mjs
```
The adapter tests passed 14/14 in the authoring environment. They use mocks and do not establish actual PostgreSQL lock behavior, Supabase RPC exposure, Square transport, or device functionality.

On a truly separate disposable local Supabase instance (never the shared project or membership-dev):
1. Run `supabase --version`, `supabase migration new --help`, `supabase db --help`, `supabase db advisors --help`. Initialize local Supabase in a temporary scratch directory and start it using the installed CLI/Docker. Use the audited legacy schema or, only where missing on a disposable DB, the synthetic baseline. Never import real registration/identity data.
2. Create a migration via `supabase migration new gallaspy_v44c_championship_foundation`; copy foundation.sql into the CLI-created migration file. Apply it to the **local** database only using the installed CLI's documented local workflow; inspect migration history. If using raw psql for scratch iteration, run foundation.sql only on the isolated instance.
3. Run `psql "$ISOLATED_DATABASE_URL" -v ON_ERROR_STOP=1 -f development/v44c/isolated-tests.sql`. Tests require no existing registration/operation rows; they run synthetic fixtures using the service role and roll back. Confirm actual anon/authenticated role isolation and service RPC grants; run security/performance advisors.
4. Concurrent capacity test, using two separate isolated DB sessions or two independently authenticated sandbox accounts: enable test event capacity=4 and fire two four-player reservations simultaneously with distinct keys/emails. Exactly one may reserve; the other must receive capacity_unavailable. Test expiration, simultaneous pay (one Square request), replay, verify amount/identity mismatches, payment recovery and failed/canceled status. Test 1/2/3/4 golfers, both divisions, cutoff and closed pricing, wrong-account claim and status, no leakage of other players' credentials. Reset the isolated test DB afterwards, never reset production.
5. Configure environment variables on the **server only**: SUPABASE_URL and GALLASPY_CHAMPIONSHIP_TEST_SUPABASE_URL equal the isolated HTTPS project, server Supabase key, GALLASPY_CHAMPIONSHIP_SANDBOX_ENABLED=1, SQUARE_ENVIRONMENT=sandbox, SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID. Do not use production credentials. Configure the event with matching sandbox environment/location, synthetic policy versions and test capacity. The reference adapter intentionally refuses production and refuses the known shared registration project even in sandbox.
6. Hook native and website sandbox checkout to the authenticated server adapter, test with Square sandbox cards only, validate real provider responses and webhook/recovery worker in the isolated project, then test group purchase/individual claims on the iPhone. No native dependency rebuild is required by this server-only package.

## Do not activate production until all cutover gates pass
- Reconcile actual deployed Vercel commit, Mac website source + release snapshot, Expo source, shared Supabase project, and Square account/location. GitHub main was older (hard-coded $200 and one golfer); do not overwrite the Mac's later dynamic-pricing code. Preserve working membership, authentication, GPS, scoring, shop, QR/dev client and navigation. Do not expose the Supabase service key to Expo or web browser.
- Verify both old payment writers (`/api/invitational/register`, `/api/invitational/payment`) are atomically replaced/gated before enabling the event. The DB insert guard cannot prevent an old writer from charging before a rejected insert. Put checkout into maintenance during controlled cutover; confirm no in-flight old payments and audit Square for paid-but-unpersisted legacy transactions (empty registration table is not proof). Resolve legacy rows before enabling; draft fails closed if any exist.
- Confirm capacity, final policy documents and purchaser vs player acknowledgments, ability to correct golfer contact details, enroll players without email access if approved, retention/account deletion and duplicate-email policy. Add versioned notifications (purchaser receipt plus private per-player claim invitation), outbox/retry without duplicate charges; no inferred policy terms. Implement rate limiting per user/IP and reservation-abuse defenses; add authenticated logs/alerting without secrets. Enforce server-side body schema, CSRF considerations, native/web card verification and Square buyer verification/SCA where applicable.
- Implement signed Square webhook handling and protected reconciliation scheduler including stale processing operations and no-ID cases, payment refunds/cancellations/chargebacks, entitlement/scorecard revocation, and reconciliation operator runbook. Do not ever release processing seats on an unverified outcome. Add account deletion safeguards/retention handling; auth UUIDs are deliberately historical identifiers, not foreign keys that can delete paid history.
- Execute real isolated SQL assertions, race tests, security advisors, actual Square sandbox integration, website + iPhone QA and regression checks. Review the staged production migration including legacy grant removal against latest schema, then obtain explicit release approval. The current adapter has no production-payment switch; separately implement/review a production adapter with strict environment separation after sandbox acceptance.
- No live charges, migrations, deployments, real credentials, notifications or registration opening were performed in this development pass.

## Documentation consulted
- Supabase row-level security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase changelog: https://supabase.com/changelog.md
- Square payment creation and idempotency: https://developer.squareup.com/reference/square/payments-api/CreatePayment and https://developer.squareup.com/docs/build-basics/common-api-patterns/idempotency
- Square sandbox card tokens: https://developer.squareup.com/docs/devtools/sandbox/payments
