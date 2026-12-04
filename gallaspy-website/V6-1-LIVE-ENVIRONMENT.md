# V6.1 — Live Environment and first Play correction

Rollback baseline is `checkpoint/v6-1-baseline` at `5d06ae0`. The route checkpoint is `ca85c8a`. See [its route inventory and consolidation record](V6-1-A-ROUTES.md). The environmental and Play changes remain uncommitted for review.

## One environment across the tabs

Live Sky reuses its existing Open-Meteo request and device location. The shared environment is derived only from an unexpired current-location response. Conditions include sunny, partly cloudy, overcast, rain, fog, golden hour, clear night and cloudy night. Golden hour is a visual state derived from a reported solar transition. The weather label still shows the actual reported condition. Course selections, developer previews and labeled fallback forecasts affect the Play forecast without overwriting the shared local environment. Unavailable or expired local data yields a neutral background.

One backdrop is anchored to the app shell. The five landing surfaces reveal it through a fade, with a matching tint in the masthead and dock. Live Sky's verified-local header uses the same backdrop and retains its cloud and rain overlays. Interior forms and scorecards stay opaque. Cloud coverage affects the atmospheric wash, and measured precipitation and wind inform rain opacity and movement. Manual appearance changes foreground contrast independently of the observed weather. Storm codes display shelter guidance with no lightning effect.

## Assets and changed files

| File | Change |
| --- | --- |
| `native-app/assets/backgrounds/gallaspy-sun.webp`, `gallaspy-moon.webp` | Optimized 852 × 1846 day and night editions of the existing landscape artwork. One app-level position. Theme canvas fallback when unverified or missing. |
| `native-app/assets/backgrounds/gallaspy-sun.png`, `gallaspy-moon.png` | Replaced in the packaged app by the WebP editions. |
| `native-app/screens/live-sky.js` | Shared local source, weather mapping, measurement-driven movement, stale-state labels and thunderstorm guidance. |
| `native-app/screens/live-sky.css` | Local header blends into the shell; existing reduced-motion handling is retained. |
| `native-app/screens/circadian-theme.css` | Shared app backdrop, tint, opaque detail surfaces and in-flow Play badge. |
| `native-app/screens/gallaspy-v41-daylight.js`, `gallaspy-v41-daylight.css` | One Start a Round composition with the existing direct tap and swing handlers; specific GPS availability message for a missing public route. |

## Verification and remaining work

The browser checks use weather fixtures, never production writes. Native link, release-entitlement and iOS asset checks run before any Personal Team preparation. The physical iPhone gate remains open for safe areas, VoiceOver, live permissions, sharing, checkout, location, driver timing and verified account flows. This Linux workspace cannot perform that device review.

A read-only request to `https://thegallaspy.com/api/mobile/course-map` with the native app Origin returned HTTP 404 on December 4, 2026. The route exists in source, but verified publication and geometry coverage need a deployed endpoint. No fictional coordinates or yardages were substituted. The external-browser black screen still needs device reproduction. The dedicated round detail, editorial Majors, full community and composer revision, photorealistic Pro Shop doors, coordinated golf-tool art, Range workspace and Player HQ visual redesign remain follow-on work.

Passed `check:native`, `check:native:release`, `cap copy ios`, `check:ios-assets`, source syntax checks and account isolation/session scripts. Chromium exercised all eight weather states, thunderstorm guidance, stale data, denied location and labeled fallback, separate course forecasts, manual day/night appearance, the same shell backdrop across all five tabs, keyboard tee-off, direct scorecard entry and round recovery. Checkout and membership role checks used fixtures. These checks do not establish physical animation performance or live production eligibility.

## GPS reliability follow-up

- `native-app/screens/golf-gps.js` centralizes the course-map request deadline, course identity and verified green point checks, fresh location fix validation, straight-line yardage and location errors.
- `native-app/index.html` loads the shared GPS module before either tool. `gallaspy-v41-daylight.js` retries the selected map or course list and cancels superseded course requests. `gallaspy-v320-scorecard.js` uses the same validation during the round and cancels map requests when GPS stops.
- `app/api/mobile/course-map/route.ts` accepts the project's current server-only Supabase secret key variable and its legacy service-role variable. The endpoint still selects only published, verified course data. No route or production data was deployed.
- Direct production probe confirmed HTTP 404 with HTML and no usable course catalog. Verified course coverage, native permissions and live on-course accuracy stay open until the endpoint is available and a physical iPhone can exercise it.
