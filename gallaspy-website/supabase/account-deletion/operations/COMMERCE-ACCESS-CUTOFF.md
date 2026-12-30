# Account access cutoff — checkout capabilities (review only)

**Draft / inactive.** Preserve public shopping, existing orders, charge settlement, paid membership obligations, refunds, and provider webhook/recovery workflows. This is not a payment launch, new pricing policy, or account-erasure migration.

## New protection

- Checkout retrieval and the native/rewards payment preparation paths select new service-role-only functions only when the account access cutoff is enabled. A missing RPC, configuration inconsistency, or mismatch between commerce and Auth projects is rejected; the old RPC is not a fallback when enforcement is enabled.
- Native cart ownership is read from the existing hashed capability's row under a database row lock, not from client-provided identifiers. The guard uses database time after acquiring the lock. It delegates to the existing preparation functions in the same transaction, preserving cart validation, idempotency, totals, and payment/rewards state transitions. Existing website guest checkout is unchanged; website rewards uses the verified session actor. No Square call can occur on a denial. Rewards redemption remains subject to its existing sandbox-only restriction.
- Native checkout sessions have an irreversible account-bound marker. Existing non-null owners are backfilled. New owner-bound sessions cannot be reassigned; the marker survives the existing Auth foreign key's SET NULL on physical erasure. A formerly account-bound row cannot be redeemed as a guest. No user identifier is returned by the guarded redemption RPC.

## Verification

The hosted membership development project had no commerce tables or preparation functions. In a single rollback-only transaction, create the synthetic commerce fixture (actual inspected existing native, website, rewards and reservation preparation function definitions; synthetic tables and test ledger), then the deletion foundation, shared cutoff, new commerce review SQL and smoke. The actual owner helper rejects a nonexistent Auth user; the test substitutes a synthetic identity allowlist for testing the deadline and never writes Auth identities. This is a database preparation test, not an end-to-end card provider, real rewards balance, or concurrency stress test. Confirm rollback removed all temporary objects. Node route tests use mocked providers and verify no contact or fallback on account denial and missing guard.

## Required before production activation

1. Compare current commerce schema and the four preparation functions and their grants to the inspected baseline, including all other callers. Confirm the new functions exist only in the intended commerce/Auth project, grants remain service-role-only, and existing payment reconciliation paths remain intact. Review lock behavior with concurrent synthetic requests.
2. Review SQL with the database owner, deploy marker and wrappers only after approved backup, then wait until all pre-marker ready capabilities have expired (verify actual maximum token expiry, not just the 15-minute default). An already-orphaned row before marker installation cannot be classified retrospectively as account-bound. Keep checkout cutoff/intake disabled during that drain. Never invalidate processing/paid orders or cancel/refund charges as a rollout shortcut.
3. Run isolated end-to-end Square sandbox tests against a faithful commerce schema (including real rewards balance constraints): guest, active golfer, grace, expired/stale token, previously issued owner token, repeated/concurrent checkout, provider refusal, existing paid order reconciliation, and refund. Verify no payment submitted for denied owners.
4. Legacy Falcon Society shared-passcode access is still not bound to an individual account and requires separate remediation before account-cutoff coverage is asserted. Also verify direct Supabase data and Storage policies, cached native state, canceled renewal processing, independent staff fulfillment and final data deletion/retention.
5. Do not set GALLASPY_ACCOUNT_ACCESS_CUTOFF_COVERAGE_VERIFIED or fulfillment-ready flags until all required checks are complete, and do not merge this draft as a release approval.

SQL and test fixture are deliberately in the operations review directory, not an automatic migration. No live payment provider or production configuration is modified.
