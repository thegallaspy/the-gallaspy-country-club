# V4.6B — isolated native checkout and individual passes

**Not a release build or a production deployment.** V4.5 local Supabase and Square Sandbox remain unchanged. Only development-mode iOS with explicit flags can display this test. V4.6A's HTTP bridge remains reservation-only. No card token is allowed over HTTP from the device, and no real cards or personal data are allowed.

## Design

* Selected iPhone and Mac join the same private Tailscale network. Tailscale Serve (NOT Funnel) provides trusted HTTPS on port 8443, proxying only to 127.0.0.1:8092. No custom CA, ATS bypass, public tunnel, new Supabase project or DB changes.
* Ingress requires the exact configured HTTPS origin, trusted Serve HTTPS/identity/source headers, exact selected iPhone Tailscale IP(s), fresh random pairing code, and rate limit. Only local Mac processes are in the loopback trust boundary. No CORS or arbitrary proxy routes. Certificate hostname may be recorded publicly: choose a neutral machine name before issuance.
* Five synthetic verified Auth profiles per session, server-issued reservation UUID, server-approved amount and identity, app-specific Square Sandbox application ID. Payment only handles the registered owner and same operation. The card entry SDK generates the one-time token, closes its input UI, and then sends the token via exact TLS origin. Card entry closure does not mean payment succeeded.
* The bridge locks any attempted payment for that purchase; if uncertain, refresh, don't submit again. DB and Square retain existing idempotency safeguards. Processing payment blocks expiry until reconciliation. No nonce is logged or persisted; no blind retries or passes before confirmation.
* Each paid golfer independently claims their own pass by verified synthetic identity. Optional media consent is separately unchecked by default. Individual stroke play, not group scoring. All credentials are test records.

## Install

On Mac run the development branch archive pinned to the announced commit, tests, then bash development/v46b/install.sh. Installer checks V4.6A exact file digests, runs original and updated Expo TypeScript verification, backs up the three changed files and rolls back if updated TypeScript fails. Adds a new gateway, never replaces V4.6A; native SDK and iOS framework links remain untouched. Public informational screen layout is unchanged; only the development registration test appears before the static price schedule.

## Test

1. Finish or let old unpaid holds expire; stop the old HTTP bridge. Keep isolated Docker Supabase and Next loopback 8090 running.
2. Install Tailscale from its official download/App Store on Mac/iPhone, sign into the same authorized account, enable the VPN on both. Check account plan terms; no new cloud database. Don't enable Funnel, exit nodes, subnet routes, or expose Supabase/Next.
3. Run python3 "$HOME/the-gallaspy-country-club/development/v46b/start-private.py" from a Mac Terminal. Choose iPhone in device list. Confirm hostname privacy. Enter ONLY the public Square sandbox application ID (starts sandbox-sq0idb-), from the same Square Sandbox application as already configured V4.5 server credentials. Never enter access token. Serve may prompt to enable HTTPS; inspect hostname. Keep terminal open. Don't share pairing code.
4. Run bash "$HOME/the-gallaspy-country-club/development/v46b/start-metro.sh" in another Terminal. Only separate public configuration enters Expo; no server env/keys. If 8084 already in use, stop and diagnose, don't change unrelated processes.
5. Launch installed development client against new Metro URL, in TGC I Portal / Players connect to prefilled HTTPS origin with fresh pairing code. Verify quote and seats; choose 4 golfers, divisions, synthetic terms. Reserve; verify unpaid $400 if server quote $100. Golfer 5 must have no purchase or pass. Switch back to purchaser.
6. Tap Pay · Sandbox, confirm test amount. Use official Square Sandbox Visa 4111 1111 1111 1111, CVV 111, future expiry, valid test postal code. See https://developer.squareup.com/docs/devtools/sandbox/payments. No real money.
7. Inspect server-confirmed status/registration number; individually claim passes as golfers 1–4. Verify Golfer 5 sees no pass. Cancel/expiry/processing paths must fail closed; don't intentionally retry an unresolved payment.
8. Close Serve and gateway with Ctrl+C. Local synthetic holds expire normally. If unresolved, use read-only Square Dashboard inspection and protected operator reconciliation; never re-pay.

If connection fails, do not fall back to HTTP for payment. Verify both VPN devices online on same tailnet, Serve output available only within tailnet, and exact phone selected. Actual Tailscale/iOS/Square SDK behavior and Mac TypeScript validation still required.

## Further release gates (not enabled by this patch)

- Real verified account integration; durable order retrieval across device/app sessions without synthetic bridge.
- Approved final capacity, entry/refund/waiver/competition policy versions, media opt-in; operational payment reconciliation, signature-verified webhooks, refunds/cancellation, receipt and audit review.
- Production HTTPS native + website API with rate limits, RLS, no developer flags, no synthetic identities, no secrets in bundle; signed release build and production deployment approval.
- Payment test cases: valid card, cancellation, failed/uncertain payment, concurrency, duplicate retries, expired holds and all quantities; individual pass ownership from both channels; app regression check GPS, scoring, auth, membership, payment, account isolation.
- Apple/TestFlight release QA, support/privacy disclosures, approved event records; sponsor/vendor inquiry and locker verification are separate pending checks.

References: https://tailscale.com/docs/features/tailscale-serve ; https://tailscale.com/docs/reference/tailscale-cli/serve ; https://tailscale.com/docs/how-to/set-up-https-certificates ; https://developer.squareup.com/docs/in-app-payments-sdk/quick-start .
