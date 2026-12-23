#!/usr/bin/env bash
# Extracts the strips of pictures that test/browser/strips.phone.spec.js prints as base64 in the log of its job.
# Usage: tools/ci-strips.sh <run-id> [pattern]   -> $TMPDIR/presepe-strips/<run-id>/<name>.jpg, or tmp/ of this checkout where there is no TMPDIR
# What is in a log is only text: a name is a name of a file, and nothing of it ever goes to a shell.
# `pattern`: a regular expression on the name; without it, all of them. The log passes through and is not kept (see ci-shots.sh).
set -euo pipefail
RUN=${1:?usage: ci-strips.sh <run-id> [pattern]}
WANT=${2:-.}
OUT="${TMPDIR:-$(git rev-parse --show-toplevel)/tmp}/presepe-strips/$RUN"
mkdir -p "$OUT"
for job in $(gh run view "$RUN" --json jobs -q '.jobs[] | select(.name | startswith("browser")) | .databaseId'); do
  gh api "repos/{owner}/{repo}/actions/jobs/$job/logs" \
    | awk '{ sub(/^[^ ]* /, ""); print }' \
    | tr -d '\r\357\273\277' \
    | awk -v out="$OUT" -v want="$WANT" '
        /^===JPG [A-Za-z0-9._-]+ BEGIN===$/ { on = $2 ~ want; if (on) { file = out "/" $2 ".b64"; printf "" > file }; next }
        /^===JPG .* (BEGIN|END)===$/ { if (on) close(file); on = 0; if (!/ END===$/) print "a picture whose name is not of letters, digits, points and lines: left out" > "/dev/stderr"; next }
        on { print > file }'
done
for f in "$OUT"/*.b64; do
  [ -f "$f" ] || continue
  base64 -d < "$f" > "${f%.b64}.jpg" || { echo "BAD base64: $f" >&2; exit 1; }
  rm "$f"
done
for f in "$OUT"/*.jpg; do
  [ -f "$f" ] || { echo "no strips in run $RUN" >&2; exit 1; }
  sig=$(head -c3 "$f" | od -An -tx1 | tr -d ' \n')
  [ "$sig" = ffd8ff ] && echo "ok  $f" || { echo "BAD JPEG signature: $f" >&2; exit 1; }
done
