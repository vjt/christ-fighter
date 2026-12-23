#!/bin/bash
# build.sh OUT.squashfs — the game as a port for Batocera 44 (x86_64): one file for /userdata/roms/ports. Needs docker.
# Batocera has no web engine. This is WebKitGTK of Debian trixie with the libraries that Batocera lacks (system-libs.txt has
# those that it brings itself; what is in neither place goes in), and kiosk.py, which shows the live page full screen on
# Batocera's own python and GTK. run.sh at the root is what Batocera starts.
#   lib/ WebKit and its libraries   webkit/ its helper processes   gi/ typelibs   gst/ GStreamer plugins   licenses/
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$(dirname "$1")"; OUT=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
docker run --rm -i --platform linux/amd64 --network host -v "$HERE:/src:ro" debian:trixie bash -s > "$OUT" <<'END'
set -euo pipefail
exec 3>&1 >&2
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq --no-install-recommends libwebkit2gtk-4.1-0 gir1.2-webkit2-4.1 gstreamer1.0-plugins-good squashfs-tools > /dev/null
L=/usr/lib/x86_64-linux-gnu P=/port
mkdir -p $P/{lib,gi,gst,licenses}
cp -r $L/webkit2gtk-4.1 $P/webkit; rm $P/webkit/MiniBrowser
for t in WebKit2 WebKit2WebExtension JavaScriptCore; do cp $L/girepository-1.0/$t-4.1.typelib $P/gi/; done
for p in gio autodetect pulseaudio interleave audiofx; do cp $L/gstreamer-1.0/libgst$p.so $P/gst/; done
for f in $L/libwebkit2gtk-4.1.so.0 $P/webkit/WebKit*Process $P/gst/*; do ldd $f; done | awk '$3 ~ /^\// { print $3 }' |
  { cat; echo $L/libwebkit2gtk-4.1.so.0; } | sort -u | while read -r f; do
    grep -qxF "${f##*/}" /src/system-libs.txt && continue
    cp -L "$f" $P/lib/
    p=$(readlink -f "$f") p=$(dpkg-query -S "*/${p##*/}" | sed -n '1s/:.*//p')
    dpkg-query -W -f '${Package} ${Version}\n' "$p" >> $P/licenses/VERSIONS
    cp -L "/usr/share/doc/$p/copyright" "$P/licenses/$p"
  done
sort -u -o $P/licenses/VERSIONS $P/licenses/VERSIONS
# WebKit looks for its helper processes in a path fixed when it was built: made relative, of the same length. kiosk.py runs in /.
fixed=$L/webkit2gtk-4.1 here=./webkit
while [ ${#here} -lt ${#fixed} ]; do here+=/; done
sed -i "s|$fixed|$here|g" $P/lib/libwebkit2gtk-4.1.so.0
! grep -qF "$fixed" $P/lib/libwebkit2gtk-4.1.so.0
install -m 755 /src/run.sh /src/kiosk.py $P/
chmod -R a+rX $P
ls $P/lib; du -sh $P
mksquashfs $P /port.squashfs -all-root -comp zstd -Xcompression-level 19 -quiet -no-progress
cat /port.squashfs >&3
END
ls -l "$OUT"
