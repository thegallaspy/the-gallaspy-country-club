# Gallaspy account deletion — source inventory and fulfillment readiness

**Status: PREPARATION ONLY.** No production database queried, no customer records accessed, no live payment or account modifications. This inventory is derived from checked-in source, not a current database export. Do not consider a table's listing permission to delete it.

Website baseline: main commit `6e7053536599c2a99800413cd3afe5e4bf06ce2f`. Membership archive describes an earlier metadata snapshot; later schema changes must be reconciled. V4.4C/V4.5 championship fields are from the separate isolated development foundation, not evidence they exist in production. Native source is the private iOS release-preparation branch.

## Critical findings from the existing source

1. **Deleting Auth first is unsafe.** The membership archive records direct RESTRICT foreign keys from billing consents, initiation payments and legal acceptances to `auth.users`. Subscription and enrollment rows have CASCADE references to Auth but downstream payments, refunds, acceptance and consent restrictions can prevent the cascade, or remove records that should be protected. Design a retention-aware data model and verify every dependency before deleting Auth. Do not drop constraints or blindly cascade.
2. **Auth user deletion does not automatically remove media.** Supabase Storage has separate object lifecycle and ownership. Existing player avatar and community tables cascade to Auth/posts; deleting those rows first can lose paths needed for Storage cleanup. Reserve the owned-media worklist before removal, validate ownership and use Storage API, not DELETE on storage.objects. Reconcile orphaned and incomplete uploads.
3. **Billing must actually stop.** The existing `lib/square/cancel-standard-membership.ts` function verifies the Square customer, subscription, location, approved plan, status and cancellation date before changing the local cancellation flag. It is an existing end-of-period cancellation helper, not an account deletion or refund workflow. Do not treat a local flag as proof or cancel a payment/subscription merely because its email resembles the account. Resolve pending payments, chargebacks, refunds and any scheduled renewals; process all approved providers before declaring complete.
4. **Player ownership is inconsistent across source paths.** The mobile player endpoint uses verified email to look up/upsert player data; the scorecard server resolves `auth_user_id`. Determine authoritative identity mappings and reconcile duplicate/historical emails. Never delete golf records by email alone or change another golfer's jointly recorded scores.
5. **Championship purchases are not player identities.** The isolated V4.4C design stores a distinct purchaser UUID/email, player roster snapshot, shared payment receipt and independently claimed player credential. Removing one purchaser/player must not erase unrelated roster members, their credentials, their individual scores, or the shared receipt needed for reconciliation. Production registration schema and current migration activation remain unverified.
6. **Refresh-token revocation is insufficient for immediate JWT invalidation.** Verify sensitive API paths and RLS do not keep accepting an old access token beyond the approved revocation window. Remove personal cached data on native sign-out/account change and verify with two separate synthetic accounts. Existing native account UI uses secure session storage, not proof that all score/media caches are cleared.
7. **Privilege is separate.** Owner/founder access uses the server-verified `gallaspy_admin_users` relationship, not membership. Deletion of an administrator must remove privileges safely, maintain organization control and never accidentally revoke a different founder's access.

## Domains and proposed disposition (not approved legal policy)

| Domain | Verified source references / records to review | Work and evidence required |
|---|---|---|
| Auth & player identity | auth.users; auth-managed sessions and identities; gallaspy_players; gallaspy_golfer_details; gallaspy_community_profiles | Resolve UUID ownership and historic identifiers; remove profile/identifying data and revoke access/session; Auth identity last after dependency cleanup. |
| Community | gallaspy_community_posts, photos, videos, likes, comments, reports, blocks, follows; gallaspy_player_avatars; gallaspy_video_upload_reservations | Remove user-created content and relationships; document any legally required retention; preserve unrelated users' content where possible. Verify private objects and signed URLs are no longer accessible. |
| Storage | Buckets gallaspy-avatars, gallaspy-community, gallaspy-community-videos | Validate UUID prefixes and database ownership, enumerate all pages and abandoned uploads; remove only verified owned objects using Storage API, verify deletion, avoid deleting bucket/shared objects. |
| Golf & competition | gallaspy_scorecard_rounds, gallaspy_scorecard_players, gallaspy_hole_scores, gallaspy_foursomes, gallaspy_foursome_requests, gallaspy_round_registrations, gallaspy_participation, gallaspy_points_ledger | Resolve owner vs participant and multi-player scoring; remove personal data; retain only necessary records under approved rules; never delete other players' rounds or earned credentials. |
| Membership & finance | gallaspy_memberships, gallaspy_standard_subscriptions, gallaspy_subscription_payments, gallaspy_standard_membership_refunds, gallaspy_standard_enrollment_attempts, gallaspy_membership_billing_consents, gallaspy_membership_initiation_payments, gallaspy_membership_initiation_refunds, gallaspy_membership_legal_acceptances, gallaspy_square_subscription_events, gallaspy_membership_notifications | Reconcile existing Square state, payment consent and legal records; protect necessary accounting records using approved restricted retention; prevent future unwanted billing and pending reminder notices; resolve actual cancellations/paid entitlements and refund obligations. |
| Apparel | native_apparel_checkout_sessions, apparel_payment_attempts, apparel_orders_v2, apparel_order_items | Resolve order ownership, fulfillment, open refunds, retained financial records and PII inside checkout/order JSON payloads. Account deletion must not silently cancel unrelated or outstanding paid orders. |
| Championship | invitational_registrations plus development-only championship_registration_operations and championship_players | Separate purchaser data from individual player claims and roster snapshots; reconcile live schema, protect other participants and necessary financial records. |
| Admin & founder | gallaspy_admin_users | Verify authorized administrator removal, role dependencies, audit obligations and organization control. |
| Account-deletion intake | gallaspy_account_deletion_requests and gallaspy_account_deletion_challenges (review-only proposed foundation) | Controlled operator access, status, completion notice, limited audit retention, cleanup of expired challenges; no OTP or session secrets stored. |
| Shared reference data | courses, tees, holes, course maps, championship event definitions | Do not delete shared data because a player used it. Review any unknown owner-linked fields. |
| External systems and backups | Square, Supabase Auth/Storage, hosting/server logs, transactional email, support inbox, offline/mobile storage, backups | Inventory actual providers and log retention; remove or minimize account-specific data where permitted, restrict legally required records, plan backup expiry and recovery re-deletion. No provider data or retention duration assumed. |

## Read-only catalog inventory

Run only on an isolated local Supabase installation after verifying the target. The SQL reads PostgreSQL catalog metadata, uses a read-only transaction and outputs relation/column names and FK delete actions; it reads no account rows. It intentionally reports every non-system schema, including managed/provider tables. It cannot identify JSON payload PII, object ownership, runtime grants, remote providers, row-level policy correctness, or external retention by itself.

```sh
# From gallaspy-website. Use the actual local-only Supabase DB URI when approved.
# Never put credentials in a checked-in report or paste them into chat.
umask 077
psql -X -qAt -v ON_ERROR_STOP=1 "$LOCAL_SUPABASE_DB_URL" \
  -f supabase/account-deletion/operations/catalog-inventory.sql > /tmp/gallaspy-local-schema.json
node supabase/account-deletion/operations/catalog-review.mjs /tmp/gallaspy-local-schema.json
node --test supabase/account-deletion/operations/catalog-review.test.mjs lib/account-deletion/handler.test.mjs
```

The offline review detects direct and transitive FK restrictions, potential financial cascades, retained refs, unclassified relations and public tables lacking RLS. All results are explicitly review-only. Unknown tables or absent expected tables require investigation, not deletion. The financial archive already provides source evidence of restrictions; the SQL has not been executed here because the isolated database/CLI is unavailable in this environment. Nine catalog tests used synthetic metadata; they do not validate PostgreSQL execution or the production schema.

## Approved operating policy — December 24, 2026

The business owner confirmed a seven-calendar-day processing window, managed by The Gallaspy Development Group, LLC. The deadline is calculated starting from the recorded, email-verified request, using Eastern calendar time. This approval does not authorize live rollout, billing modifications, refund rules, actual record destruction, or a particular staff identity.

## Staff fulfillment checklist (draft; not a worker or live API)

- Assign an authorized operator within The Gallaspy Development Group, LLC and monitor the request's seven-calendar-day deadline. Do not let a request sit unmonitored.
- Fetch the durable verified request and lock/claim it for a single authorized operator; ensure the account matches the verified immutable UUID and that there is no conflicting job.
- Inventory all account-associated data, shared records, providers, paid entitlements, admin roles, storage ownership and scheduled communications.
- Establish whether records must be retained and in what location, for what specific purpose/duration, with access controls; no default indefinite retention. Obtain qualified legal/accounting review.
- Confirm no unwanted future membership renewal with the provider using the existing cancellation facility only if suitable. Resolve paid benefits/refunds and incomplete orders/events under the approved policy. A deletion request is not itself proof of refund or cancellation.
- Process only owned content/media and appropriate account-associated fields; preserve other players' records. Verify each provider and database outcome, including interruption/retry safety.
- Revoke access and outstanding sessions; ensure stale JWTs cannot restore privileges; remove verified Auth identity only after all dependent actions are safe. Verify native signed-out mode and account-specific data isolation.
- Deliver a completion confirmation via verified contact under the approved retention policy. Handle delivery retries; record only necessary evidence and distinguish notification failure from actual deletion state.
- Mark completed only after verified fulfillment; otherwise keep the request processing with an escalation path. No operator status API or destructive worker is included in this branch yet.

## Before production enablement

Assign the authorized staff operator and verify deadline monitoring for the approved seven-calendar-day window; approve cancellation/refund disclosure and data retention decisions; actual schema and provider inventory; reviewed migration; synthetic DB/Auth/Storage/Square workflow tests; completion notification and monitoring; native release and real public endpoint validation; privacy policy update; separate production approval. Keep both live feature gates false.

## Source pointers

- `supabase/schema-archives/gallaspy-membership-v2-schema.json` — metadata only; direct RESTRICT and dependent CASCADE edges.
- `supabase/migrations/20261017180000_gallaspy_community.sql`, `20261019_gallaspy_player_avatars.sql`, `20261119180000_gallaspy_community_video.sql`, `20261119190000_gallaspy_direct_video_upload.sql` and community/avatars/posts API routes.
- `app/api/mobile/player/route.ts`; `lib/scorecards/server.ts`; `app/api/v1/scorecards/history/route.ts`.
- `lib/square/cancel-standard-membership.ts`; `app/api/mobile/membership/cancel/route.ts`; membership notification and renewal reminder helpers.
- `apparel-commerce.sql`; native checkout and apparel payment-recovery migrations.
- `app/api/invitational/register/route.ts`; `app/api/invitational/payment/route.ts`; isolated V4.4C development foundation.
- Apple: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/
- Supabase Auth/Storage: https://supabase.com/docs/guides/auth/managing-user-data

The check is deliberately read-only. It makes no changes to the public app, membership, events, billing, or App Store submission.
