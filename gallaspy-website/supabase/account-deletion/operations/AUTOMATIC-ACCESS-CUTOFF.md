# Automatic seven-calendar-day account access cutoff

Approved December 30, 2026 by the business owner:
- On a verified account closure request, ordinary application privileges continue for seven Eastern calendar days, subject to all existing permissions, then end automatically.
- Stop future recurring membership renewals; honor existing paid membership terms and obligations separately, through club support if the app account is closed. Do not extend app access merely because a paid entitlement remains. No automatic refund, forfeiture, or change to another golfer's entitlement.
- A renewal-only membership cancellation remains separate from permanent account deletion.
- Prepare fulfillment during the grace period. Do not deliberately terminate ordinary account access early through deletion merely to clear a queue; coordinate the actual closure at the cutoff, subject to separately requested immediate deletion or overriding obligations. The completed-case denial is a fail-closed safety condition, not permission to cut the grace period short.
- The Gallaspy Development Group, LLC still handles actual deletion, applicable retention, notification, and paid-obligation reconciliation within the approved process. Ending app access is not proof of deletion or renewal cancellation.

## Source review

The existing verified deletion receipt has an immutable deadline calculated by the database as seven calendar days in America/New_York. The cutoff compares that stored instant to the database statement clock, not the device clock, and rejects access at the exact deadline even if manual fulfillment is late. Existing authorization must continue to apply before the deadline; there is no extra membership or founder grant.

`automatic-access-cutoff.sql` adds two reusable enforcement primitives, not live policy:
- A service-role-only security-invoker RPC, `gallaspy_account_active_v1(p_verified_user)`, for API routes that use a verified actor and privileged connection. Every protected route must call it after authenticating the actor; errors, null, and non-true results must deny access. Never pass a target, purchaser, email-match, body field, or unverified JWT as the actor. Existing identity, role, resource, and session checks remain mandatory. Do not use this guard to block verified support/closure processing or payment-provider webhooks needed to fulfill obligations.
- An authenticated, parameterless private-schema RLS predicate `gallaspy_account_access.current_account_active_v1()` that checks current Auth user/session existence and the same cutoff. An additional **restrictive** RLS policy must be applied on each reviewed protected table/object, alongside existing ownership and authorization policies; an ordinary permissive policy could be bypassed by another permissive rule. The private schema must not be exposed through the Data API. Never grant anonymous execution. Review and test Realtime subscriptions and other cached data separately.

## Rollback-only database verification (December 30)

In the existing isolated `gallaspy-membership-dev` project, ran the reviewed foundation, cutoff and rollback smoke in a single transaction using synthetic UUIDs, then rolled it all back. Verified:
- missing identity denied, ordinary account and in-window account allowed;
- exact boundary, overdue processing and already-completed case denied;
- public/anonymous access and unauthorized direct service RPC execution denied by grants;
- actual nonexistent Auth session denied;
- synthetic session fixture only (no real Auth rows modified): an unchanged JWT loses SELECT/INSERT/UPDATE/DELETE at deadline even with a broad permissive policy; another account remains unaffected;
- subsequent read-only checks confirmed the request table, fixture, private schema and RPC did not persist.

The live non-synthetic positive session path, real API/Storage/RLS integrations, end-to-end billing cancellations, manual data removal, and device cache/session handling have not been tested. This is a tested component, not a working end-to-end launch feature.

## Required before release activation

1. Inventory actual routes and RLS for the player, membership/locker/founder roles, community, scorecards, tournaments, apparel, Storage and Realtime, including privileged API/service-role bypass. Identify any protected routes serving a user without a fresh authorization check; include any equivalent user session paths outside the native application. Apply restrictive policies one by one, including role/ownership conditions already in place. Keep service-to-service payment fulfillment and support access scoped separately.
2. At the cutoff, reject protected requests regardless of already-open UI/session, remove access to personal data/caches and require a signed-out screen; no privilege from user-editable metadata. Existing public information and explicitly guest features remain public. Do not promise revocation of previously downloaded or legitimately public material.
3. Validate normal sign-in, signed-out, existing sessions at expiry, error/failure handling, future renewals stopped by actual provider, paid-through obligations intact, unrelated golfers unaffected, cross-channel and direct API/RLS/Storage access. Test active expired session, early actual fulfillment, and DST/calendar boundaries. Avoid creating a new account accidentally during an outstanding request.
4. Follow the approved deletion and financial-retention procedure. Do not purge the request's UUID/tombstone prematurely while the identity or sessions can still be valid. Confirm an approved identity removal/retention mechanism, and preserve only permitted limited records. Earlier completed cases remain denied. Owner/founder governance must safely handle authorized account closure without accidental role inheritance or loss of organization control.
5. Update customer notice and operator runbook, verify a real isolated synthetic end-to-end request, review advisors and all data access grants, then approve production migration/activation separately. Feature flags remain off. No production configuration, customer, billing, or account records were changed by this work.
