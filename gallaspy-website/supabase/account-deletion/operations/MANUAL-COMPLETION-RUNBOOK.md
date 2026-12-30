# Seven-day manual account-deletion fulfillment — release preparation

**Owner:** The Gallaspy Development Group, LLC. **Status:** review-only; not live.
No real operator permissions, data removal, billing changes, or production configuration have been applied.

## Staff assignment and coverage

Proposed primary: Cameron Gallaspy-Davis. Proposed backup/reviewer: Deja McCoy.
Deja does not yet have an app account; she can create a normal account later without purchasing
a membership. No account is created or assigned a grant here. Confirm both distinct, existing verified
Auth identities and their actual permissions before assignment. Names, email alone, shared
credentials and user-editable metadata must never authorize staff access.

The revised staff endpoint requires a dedicated, active account-deletion grant AND an explicit
server-only allowlist entry, checked on each request. It does not require or assign broad owner
or membership privileges. The database-owner-managed RLS table is empty initially, readable but
not writable by the service role, and inaccessible to ordinary clients. The queue's database
trigger blocks a claim or renewal for an unapproved operator, self case, or other protected account
(current admin role or active scoped grant). The private completion safeguard independently requires
two confirmed, active scoped operators, distinct from each other and from the target. Privileged
accounts require a separate governance path; never elevate an account merely to bypass a case.
The prior owner-role counts do not identify a specific person or establish authority.
No production permissions are assigned by this work.

## Daily operation (before enabling intake)

1. Assign primary and backup, ensure restricted access to real operator tools and a private case-evidence
   location, and schedule a daily queue review including holidays/weekends. Escalate unclaimed and overdue
   cases immediately and those due within 24 hours to the backup. The owner's seven Eastern calendar-day
   window starts when the in-app request is confirmed, not when it is claimed.
2. Use the authenticated operator endpoint to find and claim the immutable case UUID. Never share lease
   tokens or customer data in chat. Renew during work or release for a documented handoff. Process
   the correct identity, not an email-only search.
3. Record case-specific ownership, shared records, billing/provider reconciliation (actual renewal stop),
   legitimate paid benefits, refund/dispute obligations, permitted receipt/consent retention and review dates.
   Obtain qualified retention/accounting review. Handle separately all fields not represented by direct UUID
   foreign keys: JSON, historical identities, shared golf records, apparel, registration, community and logs.
4. Verify account-linked personal data/media, permissions, sessions and external data are resolved. Use
   the actual supported Storage and Auth Admin operations only after reconciled dependencies and separate
   authorization, not a blanket SQL wipe. Verify stale tokens cannot restore access. This draft contains
   no data-erasure execution path and cannot verify all user content or provider actions.
5. Send a completion notice to the verified requester only after the actual removal and necessary retention
   have been verified. Retain the minimal provider delivery evidence in the private case file. If delivery
   fails or a case cannot be resolved, escalate; do not represent it as completed or quietly abandon it.
6. An independent authorized reviewer checks the actual case-file evidence, including confirmation evidence,
   prior billing outcome, retention record and cross-channel data removal. The database owner may then
   record the externally authenticated approvals using **opaque UUID evidence references**, not arbitrary
   strings or customer contact details. These must refer to real evidence in an access-controlled case
   system and have a specific approved retention review date. A reference or staff checkbox is not proof.
   The owner-only closure procedure is a final safeguard, not an authorization or deletion worker.
7. The closure transaction records a completed receipt only for the active correct lease with two distinct
   currently authorized operators and evidence references when Auth, Auth sessions, direct Storage ownership,
   admin roles, active operator grants and challenge records are absent. It preserves the original deadline, blocks false completion
   by the queue service role and keeps completed receipts immutable. No public completion route is added.
   Plan retention review/disposition including the request ledger itself; no indefinite retention is implied.

## Development verification — December 28, 2026

Ran foundation, operator-workflow and manual-completion-review SQL plus the rollback smoke together on
the existing isolated membership development project. The test:

- verified private grants/RLS and that the existing known development Auth identity is not treated as erased;
- verified the dedicated permission table has RLS and cannot be written by the service role or read
  by ordinary clients; unapproved claim and self-grant fail, an approved synthetic processor can claim,
  and revocation prevents lease renewal; direct completed insert/update and due-date changes fail;
- redirected only the two private read helpers to synthetic Auth/Storage/admin fixture tables inside the
  rolled-back transaction for the success path; tested surviving account/session/storage, wrong reviewer or
  lease, expired claim, missing evidence/review date, disabled reviewer, valid closure, idempotent replay
  and immutable completed receipt;
- verified temporary schema/tables did not persist. No real Auth users, owned objects, customer data,
  receipts, billing or production records were changed. The actual success path on a real fully erased
  account and independently verified operator identities remains untested.

To reproduce only on an approved isolated SQL connection: combine the review-only foundation,
operator-workflow and manual-completion-review SQL with their outer BEGIN/COMMIT removed. Wrap in one
BEGIN ... ROLLBACK and set local gallaspy.qa_confirmed_test_user to the UUID of an existing, confirmed,
approved development test user that is not an operator. Append the rollback smoke then ROLLBACK.
Never run the smoke independently or on production. Mock helper replacements are test-only.

## December 30 update: automatic cutoff and read-only queue

The approved seven-calendar-day app access cutoff is separate from permanent deletion and the financial workflow. Honor legitimate paid entitlements; stop future renewals through the payment provider. See `AUTOMATIC-ACCESS-CUTOFF.md`. The private dashboard source is at `/operations/account-deletion`, with no public navigation link. It renders only case IDs, deadlines, assignment and aggregate counts after the existing verified bearer, server allowlist and explicit grant checks; errors never imply an empty queue. No mutation controls are enabled. Six queue-view tests and sixteen existing operator-handler tests passed using synthetic responses; the full hosted website build and real staff sign-in remain unverified. The reviewed cutoff and dashboard are not active in production.

## Remaining release gates

Verify the new restricted read-only case UI, real operator access and deadline monitoring; integrate and verify automatic cutoff across every protected path; case-specific provider reconciliation,
retention, data/Storage/Auth removal and completion mail with synthetic end-to-end fulfillment evidence;
public privacy/support disclosures aligned with the implemented process; separate production migration and
feature activation approval; controlled final device/standalone archive and App Store review. Keep
customer and operator gates disabled until verified. This work does not authorize opening either service.
