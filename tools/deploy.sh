#!/usr/bin/env bash
# Publishes the working tree's HEAD, served at two addresses: SB_URL_ROOT/SB_SLUG, private, printed nowhere but on stdout, and SB_PUBLIC_URL.
# Usage: deploy.sh [--trial]   `--trial`: with the page of the two Babbos (docs/model.md), at b/<build>/trial/
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .deploy.env ] || { echo "missing .deploy.env" >&2; exit 2; }
. ./.deploy.env
[[ "$SB_SLUG" =~ ^[0-9a-f]{32}$ ]] || { echo "bad SB_SLUG" >&2; exit 2; }
[[ "${SB_PUBLIC_URL:-}" =~ ^https://[^/]+$ ]] || { echo "bad SB_PUBLIC_URL" >&2; exit 2; }
[ -z "$(git status --porcelain)" ] || { echo "uncommitted changes: commit first" >&2; exit 2; }
# The film is not in the repository: it is in the main checkout, for a worktree too.
FILM="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/assets/intro.mp4"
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

# 1. The assets, in a directory of their own that no earlier build ever used.
# The mannequin that stands in for a model never goes out, nor a draft of one, nor anything that would load them.
! grep -rqE --include='*.js' 'mannequin|draft' src/render/figures/solid ${TRIAL:+trial} || { echo "a model that is not the real one is still asked for" >&2; exit 2; }
mkdir -p "$DEST/b/$BUILD"
cp -R src css assets ${TRIAL:+trial} "$DEST/b/$BUILD/"
cp "$FILM" "$DEST/b/$BUILD/assets/intro.mp4"; { echo '// Written by tools/deploy.sh.'; node tools/film.mjs "$FILM"; } > "$DEST/b/$BUILD/src/data/film.js"
rm -f "$DEST/b/$BUILD/trial/"*.glb
# The models go beside the builds, by what is in them: who has one keeps it from a build to the next. The build is told where they are.
{
  echo '// Written by tools/deploy.sh.'; echo 'export const STORED = {'
  for F in "$DEST/b/$BUILD/assets/models/"*.glb; do
    [ -f "$F" ] || continue
    ID=$(basename "$F" .glb); AT=$(sha256sum "$F" | cut -c1-16)
    mkdir -p "$DEST/m/$AT"; [ -f "$DEST/m/$AT/$ID.glb" ] || cp "$F" "$DEST/m/$AT/$ID.glb"
    echo "  $ID: { at: '$AT/$ID.glb', bytes: $(stat -c %s "$F") },"; rm "$F"
  done
  echo '};'
} > "$DEST/b/$BUILD/src/data/stored.js"
touch "$DEST/b/$BUILD" # published now, also when it was published before: step 4 goes by this date
chmod -R u=rwX,go=rX "$DEST"
N=$(find "$DEST/b/$BUILD" -type f | wc -l)
wait_for "assets of $BUILD" $SB_REMOTE \
  "test \$(find '$RDEST/b/$BUILD' -type f ! -name '.syncthing.*' | wc -l) -eq $N"
M=$(cat "$DEST"/m/*/*.glb | cksum)
wait_for "the models" $SB_REMOTE "test \"\$(cat '$RDEST'/m/*/*.glb | cksum)\" = '$M'"

# 2. Only then the page that points at them.
sed -e "s|href=\"css/style.css\"|href=\"b/$BUILD/css/style.css\"|" \
    -e "s|src=\"src/main.js\"|src=\"b/$BUILD/src/main.js\"|" \
    -e "s|as=\"image\" href=\"assets/|as=\"image\" href=\"b/$BUILD/assets/|" \
    -e "s|type=\"font/woff2\" href=\"assets/|type=\"font/woff2\" href=\"b/$BUILD/assets/|" \
    -e "s|name=\"sb-build\" content=\"dev\"|name=\"sb-build\" content=\"$BUILD\"|" \
    -e "s|rel=\"canonical\" href=\"./\"|rel=\"canonical\" href=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:url\" content=\"./\"|property=\"og:url\" content=\"$SB_PUBLIC_URL/\"|" \
    -e "s|property=\"og:image\" content=\"share.jpg\"|property=\"og:image\" content=\"$SB_PUBLIC_URL/share.jpg\"|" \
    index.html > "$DEST/index.html.tmp"
[ "$(grep -c "$BUILD" "$DEST/index.html.tmp")" -eq 6 ] || { echo "index.html markers not found" >&2; exit 1; }
[ "$(grep -cF "\"$SB_PUBLIC_URL/" "$DEST/index.html.tmp")" -eq 3 ] || { echo "index.html: the addresses for the previews not found" >&2; exit 1; }
# The pictures go before the page that names them, and outside the builds: who shows a link keeps their address.
cp share.jpg icon.png "$DEST/"; chmod go=r "$DEST/"{share.jpg,icon.png}
wait_for "share.jpg and icon.png" $SB_REMOTE "test \"\$(cat '$RDEST/share.jpg' '$RDEST/icon.png' | cksum)\" = '$(cat share.jpg icon.png | cksum)'"
mv "$DEST/index.html.tmp" "$DEST/index.html"
cp manifest.webmanifest "$DEST/"
chmod -R u=rwX,go=rX "$DEST"
wait_for "index.html of $BUILD" $SB_REMOTE "grep -q '$BUILD' '$RDEST/index.html'"

# 3. Purge the five URLs that never change, then check what is really served.
$SB_PURGE "$URL/" "$URL/index.html" "$URL/manifest.webmanifest" "$URL/share.jpg" "$URL/icon.png"
curl -fsS "$URL/" | grep -q "content=\"$BUILD\"" || { echo "served page is not build $BUILD" >&2; exit 1; }
curl -fsSI "$URL/b/$BUILD/src/main.js" | grep -qi '^content-type:.*javascript' \
  || { echo "main.js is not served as JavaScript" >&2; exit 1; }

# No purge reaches a phone: the page must not be kept there. A rule of the CDN says so, for the page alone.
curl -fsSI "$URL/" | grep -qi '^cache-control:.*no-store' \
  || { echo "the page is served without no-store: browsers will keep old builds" >&2; exit 1; }

# The public address is another name for the same directory: it must give this build, and a page that browsers ask for again every time.
PAGE=$(curl -fsS -D - "$SB_PUBLIC_URL/") || { echo "the public address does not answer" >&2; exit 1; }
grep -q "content=\"$BUILD\"" <<< "$PAGE" || { echo "the public address does not serve build $BUILD" >&2; exit 1; }
grep -qiE '^cache-control:.*no-(cache|store)' <<< "$PAGE" || { echo "the public page may be kept by browsers: they will keep old builds" >&2; exit 1; }
curl -fsSI "$SB_PUBLIC_URL/share.jpg" | grep -qi '^content-type:.*image/jpeg' || { echo "the public address does not serve the picture of the previews" >&2; exit 1; }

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
echo "DEPLOYED $BUILD $URL/"
[ -z "$TRIAL" ] || echo "TRIAL $URL/b/$BUILD/trial/"
