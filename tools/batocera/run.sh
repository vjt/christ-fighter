#!/bin/bash
# What Batocera starts (the root of a .squashfs port).
cd "$(dirname "$(readlink -f "$0")")" || exit 1
export LD_LIBRARY_PATH=$PWD/lib GI_TYPELIB_PATH=$PWD/gi GST_PLUGIN_PATH=$PWD/gst
exec /usr/bin/python3 kiosk.py https://fight.diomaiale.com/ "$@"
