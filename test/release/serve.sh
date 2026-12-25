#!/usr/bin/env bash
# serve.sh <directory of pack.sh>: what is in it, unpacked, on three web servers as they come: nginx at the root (8141) and in a folder with a board (8142), as INSTALL.md writes it,
# and the server of Python (8143). They stay up until the machine goes: it is for CI (ci.yml, job `release`).
set -euo pipefail
ALL=$(realpath "$1")/christ-fighter W=$(mktemp -d)
SAID=$(sed -n 's/^    //p' "$ALL/INSTALL.md" | sed -n '/^location/,/^}/p' | sed "s#/srv/christ-fighter/#$ALL/#")
[ "$(grep -c '^location' <<< "$SAID")" = 2 ] || { echo "INSTALL.md: its two pieces for nginx were not found" >&2; exit 1; }
chmod -R a+rX "$ALL" "$W"
cat > "$W/nginx.conf" <<CONF
pid $W/pid; error_log $W/error.log;
events {}
http {
  include /etc/nginx/mime.types; access_log off;
  server { listen 127.0.0.1:8141; root $ALL/web; }
  server { listen 127.0.0.1:8142;
$SAID
  }
}
CONF
nginx -c "$W/nginx.conf"
SCORES_FILE="$W/scores.json" SCORES_BUILDS="$ALL/web/b" nohup node "$ALL/server/scores.mjs" > "$W/scores.log" 2>&1 &
(cd "$ALL/web" && nohup python3 -m http.server --bind 127.0.0.1 8143 > "$W/python.log" 2>&1 &)
for U in 8141/ 8142/christ-fighter/ 8142/scores 8143/; do
  for _ in $(seq 50); do curl -fsS -o /dev/null "http://127.0.0.1:$U" 2>/dev/null && continue 2; sleep 0.2; done
  echo "no answer from $U" >&2; cat "$W"/*.log >&2; exit 1
done
