#!/usr/bin/env bash
# pack.sh <directory> <version>: the game for who wants it on a web server of his own, out of the commit that is checked out: nothing that is not committed gets in. It makes <directory>/christ-fighter/:
#   web/       what the server gives out, as it is: the page, and all that it names under b/<build>/, so that a new version unpacked over an old one is never mixed with it, on the disk or in a browser
#   server/    the board of the scores, for who wants one: it reads the rules in web/b/
#   INSTALL.md, LICENSE
# The films are not in the repository, so not here either: the game is told that there are none.
set -euo pipefail
[ $# = 2 ] && [[ "$2" =~ ^[A-Za-z0-9.-]+$ ]] || { echo "usage: pack.sh <directory> <version>" >&2; exit 2; }
ALL="$(realpath -m "$1")/christ-fighter" VERSION=$2
cd "$(dirname "$0")/../.."
[ ! -e "$ALL" ] || { echo "$ALL is there already" >&2; exit 2; }
BUILD=$(git rev-parse --short=12 HEAD); IN="$ALL/web/b/$BUILD"
mkdir -p "$IN"
git archive HEAD src css assets | tar -x -C "$IN"
git archive HEAD icon.png share.jpg manifest.webmanifest sw.js | tar -x -C "$ALL/web"
git archive HEAD server/scores.mjs LICENSE | tar -x -C "$ALL"
git show HEAD:tools/release/INSTALL.md > "$ALL/INSTALL.md"
printf '%s\n' '// Written by tools/release/pack.sh.' 'export const FILM = null;' > "$IN/src/data/film.js"
printf '%s\n' '// Written by tools/release/pack.sh.' 'export const ENDINGS = {};' > "$IN/src/data/finals.js"
echo '{ "type": "module" }' > "$IN/src/package.json" # server/scores.mjs plays again what was played, by the rules that are in there
node tools/files.mjs "$ALL/web" "$BUILD" > "$IN/files.txt" # all of it, for who plays without a network (src/app/offline.js)
git show HEAD:index.html | sed -e "$(node tools/files.mjs --alone "$ALL/web/sw.js")" -e "s#\(href\|src\)=\"\(css\|src\|assets\)/#\1=\"b/$BUILD/\2/#" \
    -e "s#<meta name=\"sb-build\" content=\"dev\">#<meta name=\"sb-build\" content=\"$BUILD\">\n<meta name=\"sb-release\" content=\"$VERSION\">#" > "$ALL/web/index.html"
[ "$(grep -c "content=\"$BUILD\"\|content=\"$VERSION\"" "$ALL/web/index.html")" = 2 ] || { echo "index.html: the mark of the build was not found" >&2; exit 1; }
for F in $(grep -oE '(href|src)="[^":#]+\.[a-z0-9]+"' "$ALL/web/index.html" | sed -E 's/.*="(.*)"/\1/'); do [ -f "$ALL/web/$F" ] || { echo "index.html names $F, which is not there" >&2; exit 1; }; done
echo "$ALL: build $BUILD, $(du -sh "$ALL" | cut -f1)"
