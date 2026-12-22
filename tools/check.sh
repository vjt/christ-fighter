#!/usr/bin/env bash
# The gate before a deploy. Last line: CHECK OK (anything else means do not deploy).
#   tools/check.sh        runs the unit suite, then the browser suite, here (needs docker).
#   tools/check.sh --ci   does not run anything: it requires the CI run of HEAD on GitHub to be
#                         green.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-}" = "--ci" ]; then
  sha=$(git rev-parse HEAD)
  git fetch -q origin main
  [ "$(git rev-parse origin/main)" = "$sha" ] || { echo "HEAD is not pushed: push it and wait for CI" >&2; exit 1; }
  st=$(gh run list --commit "$sha" --workflow ci --json status,conclusion -q '.[0] | .status + " " + .conclusion')
  [ "$st" = "completed success" ] || { echo "CI of $sha: ${st:-no run}" >&2; exit 1; }
else
  node --test test/unit/
  tools/test-browser.sh
fi
echo "CHECK OK"
