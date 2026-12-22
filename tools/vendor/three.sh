#!/usr/bin/env bash
# Makes trial/vendor/three.js: the parts of Three.js that the trial page uses, in one file. The versions are fixed here, with
# the checksum of Three.js. It runs in a container that sees the entry file, read only, and an empty folder: nothing of npm on this host.
#   tools/vendor/three.sh [--source <folder>]    --source also leaves the sources there, to read them
set -euo pipefail
cd "$(dirname "$0")/../.."
THREE=0.187.0 ESBUILD=0.28.2
SUM='sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA=='
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -e npm_config_update_notifier=false \
  -v "$PWD/tools/vendor/three-entry.js:/in/entry.js:ro" -v "$OUT:/out" -w /tmp node:22-alpine sh -euc "
    npm init -y > /dev/null
    npm install --no-audit --no-fund three@$THREE esbuild@$ESBUILD > /dev/null
    cp /in/entry.js entry.js
    ./node_modules/.bin/esbuild entry.js --bundle --format=esm --minify --target=es2020 --legal-comments=none \
      --banner:js='/* three.js $THREE, MIT License, Copyright 2010-2026 three.js authors. Made by tools/vendor/three.sh: do not edit. */' --outfile=/out/three.js
    grep -qF '$SUM' package-lock.json || { echo 'three@$THREE is not the file it was' >&2; exit 1; }
    cp node_modules/three/LICENSE /out/LICENSE
    mkdir /out/source && cp -r node_modules/three/src node_modules/three/examples/jsm/loaders/GLTFLoader.js node_modules/three/examples/jsm/utils/SkeletonUtils.js /out/source/"
mkdir -p trial/vendor
cp "$OUT/three.js" trial/vendor/three.js; cp "$OUT/LICENSE" trial/vendor/three.LICENSE
if [ "${1:-}" = --source ]; then rm -rf "$2"; cp -r "$OUT/source" "$2"; fi
ls -l trial/vendor | awk 'NR > 1 { print $5, $9 }'; echo "gzip: $(gzip -9c trial/vendor/three.js | wc -c)"
