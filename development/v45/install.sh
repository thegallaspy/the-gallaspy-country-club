#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
WEB="$ROOT/gallaspy-website"
LIB="$WEB/lib/championship-v45"
NATIVE="$WEB/app/api/mobile/championship/sandbox"
SITE="$WEB/app/api/invitational/sandbox"

if [ ! -d "$WEB/node_modules/@supabase/supabase-js" ]; then
  echo "STOP: expected website dependencies unavailable" >&2; exit 1
fi
for dest in "$LIB" "$NATIVE" "$SITE"; do
  if [ -e "$dest" ] || [ -L "$dest" ]; then
    echo "STOP: existing path will not be overwritten: $dest" >&2; exit 1
  fi
done
node --test "$DIR"/*.test.mjs
mkdir -p "$LIB" "$NATIVE/[action]" "$SITE/[action]"
for file in registration-service.mjs http-adapter.mjs sandbox-runtime.mjs smoke.mjs; do
  cp "$DIR/$file" "$LIB/$file"
done
cp "$DIR/native-route.js" "$NATIVE/[action]/route.js"
cp "$DIR/website-route.js" "$SITE/[action]/route.js"
echo "PASS: V4.5A sandbox-only routes installed"
echo "PASS: Existing checkout, membership and native source files untouched"
echo "NOTE: routes are disabled without isolated V4.5 configuration; never deploy these development files to production"
