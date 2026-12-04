# V6.1 A — Route consolidation

Baseline and rollback are `5d06ae0` and `checkpoint/v6-1-baseline`. The earlier [native route inventory](V5-STRUCTURAL-REFINEMENT.md#native-route-inventory) remains the complete feature map. This checkpoint reconciles the duplicated entry points observed on the V6 iPhone build.

| Destination | Before | Canonical route after this checkpoint |
| --- | --- | --- |
| Host, Find and My Schedule | Schedule buttons opened the correct panel but displayed a second three-button directory | Schedule opens the existing panel with a specific title and Back to Schedule. Legacy click hooks still select the same workflow. |
| Official Gallaspy Rounds | Schedule rendered a second API-backed ticket list in addition to the official rounds destination | Schedule links to the existing Gallaspy Rounds list. That list sorts upcoming dates chronologically and archives newest first. |
| Club Majors | Schedule cards, legacy annuals directory and overview buttons competed for the same actions | Annuals links open Schedule's Club Majors. The existing three event portals retain their sections. Cup and Gala overview shortcuts that repeated the tabs were removed. |
| Official season calendar | Linked through the legacy annuals directory | Club Majors links straight to the existing season calendar. Back returns to Club Majors. Personal calendar is still My Schedule. |
| Play, Shop and My Gallaspy | Existing tool and account destinations | Existing controllers and access rules preserved. Shop entrance now gets its click event directly. |
| Brand storytelling | The lockup appeared on launch and several utility screens | Retained on launch, sign-in and Clubhouse. Removed repeated badges from Membership, Shop, event headers and personal golf setup. |

Remaining overlap to address with the event redesign includes registration actions within the official season calendar and the single Clubhouse featured round. The external-browser black screen has no native reproduction yet. This checkpoint did not alter checkout, membership policy, official event data or production.

## Checks

Chromium exercised direct Host, Find and My Schedule entry, the Club Majors alias and club-calendar return, live fixture controllers, five tabs, light and dark Settings, saved scorecards, membership roles and the mocked checkout handoff. Physical iPhone verification remains pending.
