#!/usr/bin/env bash
# ci-browser.sh <part> <parts>: one part of the browser suite, in CI. ONLY: only the tests whose names match it.
# A part has every <parts>-th test of the list. A shard of Playwright is one piece of the list, and all have as many tests: but those in 3D take the longest and stand together in it,
# and the last of three had nearly all of them.
set -euo pipefail
PART=$1 PARTS=$2 DIR=$(mktemp -d)
pw() { /tmp/pw/node_modules/.bin/playwright test -c test/browser/playwright.config.js --workers=1 "$@"; }
tests() { sed -n 's/^ *\(\[[a-z-]*\] › \)/\1/p' "$1"; } # of what --list prints: a line for each test
pw --list ${ONLY:+--grep "$ONLY" --pass-with-no-tests} > "$DIR/all"
tests "$DIR/all" | awk -v k="$PART" -v n="$PARTS" 'NR % n == k % n' > "$DIR/mine"
WANT=$(wc -l < "$DIR/mine"); echo "part $PART of $PARTS: $WANT of $(tests "$DIR/all" | wc -l) tests"
if [ "$WANT" = 0 ]; then [ -n "${ONLY:-}" ]; exit; fi # a filter may leave nothing for a part; the whole suite may not
# Playwright opens only the spec files that the list names, and a test written in a *.shared.js is listed under that file: the spec that brings it in is never opened.
# So the list names every spec file too, for a project that is not there: they are opened, and no test is added.
(cd test/browser && printf '[none] › %s\n' *.spec.js) | cat "$DIR/mine" - > "$DIR/list"
# none is lost on the way and none is added: with this list Playwright finds the same tests, line for line
pw --list --test-list "$DIR/list" > "$DIR/found"
diff <(sort "$DIR/mine") <(tests "$DIR/found" | sort) || { echo "Playwright does not find the tests of the list"; exit 1; }
pw --test-list "$DIR/list"
