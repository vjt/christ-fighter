#!/usr/bin/env bash
# Extracts the strips of pictures that test/browser/strips.phone.spec.js prints as base64 in the log of its job.
# Usage: tools/ci-strips.sh <run-id> [pattern]   -> $TMPDIR/presepe-strips/<run-id>/<name>.jpg
# `pattern`: a regular expression on the name; without it, all of them. The log passes through and is not kept (see ci-shots.sh).
set -euo pipefail
RUN=${1:?usage: ci-strips.sh <run-id> [pattern]}
WANT=${2:-.}
OUT="${TMPDIR:-/tmp}/presepe-strips/$RUN"
mkdir -p "$OUT"
for job in $(gh run view "$RUN" --json jobs -q '.jobs[] | select(.name | startswith("browser")) | .databaseId'); do
  gh api "repos/{owner}/{repo}/actions/jobs/$job/logs" \
    | awk '{ sub(/^[^ ]* /, ""); print }' \
    | tr -d '\r\357\273\277' \
    | awk -v out="$OUT" -v want="$WANT" '
        /^===JPG .* BEGIN===$/ { on = $2 ~ want; if (on) cmd = "base64 -d > \"" out "/" $2 ".jpg\""; next }
        /^===JPG .* END===$/   { if (on) close(cmd); on = 0; next }
        on { print | cmd }'
done
for f in "$OUT"/*.jpg; do
  [ -f "$f" ] || { echo "no strips in run $RUN" >&2; exit 1; }
  sig=$(head -c3 "$f" | od -An -tx1 | tr -d ' \n')
  [ "$sig" = ffd8ff ] && echo "ok  $f" || { echo "BAD JPEG signature: $f" >&2; exit 1; }
done
