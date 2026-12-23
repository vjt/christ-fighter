#!/usr/bin/env bash
# Extracts the screenshots that the CI browser jobs print as base64 in their logs.
# Usage: tools/ci-shots.sh <run-id> [pattern]   -> $TMPDIR/presepe-shots/<run-id>/<name>.png, or tmp/ of this checkout where there is no TMPDIR
# What is in a log is only text: a name is a name of a file, and nothing of it ever goes to a shell.
# `pattern`: a regular expression on the name; without it, all of them. The logs, 40 to 100 MB each, pass through and are not
# kept: `gh run view --log` leaves a copy of the whole run in $TMPDIR/gh-cli-cache every time.
set -euo pipefail
RUN=${1:?usage: ci-shots.sh <run-id> [pattern]}
WANT=${2:-.}
OUT="${TMPDIR:-$(git rev-parse --show-toplevel)/tmp}/presepe-shots/$RUN"
mkdir -p "$OUT"
one() {
  gh api "repos/{owner}/{repo}/actions/jobs/$1/logs" \
    | awk '{ sub(/^[^ ]* /, ""); print }' \
    | tr -d '\r\357\273\277' \
    | awk -v out="$OUT" -v want="$WANT" '
        /^===PNG [A-Za-z0-9._-]+ BEGIN===$/ { on = $2 ~ want; if (on) { file = out "/" $2 ".b64"; printf "" > file }; next }
        /^===PNG .* (BEGIN|END)===$/ { if (on) close(file); on = 0; if (!/ END===$/) print "a picture whose name is not of letters, digits, points and lines: left out" > "/dev/stderr"; next }
        on { print > file }'
}
pids=() # the jobs side by side: it is the network that takes the time; one that is still running, or that was skipped, has no log
for job in $(gh run view "$RUN" --json jobs -q '.jobs[] | select(.status == "completed" and .conclusion != "skipped" and (.name | test("^(browser|fonts)"))) | .databaseId'); do one "$job" & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
for f in "$OUT"/*.b64; do
  [ -f "$f" ] || continue
  base64 -d < "$f" > "${f%.b64}.png" || { echo "BAD base64: $f" >&2; exit 1; }
  rm "$f"
done
for f in "$OUT"/*.png; do
  [ -f "$f" ] || { echo "no screenshots in run $RUN" >&2; exit 1; }
  sig=$(head -c8 "$f" | od -An -tx1 | tr -d ' \n')
  [ "$sig" = 89504e470d0a1a0a ] && echo "ok  $f" || { echo "BAD PNG signature: $f" >&2; exit 1; }
done
