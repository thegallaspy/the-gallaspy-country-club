# V6.0 A — Urban Heritage Foundation

V5 is preserved on `gallaspy/v5-modern-golf-heritage`. The local rollback ref `checkpoint/v6-v5-baseline` resolves to `f9ea9a68b3a8d354994b3bc2b28df6676e3e57fb`. V6 development starts at that same commit on `gallaspy/v6-urban-heritage`. This batch leaves the Xcode project, provisioning, entitlements, server data and payments untouched.

## Route and dependency inventory

[V5 canonical native route inventory](V5-STRUCTURAL-REFINEMENT.md#native-route-inventory) remains the route contract. The native entry is `native-app/index.html`. The App Router website continues to own server endpoints and web handoffs.

| Tab | Canonical destinations | Data and controller boundaries |
| --- | --- | --- |
| Clubhouse | Editorial home, community timeline, golfer discovery, profiles, posts and notifications | Existing Community controllers and authenticated mobile endpoints |
| Schedule | Host, Find, My Schedule, rounds, Club Majors and event sections | Foursomes and calendar controllers, official event routes and registration bridge |
| Play | Live Sky, First Tee, active scorecard, GPS, AI Caddie, Shot Tracer, Range Mode and Rules | Existing round journey, account-scoped draft, course-map endpoint, tool controllers and weather data |
| Pro Shop | Collections, catalog, bag, checkout, Members Locker and Falcon Society | Existing inventory and pricing, Square checkout handoff and server access checks |
| My Gallaspy | Profile, My Golf, My Bag, Practice, Passport, Flight Log, Club Points, Membership and Settings | Existing account storage, scorecard sync, entitlement and points controllers |

## Shell audit and changes

The old fixed dock was styled by the base HTML, foundation, several release CSS modules, the V4 daylight stylesheet and the circadian stylesheet. The saved-round shortcut also floated, and several different bottom paddings compensated for it. V6 removes the superseded daylight dock rules and switches both controls to flex rows outside the scroll viewport. The safe-area inset belongs to the dock, or to the workspace when the dock is intentionally hidden for an active round. Existing tab buttons and their route handlers remain in place.

The existing circadian stylesheet now owns the shell palette, spacing, touch-size and feedback tokens. Global aerial artwork applies only to Clubhouse. The Live Sky environmental header owns Play's weather presentation. Play tools, AI Caddie, Settings and My Gallaspy details retain their existing back handlers and use their local titles without the global masthead above them. The newer and legacy Play/Schedule controllers still cooperate on shared panel navigation. The runtime still has earlier feature-level CSS and controller layers that should be retired within their owning feature batches.

| File | Change |
| --- | --- |
| `native-app/screens/circadian-theme.css` | Palette, spacing, normal-flow dock, interior matte surfaces and contextual masthead suppression |
| `native-app/screens/gallaspy-v41-daylight.css` | Removes superseded dock and fixed resume placement rules |
| `native-app/screens/gallaspy-v41-daylight.js` | Uses the bundled driver directly with its existing vector fallback and updates Profile back affordance |
| `native-app/screens/gallaspy-v2-polish.css`, `gallaspy-v2-polish.js` | Mount and style the existing resume action in the shell row |
| `native-app/screens/my-dashboard-nav.js`, `gallaspy-v226.js` | Canonical account detail titles and scroll reset while preserving view and back actions |

## Motion inventory

| Existing experience | Implementation | Disposition |
| --- | --- | --- |
| Tee-off, ball flight and impact haptics | `gallaspy-v41-daylight.js` | Preserve the gesture, cancellation and keyboard path. Resolve directly to the bundled PNG instead of requesting an absent alternate. |
| Automatic Pro Shop doors | `gallaspy-proshop.js` and its stylesheet | Preserve opening, cancellation and reduced-motion bypass. Photorealistic doors are future storefront work. |
| Live Sky and location-based appearance | `live-sky.js` and `circadian-theme.js` | Preserve separate observed conditions and appearance preferences, solar transitions, location and weather refresh. |
| Credential sheen and points treatment | `gallaspy-v2-signature.js` and `gallaspy-v41-daylight.js` | Preserve existing effects and verified values. |
| Passport milestones, Flight Log and scorecard recap | `golf-passport.js`, `gallaspy-v2-flight.js`, existing recap controller | Preserve existing eligibility, report and recap behavior. New achievement motion is outside this checkpoint. |

## Asset manifest

Paths are relative to `native-app/assets`. Dimensions describe the bundled files. Existing decorative Player HQ tile images remain removed.

| Asset | Size and format | Screen and replacement target | Transparency, themes and fallback |
| --- | --- | --- | --- |
| `falcon-G.png` | 1240 × 1269 PNG | Official shell mark; preserve | Alpha, both themes, adjacent club name |
| `backgrounds/gallaspy-sun.png`, `gallaspy-moon.png` | 852 × 1846 PNG each | Clubhouse canvas only in V6 A | Alpha, corresponding appearance, theme canvas |
| `3d/clubhouse-driver.png` | 512 × 384 PNG | Play swing, replaces absent alternate reference | Alpha, both, existing vector clubhead |
| `3d/clubhouse-tee-ball.png`, `clubhouse-turf-tee.png` | 370 × 384 and 1000 × 413 PNG | Play swing, preserve | Alpha, both, slider ball and base tee illustration |
| `3d/gps-green-topdown.png` | 440 × 424 PNG | Play GPS visual, preserve | Alpha, both, labeled GPS action and unavailable status |
| `3d/ai-caddie-hero.png` | 1024 × 1536 PNG | Caddie overview and tile, preserve | Alpha, both, existing action text and radar |
| `3d/shot-tracer-fairway.png` | 482 × 361 PNG | Shot Tracer tile, preserve | Alpha channel, both, labeled tool on dark surface |
| `3d/resume-round-tee.png`, `gold-coin-open.png` | 321 × 379 and 388 × 407 PNG | Resume and points, preserve | Alpha, both, textual action or balance |
| `gallaspy-events/championship-hero.webp`, `cup-hero.webp`, `gala-hero.webp` | 1440 × 480 WebP each | Official event discovery and portals, preserve | Opaque, both, event name and status remain readable |
| Existing navy doors | CSS geometry and official mark | Pro Shop entrance, preserve | Both, reduced-motion preview bypass |

No concept imagery or invented live data is introduced. Auth, Supabase endpoints, weather services, score data, catalog, points and verified membership use the same data path.

## Verification

- Passed changed JavaScript syntax, native integrity, native release and entitlement checks, Capacitor iOS asset copy and parity, and account session and storage tests.
- Chromium fixtures at 320, 390 and 768px covered navigation, club and member views, Play tee-off keyboard entry, My Golf and My Bag isolation, active-round recovery, theme-specific Settings and the mocked secure checkout handoff.
- Checked that Play and Settings have matte scrolling surfaces and that both the dock and saved-round resume row stay outside the scroll viewport. The exercised local asset requests returned without asset 404s.
- Physical iPhone safe areas, keyboard and outdoor contrast, VoiceOver, GPS, protected services and performance remain unverified. No signing workaround was applied to this checkout.

## Brand philosophy

Urban Heritage governs the visual direction. The established philosophy remains **Play. Compete. Gather.** White, green and red stay in that order, with lighter green and red on the midnight lockup for legibility.

| Pillar | Purpose | Existing destinations |
| --- | --- | --- |
| Play | Experience the game | Scorecard, Live GPS, AI Caddie, Shot Tracer, Range Mode, Rules, My Golf and Practice |
| Compete | Challenge your potential | Club rounds, Club Majors, personal records, Golf Passport milestones and annual Flight Log |
| Gather | Find your community | Clubhouse, golfer discovery, shared rounds, invitations, club events, collections and membership |

The welcome screen has a one-time sequential reveal of the three words and the official Falcon. Auth actions work throughout the reveal. Reduced-motion settings show the complete composition immediately. Returning to welcome does not replay the reveal. The same static lockup carries the philosophy into Clubhouse, event campaigns, the Pro Shop collection landing, Membership and onboarding. It introduces no routes or permissions.

Brand follow-up files are `native-app/index.html`, `native-app/screens/gallaspy-pillars.js`, `welcome.js`, `welcome.css`, `circadian-theme.css` and `gallaspy-v2-polish.js` / `gallaspy-v2-polish.css`.
