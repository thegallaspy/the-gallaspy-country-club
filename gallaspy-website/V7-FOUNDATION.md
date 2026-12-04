# V7 foundation

The development branch starts from the iPhone review snapshot `f8a9521`. The rollback ref is `checkpoint/v7-iphone-review`. The separate worktree retains the existing V6.1 working directory and iOS signing settings. See [the baseline route audit](V6-1-A-ROUTES.md) for canonical destinations and [the environment review](V6-1-LIVE-ENVIRONMENT.md) for existing controllers, motions and device checks.

## Environment

`live-sky.js` owns the Open-Meteo forecast, location selection and scene mapping. The app shell in `circadian-theme.css` renders a single landscape under all five tabs. `live-sky.css` shows the shared scene through the local header and pauses its effects in the background. Manual theme selection remains in the existing circadian controller. Selected course forecasts affect their own header and do not replace the local shell environment.

| Environment | Expected scene file under native-app/assets/backgrounds/weather/ | Current fallback |
| --- | --- | --- |
| Clear day | clear-day.webp | Existing daylight landscape |
| Partly cloudy | partly-cloudy-day.webp | Daylight landscape and cooler tint |
| Overcast | overcast-day.webp | Daylight landscape and neutral tint |
| Rain | rain-day.webp | Daylight landscape and existing rain treatment |
| Thunderstorm | thunderstorm-day.webp | Lighting for the actual time of day, storm tint and shelter guidance |
| Clear night | clear-night.webp | Existing night landscape |
| Cloudy night | cloudy-night.webp | Night landscape and cloud tint |
| Sunrise and sunset | Separate artwork needed | Warm daylight tint |
| Fog and nighttime rain | Separate artwork needed | Time-appropriate landscape and tint |
| Snow or unrecognized weather | Separate artwork needed | Neutral canvas and provider condition text |

The archive and its guide are absent from the shared workspace. The file names above are expected inputs. The current build references only existing artwork.

## Remaining verification

Baseline and updated native release checks run in the worktree. Follow-up work includes the full route, stylesheet, asset and animation inventory, joining the weather asset collection to the shell, visual reviews, and the Clubhouse and Play redesigns. Verify geolocation, reduced motion, safe areas, signing and live flows on iPhone before release. The last Mac log stopped during CocoaPods initialization, and a subsequent device install has not been confirmed.
