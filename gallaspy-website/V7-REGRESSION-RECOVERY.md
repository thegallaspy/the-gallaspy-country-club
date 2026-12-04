# V7 regression recovery

The clean starting revision was `b325676` on `gallaspy/v7-living-golf`, preserved by `checkpoint/v7-regression-recovery`. History includes the weather work at `7a98541` and `3aa983a`, the artwork mounts at `8bcd4e9`, Pro Shop door restoration at `46a7fd5` and `24835ab`, and the V7 asset integration at `af2210b`. The earlier iPhone tag `f8a9521` predates those V7 assets. No full-tree revert was used.

## Gate A and build investigation

Capacitor reads `native-app`. Xcode copies `ios/App/App/public` through its Resources phase. The index loads the component and circadian sheets before Live Sky. Computed styles on the local browser showed the correct photo URL with a theme wash that could become heavily opaque under overcast conditions. This was a confirmed source-level cause of muted scenery. The exact installed iPhone revision and cache state are still unknown. The requested timestamped 3:33 PM and 4:03 PM screenshot sets were not separately available for comparison.

The shell now gives the shared image more visibility and fades into the readable interface farther down. Live Sky adds a local contrast scrim on the shared surface. Existing device weather, solar mapping, rain effects, weather advice, theme settings and reduced-motion rules remain. No new cloud art was provided. The painted clouds in the scene stay static, and the independent realistic cloud-motion and physical environmental gates remain open.

## Debug identity

The Xcode Debug phase runs after Resources, compares the copied environment and entry-point files with source, and writes build metadata directly into the app bundle. Release builds remove the metadata. Settings shows the diagnostic panel when that metadata exists in the native app. It lists revision, timestamp, source state, version, appearance, weather status, coarse permission status, renderer state and active asset decode result. It excludes coordinates and user data.

A simulated Debug build created a valid metadata file, a simulated Release removed it, and a known stale Live Sky file made the Debug phase fail. The application identity and Xcode phase still need verification on the Mac and iPhone.

## Changed files and verification

- Xcode provenance: `ios/App/App.xcodeproj/project.pbxproj`, `ios/App/write-review-build-info.sh`.
- Web diagnostics and weather: `native-app/index.html`, `native-app/screens/build-diagnostics.js`, `live-sky.js`, `live-sky.css`, `circadian-theme.css`.
- Source/bundle guard: `scripts/check-native-design-integrity.mjs`.
- Existing art and uses: [review asset manifest](V7-REVIEW-ASSETS.md).

Native release checks, Capacitor copy, iOS asset checks and a Chromium run with weather fixtures verified the local bundle and navigable surfaces. Chromium verified both interface themes and the restored Player HQ art. Fixture screenshots do not establish realistic independent cloud animation, actual iPhone appearance, or live production permissions. This checkpoint made no signing, membership, checkout or production changes. The next gate is an iPhone screenshot of Settings diagnostics and Play from the same run.
