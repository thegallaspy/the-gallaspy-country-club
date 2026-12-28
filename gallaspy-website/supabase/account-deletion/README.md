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
