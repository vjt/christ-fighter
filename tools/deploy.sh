#!/usr/bin/env bash
# Publishes the working tree's HEAD, served at SB_PUBLIC_URL. SB_URL_ROOT/SB_SLUG, private, printed nowhere but on stdout, is the old name of the same
# directory: its page may only send to the public one, while b/ and m/ stay there for the tabs that are open. So nothing is checked at that address.
# It wants .deploy.env here: a worktree has a link to that of the main checkout.
# Usage: deploy.sh [--trial | --made]
#   --trial  with the page of the two Babbos (docs/model.md), at b/<build>/trial/, and the two pages of the game that step 2 makes there
#   --made   publishes nothing: the voices that only the site has go off the page, off the server and out of the cache, and the made ones are heard again. See made()
set -euo pipefail
cd "$(dirname "$0")/.."
MAIN=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)") # the main checkout, for a worktree too
[ -f .deploy.env ] || { echo "no .deploy.env in $PWD, nothing was done. A worktree needs a link to it: ln -s $MAIN/.deploy.env $PWD/" >&2; exit 2; }
. ./.deploy.env
[[ "$SB_SLUG" =~ ^[0-9a-f]{32}$ ]] || { echo "bad SB_SLUG" >&2; exit 2; }
[[ "${SB_PUBLIC_URL:-}" =~ ^https://[^/]+$ ]] || { echo "bad SB_PUBLIC_URL" >&2; exit 2; }
TRIAL= MADE=
case "${1:-}" in --trial) TRIAL=1 ;; --made) MADE=1 ;; '') ;; *) echo "unknown option $1" >&2; exit 2 ;; esac
# The films are not in the repository, nor what is said of each saint at the top of the ladder: they are in the main checkout. So are the voices that only the site has, if there are any: without them the made ones are heard.
FILM="$MAIN/assets/intro.mp4"; ENDINGS="$MAIN/assets/endings"; VOICES="$MAIN/assets/voices-real"
DEST="$SB_LOCAL_ROOT/$SB_SLUG"; RDEST="$SB_REMOTE_ROOT/$SB_SLUG"; URL="$SB_URL_ROOT/$SB_SLUG"

wait_for() {  # $1 = description, rest = a command that succeeds when the web server has it
  local what=$1; shift
  for _ in $(seq 60); do "$@" 2>/dev/null && return 0; sleep 2; done
  echo "not synchronised after 120 s: $what" >&2; return 1
}
leave() { # $1 = stored.js or voices: what may name a file, beside stored.js; the rest = files under m/. Those that no build names there leave this folder, the server, and then the cache, by both names of the site
  local by=$1 f left=(); shift # file by file: what has the same bytes by another name is in the same folder
  for f; do grep -rqsF --include=stored.js --include="$by" "$f" "$DEST/b" || { rm -f "$DEST/m/$f"; rmdir "$DEST/m/${f%/*}" 2>/dev/null || true; left+=("$f"); }; done; [ ${#left[@]} -gt 0 ] || return 0
  wait_for "what is no more beside the builds" $SB_REMOTE "cd '$RDEST/m' && ! ls ${left[*]} 2>/dev/null | grep -q ."
  for f in "${left[@]}"; do printf '%s\n' "$URL/m/$f" "$SB_PUBLIC_URL/m/$f"; done | xargs -n 30 $SB_PURGE > /dev/null # no more than 30 at a time are taken
}
rules() { # $1 = the folder of a build that goes. Its rules stay, for good: what src/sim/judge.js imports, and package.json. The board plays again by them what was played on it and has waited on a phone since (server/scores.mjs, src/app/board.js), and refuses it without them
  [ -f "$1/src/sim/judge.js" ] || { rm -rf "$1"; return; } # from before the board
  local stay when; when=$(stat -c %y "$1"); stay=$(node tools/modules.mjs src/sim/judge.js "$1") # it stops here, and nothing is gone, if one of them is missing
  rm -f "$1/src/main.js" # the first: without it this is no build any more, also if the rest is broken off
  (cd "$1" && comm -23 <(find . ! -type d -printf '%P\n' | LC_ALL=C sort) <(printf '%s\n' "$stay" src/package.json | LC_ALL=C sort) | xargs -r -d '\n' rm -f -- && find . -mindepth 1 -type d -empty -delete)
  touch -d "$when" "$1" # what goes out of a folder gives it the date of now. The way back to an older version runs the deploy.sh of that version, for which this is a build, and by its date the newest: it would take away the one that is being replaced
}
# The way back from the voices that only the site has. The build that is out stays, and so does its page, but for the name of their table: who opens it hears the made ones, and who has it open does as soon as he loads it again.
# Their folder is put aside, so that no later deploy brings them back: to have them again, give it its name back and deploy. What went wrong half way is done by doing it again: the lists of the builds go last.
made() {
  local all f page
  [ ! -d "$VOICES" ] || { f="$VOICES.off-$(date +%Y%m%d-%H%M%S)"; mv "$VOICES" "$f"; echo "put aside: $f"; }
  sed '/name="sb-voices"/d' "$DEST/index.html" > "$DEST/index.html.tmp"; chmod go=r "$DEST/index.html.tmp"; mv "$DEST/index.html.tmp" "$DEST/index.html"
  wait_for "the page without them" $SB_REMOTE "! grep -q 'name=\"sb-voices\"' '$RDEST/index.html'"
  $SB_PURGE "$URL/" "$URL/index.html" > /dev/null
  page=$(curl -fsS "$SB_PUBLIC_URL/"); ! grep -q 'name="sb-voices"' <<< "$page" || { echo "the page that is served still names them" >&2; exit 1; }
  mapfile -t all < <(cat "$DEST"/b/*/voices 2>/dev/null | LC_ALL=C sort -u)
  leave stored.js "${all[@]}" # one that is among the made ones too stays
  for f in "${all[@]}"; do [ -e "$DEST/m/$f" ] || ! curl -fsSI "$SB_PUBLIC_URL/m/$f" > /dev/null 2>&1 || { echo "still served: m/$f" >&2; exit 1; }; done
  rm -f "$DEST"/b/*/voices; echo "THE MADE VOICES ARE HEARD: ${#all[@]} files are out no more"
}
[ -z "$MADE" ] || { made; exit; }
[ -z "$(git status --porcelain)" ] || { echo "uncommitted changes: commit first" >&2; exit 2; }
[ -s "$FILM" ] || { echo "missing $FILM" >&2; exit 2; }
BUILD=$(git rev-parse --short=12 HEAD)

# 1. The code, in a directory of its own that no earlier build ever used; what it shows and plays beside the builds, each file by what is in it.
# The mannequin that stands in for a model never goes out, nor a draft of one, nor anything that would load them.
! grep -rqE --include='*.js' 'mannequin|draft' src/render/figures/solid ${TRIAL:+trial} || { echo "a model that is not the real one is still asked for" >&2; exit 2; }
FIRST=$(node tools/film.mjs "$FILM"); LAST=$(node tools/film.mjs "$ENDINGS") # it stops here if a film is missing, or too heavy, and so for what is said
REAL=; [ ! -d "$VOICES" ] || REAL=$(node tools/voices.mjs --real "$VOICES" "$DEST/m") # and if one of these is not as the others. They are beside the builds, with their table, which is the first line: only the page names it
mkdir -p "$DEST/b/$BUILD"
cp -R src css ${TRIAL:+trial} "$DEST/b/$BUILD/"
for F in "film $FIRST" "finals $LAST"; do printf '%s\n' '// Written by tools/deploy.sh.' "${F#* }" > "$DEST/b/$BUILD/src/data/${F%% *}.js"; done
rm -f "$DEST/b/$BUILD/trial/"*.glb "$DEST/b/$BUILD/voices"
[ -z "$REAL" ] || echo "$REAL" > "$DEST/b/$BUILD/voices" # so that they stay as long as this build, and are found when they are to go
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
  while IFS= read -r F; do keep "$F"; KEPT[$F]=$AT; echo "  '$F': '$AT',"; done < <(find assets -type f ! -path 'assets/models/*.glb' ! -path assets/intro.mp4 ! -path 'assets/endings/*' ! -path 'assets/voices-real*' | LC_ALL=C sort)
  keep "$FILM"; KEPT[assets/intro.mp4]=$AT; echo "  'assets/intro.mp4': '$AT',"
  for F in "$ENDINGS"/*.{mp4,vtt}; do keep "$F"; KEPT[assets/endings/${F##*/}]=$AT; echo "  'assets/endings/${F##*/}': '$AT',"; done
  echo '};'
} > "$DEST/b/$BUILD/src/data/stored.js"
# The style names its letters and its poster where they are kept.
sed -i -f <(for F in "${!KEPT[@]}"; do echo "s|\\.\\./${F//./\\.}|../../../m/${KEPT[$F]}|g"; done) "$DEST/b/$BUILD/css/"*.css
! grep -qE "url\\([\"']?\\.\\./assets/" "$DEST/b/$BUILD/css/"*.css || { echo "the style names a file of assets/ that is not there" >&2; exit 2; }
node tools/files.mjs "$DEST" "$BUILD" > "$DEST/b/$BUILD/files.txt" # all that this build may ask for: who plays without a network has all of it (src/app/offline.js)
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
    -e "$(node tools/files.mjs --alone sw.js)" \
    -e "s|rel=\"canonical\" href=\"./\"|rel=\"canonical\" href=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:url\" content=\"./\"|property=\"og:url\" content=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:image\" content=\"share.jpg\"|property=\"og:image\" content=\"$SB_PUBLIC_URL/share.jpg\"|" \
    index.html)
if [ -n "$REAL" ]; then
  BARE=$(sed "/name=\"sb-build\"/a <meta name=\"sb-voices\" content=\"m/${REAL%%$'\n'*}\">" <<< "$BARE") # a line of its own: made() takes it out
  [ "$(grep -c 'name="sb-voices"' <<< "$BARE")" -eq 1 ] || { echo "index.html: no place for the voices" >&2; exit 1; }
fi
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
# So does the worker of who plays without a network: his page asks for it. It must stay there for as long as somebody may have it, also when it only takes itself away (sw.js, ON).
# It is looked at where it is served before anybody gets the page with the button for it: alone it does nothing to anybody. An old one, or one that is not taken for a worker, would leave whoever has it with the old
# one: no other file has to be right as this one. What somebody on the way has kept at that address goes first, also that there was nothing: the CDN keeps a 404 for hours.
cp share.jpg icon.png sw.js "$DEST/"; chmod go=r "$DEST/"{share.jpg,icon.png,sw.js}
wait_for "share.jpg, icon.png and sw.js" $SB_REMOTE "test \"\$(cat '$RDEST/share.jpg' '$RDEST/icon.png' '$RDEST/sw.js' | cksum)\" = '$(cat share.jpg icon.png sw.js | cksum)'"
$SB_PURGE "$SB_PUBLIC_URL/sw.js"
HEAD=$(curl -fsSI "$SB_PUBLIC_URL/sw.js") && grep -qi '^content-type:.*javascript' <<< "$HEAD" || { echo "sw.js is not served as JavaScript: the page is not out" >&2; exit 1; }
[ "$(curl -fsS "$SB_PUBLIC_URL/sw.js")" = "$(cat sw.js)" ] || { echo "the public address does not serve the sw.js of this build: the page is not out" >&2; exit 1; }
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
[ -z "$REAL" ] || curl -fsSI "$SB_PUBLIC_URL/m/${REAL%%$'\n'*}" > /dev/null || { echo "the public address does not serve the table of the voices" >&2; exit 1; }

# 4. A tab stays open for hours and loads its files when it needs them: remove only what was replaced more than
#    a day ago, that is, what comes before a build that is itself older than that. Of each its rules stay.
OLD=
mapfile -t WERE < <(cat "$DEST"/b/*/voices 2>/dev/null | LC_ALL=C sort -u)
for D in $(ls -1dt "$DEST"/b/*/); do
  [ -f "$D/src/main.js" ] || continue # only its rules are left: there is nothing more to take away
  if [ -n "$OLD" ]; then rules "$D"; elif [ -n "$(find "$D" -maxdepth 0 -mmin +1440)" ]; then OLD=1; fi
done
for D in "$DEST"/m/*/; do # and the models that no build names any more
  grep -qsF "$(basename "$D")/" "$DEST"/b/*/src/data/stored.js "$DEST"/b/*/voices || rm -rf "$D"
done
leave voices "${WERE[@]}" # a voice that was thrown away is not to be found any more
echo "DEPLOYED $BUILD $SB_PUBLIC_URL/"
[ -z "$TRIAL" ] || echo "TRIAL $SB_PUBLIC_URL/b/$BUILD/trial/ and there plain.html, named.html"
