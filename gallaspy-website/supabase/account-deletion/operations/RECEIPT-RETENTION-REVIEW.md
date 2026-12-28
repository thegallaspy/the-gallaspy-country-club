# Restricted receipt retention — December 28, 2026

Review-only, not deployed. Read-only production catalog queries verified the following relationships; no customer record values were retrieved.

- Initiation payments, legal acceptances and billing consents have direct Auth RESTRICT FKs. They are tied to enrollment attempts by owner/plan composite relationships.
- Initiation refunds reference initiation payments with RESTRICT. Standard subscription payments reference subscriptions, and standard refunds reference subscription payments with RESTRICT.
- Membership signed records have direct Auth NO ACTION and reference the consent, legal acceptance and enrollment attempt. They contain signed names and a documents JSON object covering membership agreement, club rules, activity waiver, billing disclosure and electronic consent. Membership notifications also have direct Auth NO ACTION and payload JSON.
- Enrollment attempts, memberships and subscriptions have Auth CASCADE relationships. A direct Auth deletion is unsafe even if all RESTRICT rows are addressed. The development schema lacks several production relations and is not a parity clone.

## Receipt design

`receipt-retention-review.sql` creates an owner-only, non-exposed schema with typed membership payment and refund records, a pseudonymous deletion case ID, documented lawful purpose, responsible reviewer and explicit future retention review date. No Auth FK, general JSON payload, contact or full card data, customer ID, or default retention period. The schema is not available to anon, authenticated or service_role. The source receipt and provider references are confidential pseudonymous accounting data, not anonymous data.

Map initiation payments using immutable payment UUID and verified Square payment reference, monthly plan, verified cents/USD, actual provider outcome and timestamps. Map subscription payments through the verified subscription owner UUID (never email), plan, Square payment/invoice reference, actual cents/USD, period, provider outcome and timestamps. Map refund rows using their verified parent payment and provider reference. Do not reinterpret a local initiation status of requires_review as proof of a refund. Verify against Square and resolve any pending enrollment, future renewal, chargeback, conflicting ownership, duplicate provider references or missing receipts before staging. Retain no unnecessary instruments/IDs and never introduce a new charge or automatic refund as part of deletion.

The archive balance view is arithmetic only: mismatched refund totals block receipt reconciliation. A matched total does not prove provider reconciliation, ownership or completeness. Duplicate source/provider receipts and cross-case refund links fail; restrictive parent relationships protect receipts against accidental cascade. No production capture path, source mutation, account removal, cancellation, completion or purge is implemented here.

## Verification

On December 28 the exact schema and synthetic rollback smoke were run as a single transaction on isolated membership development. All checks passed: roles denied, explicit review date required, missing refunds flagged, cross-case references and duplicate receipt rejected, matching synthetic totals recognized, parent removal blocked. A separate read-only catalog query confirmed the schema was absent after rollback. No production DDL, real record, payment or Auth change was performed. The synthetic 30-day review date is test input only, not a business retention period.

## Remaining requirements

Before production account deletion: obtain approved lawful purpose and record-specific review/disposition dates; implement and verify least-privilege staff capture from actual verified ownership and Square records; separately protect consent, signed agreements and any required document originals without retaining an active profile; resolve paid entitlements, apparel, championship and unrelated golfers; clean storage, personal data and stale sessions; hard-delete Auth only after dependencies and live account access are resolved; confirm actual removal and notify the verified requester. No public feature flag or automatic deletion may be enabled based on this receipt scaffold alone.
