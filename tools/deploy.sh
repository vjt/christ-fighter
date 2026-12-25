#!/usr/bin/env bash
# Publishes the working tree's HEAD, served at SB_PUBLIC_URL. SB_URL_ROOT/SB_SLUG, private, printed nowhere but on stdout, is the old name of the same
# directory: its page may only send to the public one, while b/ and m/ stay there for the tabs that are open. So nothing is checked at that address.
# It wants .deploy.env here: a worktree has a link to that of the main checkout.
# Usage: deploy.sh [--trial]   `--trial`: with the page of the two Babbos (docs/model.md), at b/<build>/trial/, and the two pages of the game that step 2 makes there
set -euo pipefail
cd "$(dirname "$0")/.."
MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)") # the main checkout, for a worktree too
[ -f .deploy.env ] || { echo "no .deploy.env in $PWD, nothing was done. A worktree needs a link to it: ln -s $MAIN/.deploy.env $PWD/" >&2; exit 2; }
. ./.deploy.env
[[ "$SB_SLUG" =~ ^[0-9a-f]{32}$ ]] || { echo "bad SB_SLUG" >&2; exit 2; }
[[ "${SB_PUBLIC_URL:-}" =~ ^https://[^/]+$ ]] || { echo "bad SB_PUBLIC_URL" >&2; exit 2; }
[ -z "$(git status --porcelain)" ] || { echo "uncommitted changes: commit first" >&2; exit 2; }
# The films are not in the repository, nor what is said of each saint at the top of the ladder: they are in the main checkout.
FILM="$MAIN/assets/intro.mp4"; ENDINGS="$MAIN/assets/endings"
[ -s "$FILM" ] || { echo "missing $FILM" >&2; exit 2; }
TRIAL=
case "${1:-}" in --trial) TRIAL=1 ;; '') ;; *) echo "unknown option $1" >&2; exit 2 ;; esac
BUILD=$(git rev-parse --short=12 HEAD)
DEST="$SB_LOCAL_ROOT/$SB_SLUG"; RDEST="$SB_REMOTE_ROOT/$SB_SLUG"; URL="$SB_URL_ROOT/$SB_SLUG"

wait_for() {  # $1 = description, rest = a command that succeeds when the web server has it
  local what=$1; shift
  for _ in $(seq 60); do "$@" 2>/dev/null && return 0; sleep 2; done
  echo "not synchronised after 120 s: $what" >&2; return 1
}

# 1. The code, in a directory of its own that no earlier build ever used; what it shows and plays beside the builds, each file by what is in it.
# The mannequin that stands in for a model never goes out, nor a draft of one, nor anything that would load them.
! grep -rqE --include='*.js' 'mannequin|draft' src/render/figures/solid ${TRIAL:+trial} || { echo "a model that is not the real one is still asked for" >&2; exit 2; }
FIRST=$(node tools/film.mjs "$FILM"); LAST=$(node tools/film.mjs "$ENDINGS") # it stops here if a film is missing, or too heavy, and so for what is said
mkdir -p "$DEST/b/$BUILD"
cp -R src css ${TRIAL:+trial} "$DEST/b/$BUILD/"
for F in "film $FIRST" "finals $LAST"; do printf '%s\n' '// Written by tools/deploy.sh.' "${F#* }" > "$DEST/b/$BUILD/src/data/${F%% *}.js"; done
rm -f "$DEST/b/$BUILD/trial/"*.glb
echo '{ "type": "module" }' > "$DEST/b/$BUILD/src/package.json" # server/scores.mjs plays again what was played with this build, by the rules that are in it: it reads b/, and step 4 takes a build from it too
# The files of assets/ go beside the builds, by what is in them: who has one keeps it from a build to the next, and so does the CDN. The build is told
# where they are: the models by their name, with their size; the rest by their path. The films too, by the paths the game asks for.
keep() { # $1 = a file. Leaves in AT where it is kept, under m/: <the start of its hash>/<its name>
  local at; at=$(sha256sum "$1" | cut -c1-16); [ ${#at} -eq 16 ]
  mkdir -p "$DEST/m/$at"; [ -f "$DEST/m/$at/${1##*/}" ] || cp "$1" "$DEST/m/$at/${1##*/}"
  AT="$at/${1##*/}"
}
declare -A KEPT=()
{
  echo '// Written by tools/deploy.sh.'; echo 'export const STORED = {'
  for F in assets/models/*.glb; do
    [ -f "$F" ] || continue
    keep "$F"; echo "  $(basename "$F" .glb): { at: '$AT', bytes: $(stat -c %s "$F") },"
  done
  echo '};'; echo 'export const KEPT = {'
  while IFS= read -r F; do keep "$F"; KEPT[$F]=$AT; echo "  '$F': '$AT',"; done < <(find assets -type f ! -path 'assets/models/*.glb' ! -path assets/intro.mp4 ! -path 'assets/endings/*' | LC_ALL=C sort)
  keep "$FILM"; KEPT[assets/intro.mp4]=$AT; echo "  'assets/intro.mp4': '$AT',"
  for F in "$ENDINGS"/*.{mp4,vtt}; do keep "$F"; KEPT[assets/endings/${F##*/}]=$AT; echo "  'assets/endings/${F##*/}': '$AT',"; done
  echo '};'
} > "$DEST/b/$BUILD/src/data/stored.js"
# The style names its letters and its poster where they are kept.
sed -i -f <(for F in "${!KEPT[@]}"; do echo "s|\\.\\./${F//./\\.}|../../../m/${KEPT[$F]}|g"; done) "$DEST/b/$BUILD/css/"*.css
! grep -qE "url\\([\"']?\\.\\./assets/" "$DEST/b/$BUILD/css/"*.css || { echo "the style names a file of assets/ that is not there" >&2; exit 2; }
touch "$DEST/b/$BUILD" # published now, also when it was published before: step 4 goes by this date
chmod -R u=rwX,go=rX "$DEST"
N=$(find "$DEST/b/$BUILD" -type f | wc -l)
wait_for "assets of $BUILD" $SB_REMOTE \
  "test \$(find '$RDEST/b/$BUILD' -type f ! -name '.syncthing.*' | wc -l) -eq $N"
M=$(cat "$DEST"/m/*/* | cksum)
wait_for "what is kept beside the builds" $SB_REMOTE "test \"\$(cat '$RDEST'/m/*/* | cksum)\" = '$M'"

# 2. Only then the page that points at them. It names every module it will ask for, after all that the first picture needs: the browser asks for them at once,
# and not one after the other as each file names the next. On a slow line the button of the title is there 0.3 to 0.5 s sooner for it.
BARE=$(sed -e "s|href=\"css/style.css\"|href=\"b/$BUILD/css/style.css\"|" \
    -e "s|src=\"src/main.js\"|src=\"b/$BUILD/src/main.js\"|" \
    -f <(for F in "${!KEPT[@]}"; do echo "s|href=\"${F//./\\.}\"|href=\"m/${KEPT[$F]}\"|"; done) \
    -e "s|name=\"sb-build\" content=\"dev\"|name=\"sb-build\" content=\"$BUILD\"|" \
    -e "s|rel=\"canonical\" href=\"./\"|rel=\"canonical\" href=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:url\" content=\"./\"|property=\"og:url\" content=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:image\" content=\"share.jpg\"|property=\"og:image\" content=\"$SB_PUBLIC_URL/share.jpg\"|" \
    index.html)
[ "$(grep -c "$BUILD" <<< "$BARE")" -eq 3 ] || { echo "index.html markers not found" >&2; exit 1; }
! grep -qE '(href|src)="assets/' <<< "$BARE" || { echo "index.html names a file of assets/ that is not there" >&2; exit 1; }
[ "$(grep -cF "\"$SB_PUBLIC_URL/" <<< "$BARE")" -eq 3 ] || { echo "index.html: the addresses for the previews not found" >&2; exit 1; }
MODULES=$(node tools/modules.mjs src/main.js)
named() { # the page it is given, with the names
  sed "s|</head>|$(sed "s|.*|<link rel=\"modulepreload\" href=\"b/$BUILD/&\">|" <<< "$MODULES" | tr -d '\n')\n</head>|"
}
named <<< "$BARE" > "$DEST/index.html.tmp"
[ "$(grep -o 'rel="modulepreload"' "$DEST/index.html.tmp" | wc -l)" -eq "$(wc -l <<< "$MODULES")" ] || { echo "index.html: the names of the modules not found" >&2; exit 1; }
# A trial, to measure what the names are worth: the game twice more beside the page of the two Babbos, served the same way. plain.html without the names,
# named.html as the page is. The names asked for at low priority were tried and are not there: the button of the title came later than without any name.
if [ -n "$TRIAL" ]; then
  apart() { sed -e 's|<head>|<head>\n<base href="../../../">\n<meta name="robots" content="noindex, nofollow">|'; }
  apart <<< "$BARE" > "$DEST/b/$BUILD/trial/plain.html"; apart < "$DEST/index.html.tmp" > "$DEST/b/$BUILD/trial/named.html"
  for F in plain named; do grep -q '<base href' "$DEST/b/$BUILD/trial/$F.html" || { echo "the pages of the trial: markers not found" >&2; exit 1; }; done
  chmod go=r "$DEST/b/$BUILD/trial/"{plain,named}.html
  wait_for "the pages of the trial" $SB_REMOTE "test \"\$(cd '$RDEST/b/$BUILD/trial' && cat plain.html named.html | cksum)\" = '$(cd "$DEST/b/$BUILD/trial" && cat plain.html named.html | cksum)'"
fi
# The pictures go before the page that names them, and outside the builds: who shows a link keeps their address.
cp share.jpg icon.png "$DEST/"; chmod go=r "$DEST/"{share.jpg,icon.png}
wait_for "share.jpg and icon.png" $SB_REMOTE "test \"\$(cat '$RDEST/share.jpg' '$RDEST/icon.png' | cksum)\" = '$(cat share.jpg icon.png | cksum)'"
# The board plays again what was played, by the rules of this build. If it says that it has not got them, what the players send would be lost: nobody gets the page.
# If it says nothing, it is down, or not there yet: that stops nothing, what they send waits.
KNOWN=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' "$SB_PUBLIC_URL/scores/$BUILD") || true
[ "$KNOWN" != 410 ] || { echo "the board has not got build $BUILD: the page is not out" >&2; exit 1; }
[ "$KNOWN" = 204 ] || echo "WARNING: the board does not answer ($KNOWN)" >&2
mv "$DEST/index.html.tmp" "$DEST/index.html"
cp manifest.webmanifest "$DEST/"
chmod -R u=rwX,go=rX "$DEST"
wait_for "index.html of $BUILD" $SB_REMOTE "grep -q '$BUILD' '$RDEST/index.html'"

# 3. Purge the five URLs that never change, then check what is really served.
$SB_PURGE "$URL/" "$URL/index.html" "$URL/manifest.webmanifest" "$URL/share.jpg" "$URL/icon.png"
# It must be this build, and a page that browsers ask for again every time: no purge reaches a phone.
# What comes is read whole before it is looked at: `grep -q` leaves at the first match, curl then fails on the closed pipe, and with pipefail a good page is refused.
PAGE=$(curl -fsS -D - "$SB_PUBLIC_URL/") || { echo "the public address does not answer" >&2; exit 1; }
grep -q "content=\"$BUILD\"" <<< "$PAGE" || { echo "the public address does not serve build $BUILD" >&2; exit 1; }
grep -qiE '^cache-control:.*no-(cache|store)' <<< "$PAGE" || { echo "the public page may be kept by browsers: they will keep old builds" >&2; exit 1; }
HEAD=$(curl -fsSI "$SB_PUBLIC_URL/b/$BUILD/src/main.js") && grep -qi '^content-type:.*javascript' <<< "$HEAD" || { echo "main.js is not served as JavaScript" >&2; exit 1; }
HEAD=$(curl -fsSI "$SB_PUBLIC_URL/share.jpg") && grep -qi '^content-type:.*image/jpeg' <<< "$HEAD" || { echo "the public address does not serve the picture of the previews" >&2; exit 1; }

# 4. A tab stays open for hours and loads its files when it needs them: remove only what was replaced more than
#    a day ago, that is, what comes before a build that is itself older than that.
OLD=
for D in $(ls -1dt "$DEST"/b/*/); do
  [ -z "$OLD" ] || rm -rf "$D"
  [ -z "$(find "$D" -maxdepth 0 -mmin +1440)" ] || OLD=1
done
for D in "$DEST"/m/*/; do # and the models that no build names any more
  grep -qsF "$(basename "$D")/" "$DEST"/b/*/src/data/stored.js || rm -rf "$D"
done
echo "DEPLOYED $BUILD $SB_PUBLIC_URL/"
[ -z "$TRIAL" ] || echo "TRIAL $SB_PUBLIC_URL/b/$BUILD/trial/ and there plain.html, named.html"
