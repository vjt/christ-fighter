#!/usr/bin/env bash
# Extracts the screenshots that the CI browser jobs print as base64 in their logs.
# Usage: tools/ci-shots.sh <run-id> [pattern]   -> $TMPDIR/presepe-shots/<run-id>/<name>.png
# `pattern`: a regular expression on the name; without it, all of them. The logs, 40 to 100 MB each, pass through and are not
# kept: `gh run view --log` leaves a copy of the whole run in $TMPDIR/gh-cli-cache every time.
set -euo pipefail
RUN=${1:?usage: ci-shots.sh <run-id> [pattern]}
WANT=${2:-.}
OUT="${TMPDIR:-/tmp}/presepe-shots/$RUN"
mkdir -p "$OUT"
one() {
  gh api "repos/{owner}/{repo}/actions/jobs/$1/logs" \
    | awk '{ sub(/^[^ ]* /, ""); print }' \
    | tr -d '\r\357\273\277' \
    | awk -v out="$OUT" -v want="$WANT" '
        /^===PNG .* BEGIN===$/ { on = $2 ~ want; if (on) cmd = "base64 -d > \"" out "/" $2 ".png\""; next }
        /^===PNG .* END===$/   { if (on) close(cmd); on = 0; next }
        on { print | cmd }'
}
pids=() # the jobs side by side: it is the network that takes the time; one that is still running, or that was skipped, has no log
for job in $(gh run view "$RUN" --json jobs -q '.jobs[] | select(.status == "completed" and .conclusion != "skipped" and (.name | test("^(browser|fonts)"))) | .databaseId'); do one "$job" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
for f in "$OUT"/*.png; do
  [ -f "$f" ] || { echo "no screenshots in run $RUN" >&2; exit 1; }
  sig=$(head -c8 "$f" | od -An -tx1 | tr -d ' \n')
  [ "$sig" = 89504e470d0a1a0a ] && echo "ok  $f" || { echo "BAD PNG signature: $f" >&2; exit 1; }
done
