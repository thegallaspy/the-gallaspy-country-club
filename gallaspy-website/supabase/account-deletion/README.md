# Account deletion — V1 (release preparation, not live)

Apple App Review 5.1.1(v) requires an app that supports account creation to let users initiate account deletion. The native settings flow talks to the dedicated authenticated mobile endpoint. The endpoint sends an existing-account email OTP, verifies the code against the same server-verified identity, then transactionally records a request. It does not delete accounts, cancel membership, refund payments, or claim processing has completed.

## Installation and approval gates

The SQL in `foundation.sql` is a review-only file intentionally outside the migration runner: this development environment does not have the Supabase CLI or a local Postgres server. Do not paste it into the production SQL editor. In the isolated local Supabase project, generate a migration with `supabase migration new gallaspy_account_deletion_v1`, copy the reviewed SQL into the generated file, apply to local only, and test RLS/grants, attempt limits, expiry, concurrent starts/confirmations, rollback, and idempotency. Check that the existing email OTP template, rate limits and session policies work with the server-created verification session; only the new verification session is signed out locally. Use synthetic accounts only. The unit tests do not cover the real Auth/DB SDKs.

```sh
node --test lib/account-deletion/handler.test.mjs
```

Required server-side environment settings (intentionally absent by default):
- `GALLASPY_ACCOUNT_DELETION_ENABLED=true`
- `GALLASPY_ACCOUNT_DELETION_FULFILLMENT_READY=true`
- `GALLASPY_ACCOUNT_DELETION_MAX_DAYS`: exactly 7 (approved December 24, 2026; any other value is rejected)
- Existing Supabase URL, anon key, and server-only service key. Never ship the service key in an app.

Vercel preview environments are rejected. The approved operator is The Gallaspy Development Group, LLC. The deadline is seven Eastern calendar days from confirmed request, calculated by the database (America/New_York; including daylight-saving changes). The endpoint is not enabled by merely merging the code. Both gates must remain disabled until the local integration and operational fulfillment are verified. The API reads user identity from Supabase Auth, never from client request input. It uses server-only RPCs with RLS enabled and direct client permissions revoked. No OTPs or JWTs are persisted or logged. The queue stores immutable request identifiers, timestamps and status; challenges are short-lived and email-bound with a server secret. Add scheduled cleanup of expired challenges and a retention period for completed request audit records before enabling.

## Outstanding operational requirements

1. Assign an authorized staff operator within The Gallaspy Development Group, LLC, with monitoring and escalation for the approved seven-calendar-day SLA; establish the application-wide deletion/retention policy. Inventory actual tables, storage objects, public community content, scoring and tournament credentials, player records keyed by email, membership and payments, invitations, admin roles, and third-party providers. No blanket table deletes or email-only ownership assumptions.
2. Decide and implement a safe workflow for active monthly and annual memberships, pending payments/refunds, future event entries, and necessary accounting/competition records. Ensure future charges do not continue unknowingly. Handle privileged founder/owner requests and ensure account removal never bypasses governance or leaves orphan administrator access.
3. Implement authenticated administrative fulfillment, retry and escalation; revoke sessions, delete/anonymize verified associated account data and delete the Auth identity only when safe. Verify stored-data removal and access revocation. Track completion and notify the account holder; do not set completed before verified fulfillment. Handle notification delivery and due-date monitoring.
4. Update the public privacy policy and review billing/retention wording. Validate actual completion duration, collection of necessary records and request notification.
5. Test all stages with synthetic identities in an isolated environment, including incorrect account/session, OTP retries, interruption, background session behavior and disabled routes. Validate native Release build without Metro, dev flags, or test identity selectors.
6. Only then approve production migration and deployment, configure server settings, and verify the real public HTTPS route before App Store submission.

The mobile PR can be prepared now but is **not release-ready** until deletion is operational. No production deployment, live data, actual deletion or payment changes are authorized by this branch.

## Rollback-only hosted development database verification — December 28, 2026

The existing isolated `gallaspy-membership-dev` database (project ref `jyjxrnvnakxdrnqnwkjp`) was confirmed to have neither account-deletion table. Ran the review-only foundation plus `operations/rollback-smoke.sql` checks as a single explicitly rolled-back SQL transaction in development. Both tables were confirmed absent after rollback. Results: client grants denied for anon/authenticated, both tables have RLS enabled, and service-role exercises passed for cooldown, identity/email binding, attempts, expired challenge, required seven-day deadline, durable request receipt, and idempotent replay. Generated UUIDs only; no Auth accounts, actual OTPs, payment records, or production database changes. This is evidence of PostgreSQL execution and server-only grants, not a live migration, integrated API/Auth test, staff fulfillment, or complete deletion service. Keep both feature gates disabled until the remaining requirements are met.

## Operator coordination foundation — December 28, 2026

The reviewed `operations/operator-workflow.sql` adds server-only queue claims, 15-minute leases, releases with bounded reason codes, an insert-only event history for the service role, and aggregate deadline monitoring. A released or expired lease remains processing and keeps its original due date; another operator can claim it. Lease tokens are bound to request and operator. The caller must verify the actual staff identity and authorization before calling these RPCs; **no staff-facing endpoint, notification schedule, completion transition, or destructive worker exists yet**. A lease is coordination only: it does not authorize data destruction or prove that an external side effect was completed. The workflow deliberately cannot mark a request completed. Audit record retention and restricted access requirements must be finalized before rollout.

The foundation and operator SQL were executed together with `operations/operator-rollback-smoke.sql` under one rollback-only transaction in `gallaspy-membership-dev` (`jyjxrnvnakxdrnqnwkjp`). The test used synthetic UUIDs and actual service_role SQL permissions. Assertions passed for client grants, event-table RLS, audit modification denial, claim/renew/release ownership and token checks, incorrect reason rejection, expired lease recovery, reassigning, preserving the original deadline and uncompleted status, audit counts, and the overdue/next-24-hour/unclaimed summary. All three proposed tables were absent afterward. No real Auth users, email deliveries, payment records, persisted schema changes, or production modifications. Concurrency is implemented by conditional row updates; a simultaneous multi-connection race test remains outstanding.

Next: implement the verified staff adapter and scheduled deadline monitoring; finalize and test actual account-specific retention, billing resolution, Storage/Auth/session cleanup, completion notification, and post-condition verification. Never enable the public endpoint based on these coordination tests alone.

## Staff API draft — December 28, 2026

`app/api/mobile/admin/account-deletion/route.ts` adapts the operator RPCs to a restricted server-side HTTP handler. Separate operations-only flags `GALLASPY_ACCOUNT_DELETION_OPERATIONS_ENABLED=true` and `GALLASPY_ACCOUNT_DELETION_OPERATOR_IDS` (explicit comma-separated approved owner Auth UUIDs, no IDs preselected) are absent by default. Preview is denied. Every request must have a verified email, nonanonymous Auth user, explicit allowlist entry, and current `gallaspy_admin_users.role = 'owner'` from the server; generic admins are intentionally excluded pending approval. Operator cannot claim, renew, or release their own request. Requests are limited to claim/renew/release and read-only summary; no completion/deletion, arbitrary action, or supplied actor IDs. List returns at most 100 items with an explicit truncation indicator; it omits user IDs, emails, operator IDs, and lease tokens. A successful claim returns its newly generated lease token only to the authorized operator. Never log that token. Complete queue pagination, operator UI/approved staff access and alerting remain to be implemented. A future destructive worker must recheck authority and durable external-operation state atomically/idempotently; the coordination layer is not a deletion authorization.

`node --test lib/account-deletion/operator.test.mjs` passed 11 tests in a synthetic Node harness. No actual Supabase Auth/Next build, live endpoint, real operator account configuration or production deployment was tested. The existing public intake gate remains disabled. The documented operational and actual data-erasure prerequisites still apply.

## Approved closure/financial protection policy and case inventory — December 28, 2026

Business owner approved the standard policy described in [operations/APPROVED-ACCOUNT-DELETION-POLICY.md](operations/APPROVED-ACCOUNT-DELETION-POLICY.md): stop future automatic charges, separately handle paid benefits/refunds/disputes, retain only necessary protected records under verified obligations, remove associated user data, preserve other golfers' rights, and fulfill within seven calendar days. Legal/accounting-specific retention periods remain to be reviewed; no default indefinite retention or refund denial. Public privacy notice must reflect the actually implemented process.

`operations/case-inventory.sql` provides a lease-bound, service-role-only, read-only direct public UUID foreign-key count for the requested account. It rejects wrong/expired lease and self-handling; catalog-derived identifiers are quoted and UUID passed as a parameter. The staff API forwards only relation/column names, delete action, count and coverage; no record values or customer identifiers, and `readyToDelete` is always false. Unreadable data is represented as unknown, not zero. Direct FK counts are incomplete: indirect links, non-FK owner fields, JSON, Storage, external provider obligations and all other data still require review. A production scan may need a query timeout/index review on high-volume relations.

The SQL fixture test ran under one explicitly rolled-back transaction in the existing isolated membership-dev project; synthetic legacy FK rows were created only inside that transaction (no Auth identities). Assertions passed for target-specific RESTRICT counts, unreadable table coverage, wrong operator/token, expired lease, no changed fixture data, and no false completion. Fixture table, proposed request table and RPC were verified absent afterward. Operator handler now passes 14 synthetic Node tests, three new for inventory. No actual Next.js build or live API/identity was verified. No real billing, refund, account, data or production changes. This is a diagnostic aid for safe fulfillment, not actual account removal. Existing operator and public feature gates remain off.

Suggested customer-facing privacy language for adoption only once fulfillment is verified:
> You may request permanent deletion of your Gallaspy account in the app's account settings. We verify the request using your existing account email, allow up to seven calendar days for processing, and confirm when it is complete. We remove associated personal data and stop future automatic membership renewals, while retaining only records required for applicable legal, tax, accounting or transaction obligations. Existing paid benefits, open orders, registrations, refunds and disputes are handled separately under the applicable terms and law; deletion does not automatically issue a refund or remove another participant's independent credential. Contact info@thegallaspy.com for support.

Do not publish that notice or enable staff/customer gates until the workflow is operational and terms/retention decisions reviewed.



## Dedicated operator permission — December 28, 2026

This revision supersedes the owner-only access design described above. Account-deletion
coordination requires a verified, nonanonymous, active Auth account, the explicitly configured
server allowlist AND an active row in the separate database-owner-managed
`public.gallaspy_account_deletion_operator_grants` table from
`operations/manual-completion-review.sql`. No broad admin access, paid membership or payment
authority is implied. Initially no operators are granted. Both the HTTP handler and database
queue guard reject self-processing and protected targets; revoke the dedicated grant to block
new operations on the next access check. The service role cannot assign privileges. The private
closure check requires two distinct independently authorized and confirmed operators and verified
case evidence; never expose the private completion operation to the client.

Apply all reviewed SQL in order in an isolated environment first. The legacy operator-only test
covers the historical coordination foundation in isolation; the combined manual-completion smoke
exercises the added grant guard. The operator and customer gates remain disabled.

All 16 handler tests passed. The combined SQL passed in membership-dev under an explicit
rollback with the actual service role: scoped table RLS and grants, unapproved lease rejection,
service-role self-grant rejection, approved synthetic lease, revoked lease renewal, actual Auth
account-presence guard, private completion permissions, synthetic two-operator closure and
idempotency. The proposed requests/grants tables and private/fixture schemas were confirmed
absent afterward. No real operator or customer account was changed. The closure success path
uses fixture-backed verification helpers only inside the rollback. No integrated Next.js build,
real staff mobile sign-in/authorization test, or real data removal was performed.
