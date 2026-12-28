# Native championship inquiry — isolated draft (not production ready)

The existing iPhone sponsor/vendor form expects GET and POST at /api/mobile/championship/inquiries. This handler implements that exact response contract with verified Supabase identity, matched account email, strict size and field validation, durable replay and transaction-serialized native-account rate limiting. It writes to the existing sponsorship inquiry schema only after separate approval and migration. The existing website submission route is unchanged.

## Local validation
- Run `node --test lib/championship-inquiry/handler.test.mjs` in gallaspy-website.
- Start the previously approved isolated local Supabase environment, not membership-dev or production.
- First verify the existing 20261028 sponsorship-inquiry migration on that isolated instance. Apply the review-only foundation.sql there; test schema/grants and verify anon/authenticated direct reads, writes and RPC calls fail. Do not add to the automatic migration runner.
- With isolated Auth credentials and loopback Supabase URL, explicitly set GALLASPY_NATIVE_CHAMPIONSHIP_INQUIRIES_ENABLED=true only locally. Test verified synthetic sponsor and vendor accounts, invalid/expired tokens, account-email mismatch, malformed payloads, precise retries including concurrent submits, 3 new distinct inquiries per identity per day, 429s, and database outages. Verify one row per successful unique inquiry and no unauthorized rows.
- Inspect operator access and ensure all accepted inquiries can be reviewed and responded to. Notification status is pending by default; this draft sends no email, does not claim notification delivery, does not approve a sponsorship or reserve vendor space, and never processes payment.
- Confirm data retention and account deletion for the new identity-bound records; confirm cross-channel abuse controls and queue monitoring. Require a distinct production rollout approval, an integration-tested schema, and removal of the loopback-only guard in a separately reviewed change. Do not simply enable a flag in Vercel. No service credentials or synthetic accounts are included.

The unit tests mock Auth and persistence; real PostgreSQL grant/locking, uniqueness and expiry behavior, SDK integration, admin handling and the native iPhone path still need verification.
