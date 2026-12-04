# V7 foundation

The development branch starts from the iPhone review snapshot `f8a9521`. The rollback ref is `checkpoint/v7-iphone-review`. The separate worktree retains the existing V6.1 working directory and iOS signing settings. See [the baseline route audit](V6-1-A-ROUTES.md) for canonical destinations and [the environment review](V6-1-LIVE-ENVIRONMENT.md) for existing controllers, motions and device checks.

## Environment

`live-sky.js` owns the Open-Meteo forecast, location selection and scene mapping. The app shell in `circadian-theme.css` renders a single landscape under all five tabs. `live-sky.css` shows the shared scene through the local header and pauses its effects in the background. Manual theme selection remains in the existing circadian controller. Selected course forecasts affect their own header and do not replace the local shell environment.

| Environment | Scene file under native-app/assets/backgrounds/weather/ | Rendering |
| --- | --- | --- |
| Clear day | clear-day.webp | Supplied clear-day artwork |
| Partly cloudy | partly-cloudy-day.webp | Supplied portrait artwork and cooler tint |
| Overcast | overcast-day.webp | Supplied overcast artwork and neutral tint |
| Rain | rain-day.webp | Supplied rain artwork and existing rain treatment |
| Thunderstorm | thunderstorm-day.webp | Supplied storm art by day and cloudy-night art after dark, with shelter guidance |
| Clear night | clear-night.webp | Supplied clear-night artwork |
| Cloudy night | cloudy-night.webp | Supplied cloudy-night artwork and cloud tint |
| Sunrise and sunset | Separate artwork needed | Warm daylight tint |
| Fog and nighttime rain | Separate artwork needed | Original landscape for fog, cloudy-night art and rain treatment for nighttime rain |
| Snow or unrecognized weather | Separate artwork needed | Neutral canvas and provider condition text |

All seven supplied WebP scenes are installed. Six are 506 × 506 and the partly cloudy portrait is 1086 × 1448. The original artwork remains available for fallback scenarios. The scenes are illustrative landscapes. Review cropping and sharpness on iPhone.

## Remaining verification

Baseline and updated native release checks run in the worktree. Follow-up work includes the full route, stylesheet, asset and animation inventory, visual reviews and scene crossfades, and the Clubhouse and Play redesigns. Verify geolocation, reduced motion, safe areas, signing and live flows on iPhone before release. The last Mac log stopped during CocoaPods initialization, and a subsequent device install has not been confirmed.
