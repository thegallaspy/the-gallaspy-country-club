# V5 Phase One native app audit

The baseline is GitHub's `gallaspy/v5-modern-golf-heritage` at `a20a324`. The local `checkpoint/v5-phase-one` branch identifies that revision. The web site and the Capacitor app are separate clients. The native app starts at `native-app/index.html`, mounts several screens at runtime, and packages the same assets into the iOS host.

## Screen inventory and navigation map

| Destination | Canonical owner | Existing screens and routes |
| --- | --- | --- |
| Welcome and authentication | App entry | Sign in, account creation, verification, native auth callback, boot recovery |
| Clubhouse | Clubhouse | Daily discovery and conditions, announcements, community feed, composer, photos, community profiles and event discovery. Round and scorecard actions lead to their owning tools. |
| Golf coordination | Schedule | Schedule hub, Daily Golf, Golf Partners with Find, Host and Your Rounds, personal calendar, invitations, official club rounds and archives |
| Club Majors | Schedule | Majors directory, championship, cup and other official event details. Clubhouse event discovery links to the shared event portal. |
| Playing tools | Play | Play overview, round setup and resume, active scorecard and round recap, conditions, golf rules, GPS and layup planner, AI Caddie, Shot Tracer and Range Mode entry |
| Retail | Pro Shop | Collection landing, catalog filters, product detail, shopping bag, Members Locker, Falcon Society Collection and secure web checkout handoff |
| Personal golf | My Gallaspy | Profile directory, My Golf with seasonal analytics, history and synced scorecards, Golf Passport, My Bag, practice history and Flight Log |
| Account and club privileges | My Gallaspy | Club Points, membership and benefits, documents, eligible Standard plan cancellation, founder credential, Settings, appearance, location, avatar, account resources and sign-out |

Schedule and Play use the same screen controller for some existing panels. The Schedule tab owns the coordination panels and returns from them to its hub. Keeping those DOM nodes in the existing controller preserves current handlers, deep links and cross-tab shortcuts.

## Consolidation

- Removed Play's duplicate Find, Host, Club Rounds, Your Rounds, Calendar, competition and My Progress entries. Schedule owns coordination and competition. The legacy My Progress action opens My Golf.
- Removed the duplicate My Gallaspy jump-link strip. The profile directory stays on the overview, existing detail state hides it, and Settings has its own header and back action.
- Moved Appearance into Settings and retained Auto, Day and Night preferences. The profile editor now uses a form with an Enter/Done submission path.
- Kept synced rounds and explicit import in a disclosure below personal history inside My Golf.
- Removed the Pro Shop entrance button. Automatic door animation, reduced-motion bypass, collection landing, bag and checkout remain.
- Removed Standard dues, renewal fields and purchase pricing when they do not apply. Verified founders keep their credential and collection paths, with no Standard cancellation error prompt.
- Moved edited surfaces to the existing circadian tokens, retired generic serif tokens in event and retail headings, and applied the same dock clearance to all standard screens. The live-round inset stays separate.
- A collection image failure leaves verified product metadata visible. A hole with no verified coordinates reports missing coverage while leaving the yardages blank.

## Validation results

- Passed native release and link checks, Capacitor asset parity after `npx cap copy ios`, JavaScript syntax checks and `git diff --check`.
- Passed account storage and session checks, Standard billing policy and paid-period eligibility checks.
- Passed Chromium checks at 320, 390 and 768 pixels. Exercised the five tabs, Schedule returns, Play tools, draft resume, the shop entrance and bag, the secure checkout handoff, Settings placement and clearance above the dock, Day and Night themes, My Golf, and founder, Standard member and nonmember views.
- Confirmed a failed Falcon Society photo response preserves the product entry. Checkout and protected endpoint checks used fixtures.

## Device verification

Physical iPhone validation covers Capacitor Preferences and sign-in, actual permission prompts, GPS accuracy and course coverage, active-round resume after backgrounding, native keyboard and safe areas, haptics, and the signed-in checkout handoff. Live founder product and image delivery require a verified account session. Phase Two is gated on physical iPhone verification.

## Files changed

- `V5-PHASE-ONE.md`
- `native-app/index.html`
- `native-app/screens/circadian-theme.css`
- `native-app/screens/circadian-theme.js`
- `native-app/screens/gallaspy-command.js`
- `native-app/screens/gallaspy-proshop.css`
- `native-app/screens/gallaspy-proshop.js`
- `native-app/screens/gallaspy-v227-cloud.css`
- `native-app/screens/gallaspy-v227-cloud.js`
- `native-app/screens/gallaspy-v302.css`
- `native-app/screens/gallaspy-v315-annuals.css`
- `native-app/screens/gallaspy-v320-scorecard.js`
- `native-app/screens/gallaspy-v41-daylight.css`
- `native-app/screens/my-gallaspy.css`
- `native-app/screens/my-gallaspy.js`
- `native-app/screens/my-membership-cancel.js`
- `native-app/screens/my-membership.js`
- `native-app/screens/play-dashboard.js`
- `native-app/screens/profile-avatar.js`
- `native-app/screens/shop.js`
