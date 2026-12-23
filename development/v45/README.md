# V4.5A — isolated local Supabase/Auth/API integration

The V4.4C PostgreSQL foundation and real two-session race tests passed on the Mac. This next package mounts **two new development-only routes** against that same engine. It does not replace the current website checkout, Expo authentication, Square card-entry module, membership, or production API.

- Website: `/api/invitational/sandbox/[action]`
- Mobile contract: `/api/mobile/championship/sandbox/[action]`

These are intentionally not the live routes. The server refuses requests outside Next development mode, the explicit V4.5 flag, the exact local test project origin, the exact loopback web port, and the V4.5 header. The actual native UI and LAN/iPhone card entry are the next phase **after** the server smoke passes.

## Requirements
- Existing downloaded `development/v44c` sources (validated foundation and synthetic baseline)
- Docker Desktop or another local Docker-compatible engine, running locally
- Supabase CLI (install with `brew install supabase/tap/supabase` if missing)
- Node with `--env-file` support and current website dependencies
- Square **Sandbox** access token and location ID from the same sandbox account; never production credentials

The initial server only listens at `127.0.0.1:8090` and must not be exposed via ngrok, Expo tunnel, Vercel, public Wi-Fi or Internet. The Supabase local stack may publish additional container ports; use a trusted local development network and only synthetic data.

## Run from the repository root

```bash
node --test development/v45/*.test.mjs
bash development/v45/install.sh
bash development/v45/setup-local.sh
```

The installer refuses to overwrite any existing target directories. The local setup aborts if ports or a workspace/configuration already exist, creates a dedicated local Supabase folder, generates migrations using the CLI, starts only local Docker services, and creates a private config file (permissions 600) outside Git. It does not link to a cloud project. Startup can take several minutes the first time. Do not paste the CLI's full status or private logs; they can contain local keys.

Next, when Square Sandbox credentials are available:

```bash
bash development/v45/configure-square.sh
```

This uses a read-only call to Square's sandbox locations endpoint to validate that access token and location ID correspond. Inputs are hidden and never printed. No payment is made.

Start a separate website development server in one Terminal:

```bash
cd "$HOME/the-gallaspy-country-club/gallaspy-website"
node --env-file="$HOME/.gallaspy-v45-sandbox.env" \
  node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 8090
```

Do not open or test the existing production checkout routes on this dev server. In a second Terminal:

```bash
cd "$HOME/the-gallaspy-country-club/gallaspy-website"
node --env-file="$HOME/.gallaspy-v45-sandbox.env" \
  lib/championship-v45/smoke.mjs --configure
```

This configures a **synthetic 24-seat test event**, creates four synthetic verified accounts via local Supabase Auth, tests both API routes, reserves four golfers, tests replay, cross-account access, and rejection of claims before payment. **Does not charge Square.** Configuration is allowed only on an empty disabled test engine; there is no production capacity decision.

After the no-payment smoke succeeds, explicitly opt into the sandbox test transaction:

```bash
node --env-file="$HOME/.gallaspy-v45-sandbox.env" \
  lib/championship-v45/smoke.mjs --pay
```

The runner uses the documented Square fake test nonce, not a real card; creates a new synthetic reservation; verifies both routes; confirms payment, replays the same operation, checks one persisted receipt and four individual credentials; tests wrong-player claim rejection and separate successful claims. If an outcome is uncertain, it stops—never retry with a new operation to resolve an ambiguous attempt. Use V4.4C reconciliation. The developer test accounts and receipts are synthetic and stay in the isolated stack for inspection; no emails are sent. Reset only this isolated project if needed; never run reset on the original Gallaspy projects.

When done, stop the separate Next dev server with Ctrl+C, then stop this local stack (without removing data) from the exact newly created local directory:
```bash
cd "$HOME/Developer/gallaspy-championship-sandbox-v45"
supabase stop
```

## Verification and limits
- The 14 existing adapter tests and 5 new route/config tests passed in the authoring environment (19 total).
- Shell scripts have been syntax checked and relative route import paths checked. Real Next compilation, Supabase CLI/Docker startup, real local Auth/PostgREST, Square sandbox provider responses and iPhone behavior still require the Mac runs above.
- Both known hosted Supabase project references are blocked. Configuration is explicitly namespaced and does not reuse `SUPABASE_URL`, existing payment variables, or Expo settings. The V4.5 adapter extends the V4.4C server guard only to permit the explicit local loopback API. Hosted mode is staged but not selected and would require a separately approved isolated project.
- V4.4C remains the migration source; do not deploy after these tests alone. Production cutover, final capacity, actual reviewed policies, webhooks/reconciliation worker, refunds, notifications, credential eligibility/revocation, abuse controls and native UX remain release blockers. No production migration or charge performed.

References: [Supabase local development](https://supabase.com/docs/guides/local-development), [Next.js Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [Square Sandbox payments](https://developer.squareup.com/docs/devtools/sandbox/payments).
