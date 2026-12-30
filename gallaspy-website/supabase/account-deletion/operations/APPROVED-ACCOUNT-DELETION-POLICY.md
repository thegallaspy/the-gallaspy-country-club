# Account closure, deletion and financial-record protection policy

**The Gallaspy Development Group, LLC — operating The Gallaspy Golf Club**  
**Business policy approved December 28, 2026; automatic access cutoff and paid-entitlement clarification approved December 30, 2026.** Release implementation draft; not yet active and subject to legal/accounting review of retention periods, consumer obligations and the live data inventory.

## Member rights and processing

- An ordinary verified app account holder may initiate permanent account deletion inside the app. Verify control of the account by its existing email, without creating another account or requiring a phone call.
- Record a receipt and seven-calendar-day processing deadline in America/New_York. Give the account holder a confirmation when removal is actually fulfilled. Do not misrepresent a received request or disabled account as permanent deletion.
- Ordinary application privileges remain subject to existing authorization during the seven-calendar-day window, then end automatically at the recorded deadline even if fulfillment is delayed. This is a server-enforced cutoff, not confirmation that personal data or recurring billing has been removed. Coordinate actual ordinary closure at the cutoff, not prematurely just to clear a queue; a completed deletion denies access immediately as a fail-closed safety condition, and overriding obligations or independently requested immediate deletion must be handled appropriately. Existing public/guest services remain public; no new privilege is granted by requesting closure.
- The Gallaspy Development Group, LLC manages processing. An approved operator handles the request, monitors the deadline, and escalates obstacles promptly. No self-handling of a privileged owner request; preserve independent company control. Handle statutory requirements that override the ordinary policy.
- Delete account-linked profile/contact data, user-generated text, photos, videos and associated owned objects, authentication identity, sessions and unnecessary personal data when safe and required. No blanket delete by email or shared receipt; verify ownership using immutable identifiers and reconcile historical links.
- Account deletion is separate from cancellation of a membership, claim of a tournament credential, or refund. A user can cancel renewal without deleting the account.

## Financial and competition protection

- Once a verified deletion request is received, promptly reconcile recurring memberships and any outstanding enrollment/payment operations; stop future automatic renewal charges through the actual provider. Confirm the provider outcome independently; a local cancellation flag is not proof. Escalate inconsistent identities, pending operations and provider errors. Do not initiate new charges to close an account.
- Preserve existing verified paid-through dates, paid benefits, open order and tournament obligations for separate resolution through club support. Account removal must not silently forfeit a benefit or cancel another golfer's valid entry. Honor paid membership terms separately from app access: the seven-day account cutoff does not forfeit or shorten existing legitimate paid entitlements. Arrange support for remaining entitlements without requiring a deleted account to be recreated.
- Account deletion does **not automatically issue a refund or reverse a settled transaction**. Review refunds, chargebacks, any required consumer remedies and disputes separately under applicable law and the approved payment/refund terms; neither this policy nor account deletion overrides those obligations.
- Retain only records necessary for legal, tax, accounting, transaction and dispute obligations, with a documented lawful purpose and review/disposal schedule. Examples may include necessary invoices, receipts, billing authorizations, consent and transaction reconciliation evidence. Minimize identifying fields and restrict access; never retain a full active account/profile simply to preserve finances. Do not invent a universal retention duration or store OTPs, passwords, unrestricted payment details or full card data.
- Preserve necessary shared registrations, individually earned credentials and other golfers' independent scores. Remove or minimize the deleting person's associated personal data without deleting unrelated players' records.
- Cancel unnecessary scheduled notifications and avoid continuing promotional contact. Retain only the minimum contact details required to resolve the request, existing lawful obligations, and deliver the completion confirmation; remove them once no longer needed.

## Required staff evidence and order

1. Verify the immutable request and authorized independent operator. Assign before handling. Keep request ID, due date and bounded audit codes; do not put secrets or personal case details in logs or chat.
2. Review a case-specific data inventory including direct and indirect database relationships, JSON snapshots, uploads, payment provider, external service data, memberships, community, tournament and apparel. A zero direct-FK count is not proof of data removal.
3. Verify actual provider cancellation, recurring billing stop, pending operations, paid obligations and separate approved refund handling. Preserve the required financial records using a reviewed retention mechanism while disassociating authentication and unnecessary PII. No automatic cascading deletion across financial relationships.
4. Verify storage ownership and remove owned objects safely via the Storage API before removing reference rows; preserve other users' records. Verify personal content and relationships removed. Close privileges and revoke sessions, then verify stale tokens cannot restore access.
5. Remove the Auth identity after dependencies and legitimate retention are resolved. Verify actual removal, and check remaining table/provider/media state against documented allowed retention. If any step is uncertain, keep processing, escalate before the seven-day deadline and inform the requester as appropriate.
6. Send confirmation to the verified holder after verified removal, record delivery/exception using minimum information, and only then close the case. Never mark completed merely because a checkbox was selected.

## Release gates

- Enforce the recorded deadline across every protected API, direct data access policy, Storage and Realtime path; verify expired/stale sessions cannot restore access. See `AUTOMATIC-ACCESS-CUTOFF.md` for the review-only tested component and outstanding integration.
- Verify the live schema and authorized owner identities, retention mapping and independent handling; document lawful retention periods with qualified counsel/accountant.
- Test using isolated synthetic accounts: monthly/annual/pending billing, unrelated golfers, ambiguous historic ownership, user-generated media, stale access, failure and retry, confirmation delivery, and protected financial records.
- Confirm the public privacy notice matches actual processing, including how paid benefits and retained records are handled.
- Keep all public and operator API feature gates off until verified. No automatic refunds, permanent customer removals, billing changes or deployment are authorized by committing this policy.

References:
- Apple account deletion guidance: https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/
- IRS business recordkeeping: https://www.irs.gov/businesses/small-businesses-self-employed/recordkeeping
- FTC data minimization and records retention: https://www.ftc.gov/business-guidance/resources/protecting-personal-information-guide-business
