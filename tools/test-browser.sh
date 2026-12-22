#!/usr/bin/env bash
# Browser suite, inside docker only. Third-party code never runs on the host.
set -euo pipefail
cd "$(dirname "$0")/.."
IMG=sante-botte-pw:1.66.0
docker image inspect "$IMG" >/dev/null 2>&1 || docker build -t "$IMG" tools/pw
exec docker run --rm --init --ipc=host --user 1000:1000 -e HOME=/tmp \
  -e SB_BASE_URL="${SB_BASE_URL:-}" -e SB_EXPECT_VERSION="${SB_EXPECT_VERSION:-}" \
  -v "$PWD":/work/app -w /work/app "$IMG" \
  /work/node_modules/.bin/playwright test -c test/browser/playwright.config.js --workers=1 "$@"
