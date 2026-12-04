#!/bin/sh
set -eu

public_dir="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/public"
stamp="$public_dir/review-build.json"
rm -f "$stamp"
[ "${CONFIGURATION:-}" = Debug ] || exit 0

web_root="$SRCROOT/../../native-app"
for path in "$web_root/index.html" "$web_root/screens/circadian-theme.css" \
  "$web_root/screens/live-sky.css" "$web_root/screens/live-sky.js" \
  "$web_root/screens/gallaspy-v41-daylight.js" "$web_root/screens/gallaspy-v41-daylight.css" \
  "$web_root/screens/build-diagnostics.js" "$web_root/assets/backgrounds/gallaspy-sun.webp" \
  "$web_root/assets/backgrounds/gallaspy-moon.webp" "$web_root"/assets/backgrounds/weather/*.webp; do
  asset=${path#"$web_root/"}
  if ! cmp -s "$path" "$public_dir/$asset"; then
    echo "error: iOS bundle $asset differs from native-app. Run npx cap copy ios and rebuild." >&2
    exit 1
  fi
done

revision=$(/usr/bin/git -C "$SRCROOT" rev-parse HEAD 2>/dev/null || printf unknown)
if [ -n "$(/usr/bin/git -C "$web_root" status --porcelain -- . 2>/dev/null || true)" ]; then
  source_state=modified
else
  source_state=clean
fi
timestamp=$(/bin/date -u '+%Y-%m-%dT%H:%M:%SZ')
printf '{"commit":"%s","builtAt":"%s","version":"%s","build":"%s","sourceState":"%s"}\n' \
  "$revision" "$timestamp" "${MARKETING_VERSION:-unknown}" "${CURRENT_PROJECT_VERSION:-unknown}" "$source_state" > "$stamp"
