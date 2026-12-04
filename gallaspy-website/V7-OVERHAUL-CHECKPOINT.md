# V7 overhaul checkpoint

## Baseline and evidence

Development branch is `gallaspy/v7-living-golf`. The verified rollback ref `checkpoint/v7-overhaul-baseline` points at `af2210b`. It was clean before these edits. The old iPhone handoff tag is `f8a9521`, which predates the V7 weather integration. The latest known Mac log stopped at CocoaPods setup. The installed binary, private account state and December 4 recordings were unavailable for inspection. The December 4 screenshots in the conversation and the workspace previews informed the comparison.

Capacitor uses `native-app` and copies it into `ios/App/App/public`. The native index loads the v4.1 component stylesheet, then circadian theme tokens, then Live Sky styles. Browser diagnostics confirmed that daylight and night scenery can be selected independently from interface appearance. The same diagnostics found a missing optional Shot Tracer research script and an independent cloudy fallback layer in the Play header. The manual Shot Tracer editor remains loaded.

Git history shows the Player HQ images and their mount calls were intentionally removed in `f9ea9a6`. The Range tile also had a gradient-only rule. The runtime Play icon initializer replaced the markup with a triangle and its legacy CSS forced a filled icon. Schedule's official-round button was moved by the route controller, which left it outside the old styling selector. Settings read the account's local display-name entry while the verified player record was hydrated into a separate field.

## Implemented checkpoint

| Area | Files | Change |
| --- | --- | --- |
| Environment | `live-sky.js`, `live-sky.css`, `circadian-theme.css` | Local or unavailable weather shares the shell. Removed the cloudy-night rectangle and suppressed artificial cloud overlays over local artwork. Added today's local solar times and enabled shell updates once an authorized device location arrives. |
| Header and navigation | `index.html`, `gallaspy-v41-daylight.js`, `gallaspy-v41-daylight.css`, `circadian-theme.css` | Restored a golf flag icon at its markup source, compacted the dock and replaced the top selection bar. The existing tab and back listeners remain. |
| Schedule and events | `gallaspy-v41-daylight.js`, `gallaspy-v41-daylight.css`, `circadian-theme.css` | Styled the actual official-round entry and shared interior back control. Added editorial art to the three Majors cards while preserving event destinations. Clubhouse places community before the feature and offers one Championship details entry. |
| Play and Player HQ | `gallaspy-v41-daylight.js`, `gallaspy-v41-daylight.css`, `native-app/assets/3d/` | Recovered the original four approved illustrations as smaller WebPs. Restored Range and Player HQ artwork and reused the existing points coin. Golf tools, scorecard, driver and range handlers stay in place. |
| Settings | `my-gallaspy.js`, `my-player.js`, `profile-avatar.js`, `profile-avatar.css` | Filled Settings from local or owner-matched verified data, protected in-progress edits, added a photo action and saved-photo preview, and guarded asynchronous preparation against account switches. Existing upload, removal and storage adapters remain. |
| Bundle validation | `check-native-design-integrity.mjs`, `index.html` | Removed a reference to a script absent from the repo and verified every local script and stylesheet entry. Expanded iOS hashing to the affected weather, theme, profile and artwork files. |

## Verification and remaining work

Syntax, release, iOS copy and asset-integrity checks are local. Account tests exercise session and storage isolation. Browser diagnostics use a weather fixture and block production traffic. They enter the native shell through a local test hook because Chromium lacks the Capacitor Preferences bridge. No production configuration, access rules, signing or deployments were changed.

Use [the existing route audit](V6-1-A-ROUTES.md) as the migration map. This checkpoint consolidates Clubhouse's Championship entry and keeps the current official-round and major detail controllers. Full route deduplication, a unified active-round workspace, driver impact refinement, event detail unification, Pro Shop door and collection redesign, weather crossfades, higher-resolution scenery, and physical iPhone functional and performance checks remain open. The production GPS endpoint previously answered successfully with an empty verified catalog. Device-only authentication, checkout, membership, and photo handling require the iPhone review.
