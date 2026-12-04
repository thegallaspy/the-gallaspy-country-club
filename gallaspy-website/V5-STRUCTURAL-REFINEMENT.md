# V5.0 structural refinement

Rollback checkpoint `checkpoint/v5-structural-refinement` points to `0b6129c`. Work continues on `gallaspy/v5-modern-golf-heritage`, fast-forwarded from `a20a324` so it includes the iPhone test changes.

## Native route inventory

| Area | Destination | Controller or entry |
| --- | --- | --- |
| Entry | Welcome, email sign-in, account creation, verification code, deep-link callback and boot recovery | Welcome, native auth, account session and deep-link controllers |
| Clubhouse | Daily briefing, playing conditions shortcut, featured official round and event, verified rewards shortcut | Clubhouse and Live Sky controllers. Contextual actions open their existing destinations. |
| Clubhouse | Community timeline, official announcements, composer, Photos, Videos, Rounds, golfer lookup, public profiles, following and notifications | `nativeCommunityScreen`, `communityTimelineView`, existing Find golfers sheet and feed controllers |
| Schedule | Rounds and Club Majors overview, game plan and Caddie's Pocket | `ggScheduleHub`, schedule ticket and game plan controllers |
| Schedule | Host a round; Find a round; My Schedule with upcoming confirmed golf, hosted rounds, invitations and requests; native round links | `playFoursomes`, `foursomeHost`, `foursomeFind`, `foursomeMine`. The legacy `playGolfCalendar` action opens My Schedule and uses the same calendar data. |
| Schedule | Club round schedule, registration, waitlist and archived rounds | `playClubRounds` and the existing registration route bridge |
| Schedule | Championship and Festival, Cup, Night at the Nest, sponsors, vendors, visitors, official registration, passes, calendar export and competition details | `nativeEventScreen`, Club Majors and existing event/registration routes |
| Play | Live Sky, regional conditions, tee-off gesture, Start or Resume Round and setup | `nativePlayScreen`, `playWeather`, `playScorecardLaunch`, First Tee briefing |
| Play | Active scorecard, course and tee info, local draft recovery, hole stats, side games, GPS and layup planner, capture and recap | `playScorecard` and existing active-round and personal storage controllers |
| Play | GPS course search and verified distances, AI Caddie, Shot Tracer studio and editor, Range Mode, Golf Rules | Existing GPS panel, `nativeAiCaddieScreen`, `playShotTracer`, Range Mode and `playGolfRules` |
| Pro Shop | Collection landing, catalog and filters, product detail, sizing, bag, checkout and secure payment handoff | `nativeShopScreen`, catalog, bag and checkout controllers |
| Pro Shop | Members Locker and Falcon Society Collection | Existing server-verified collection gates and locker dialog |
| My Gallaspy | Player ID and profile directory | `nativeMyGallaspyScreen` overview |
| My Gallaspy | My Golf with performance, local history, season filter, score trends, synced rounds/import and round-management shortcuts | `showView("golf")`, account-scoped personal storage and cloud scorecard controller |
| My Gallaspy | My Bag and Practice | Existing separate equipment and practice destinations. My Bag excludes history and cloud synchronization. |
| My Gallaspy | Golf Passport, course notebook and achievement collection | `showView("passport")` |
| My Gallaspy | Annual Flight Log, year selection, recap and share | Flight Log dialog |
| My Gallaspy | Club Points, activity and rewards | `showView("points")` |
| My Gallaspy | Membership, player/founder credential, benefits, documents, private collection links and eligible billing | `showView("membership")` |
| My Gallaspy | Settings, appearance, location, profile name and avatar, privacy, support and sign-out | `mySettingsPanel` |

## Batch behavior

- Reuses the swing renderer, original assets and round setup. Clubhouse has no swing, and Play's ordinary tap action remains available.
- Consolidates community access around the existing timeline and removes the separate Discover golfers shortcut. The existing Find golfers sheet remains available.
- My Schedule owns personal round management and the existing calendar. Keeps Host and Find separate and preserves the legacy Calendar route as an alias.
- Event sections use the established tabs, with Club Majors linking to the three event portals. Removed the overview grid that repeated the tabs and preserved the calendar action.
- My Golf owns analytics, round actions and sync. Bag and Practice only display their own sections. Flight Log opens an annual recap even before the golfer records a round. The credential link opens Membership.

## Validation

- Passed JavaScript syntax checks, `check:native`, `check:native:release`, `cap copy ios`, `check:ios-assets`, account-storage and account-session checks.
- Passed Chromium fixture checks across 320, 390 and 768 pixels, including day and night settings, Play-only swing placement, tap-based scorecard entry, My Schedule aliases, event sponsor navigation, synced scorecard isolation from My Bag, the empty annual Flight Log, saved-round resume, role-specific membership presentation and the secure checkout handoff.

## Validation boundary

Release entitlement and Apple association checks run before any on-device Personal Team preparation. The Personal Team workaround belongs only in the local test checkout. Universal Links require a supporting provisioning profile. Physical iPhone performance, live protected routes, GPS permissions and live collection delivery require the device and account. No production data or deployment is part of this batch.

## Changed files

- `V5-STRUCTURAL-REFINEMENT.md`
- `native-app/index.html`
- `native-app/screens/circadian-theme.css`
- `native-app/screens/foursomes.js`
- `native-app/screens/gallaspy-events.js`
- `native-app/screens/gallaspy-pulse.js`
- `native-app/screens/gallaspy-v2-clubhouse.js`
- `native-app/screens/gallaspy-v2-flight.js`
- `native-app/screens/gallaspy-v2-foundation.js`
- `native-app/screens/gallaspy-v2-player-hq.js`
- `native-app/screens/gallaspy-v2-schedule.js`
- `native-app/screens/gallaspy-v2-signature.css`
- `native-app/screens/gallaspy-v2-signature.js`
- `native-app/screens/gallaspy-v226.js`
- `native-app/screens/gallaspy-v229.js`
- `native-app/screens/gallaspy-v41-daylight.css`
- `native-app/screens/gallaspy-v41-daylight.js`
- `native-app/screens/my-dashboard-nav.js`
- `native-app/screens/play-dashboard.js`
