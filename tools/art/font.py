"""Cuts a font to the letters that the game writes, as woff2 without hints. In docker, with nothing installed here:

  docker run --rm -v <dir with the ttf files>:/in:ro -v $PWD/assets/fonts:/out -v $PWD/tools/art/font.py:/cut.py:ro python:3.12-slim \\
    sh -c "pip -q install 'fonttools[woff]==4.63.0' && python /cut.py /in/BarlowCondensed-Black.ttf /out/barlow-condensed-900.woff2"
"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

LETTERS = [*range(0x20, 0x7f), 0xa0, *map(ord, 'ÀÈÉÌÒÙàèéìòù«»°·×–—−’“”…←↑→↓')]
font = TTFont(sys.argv[1]); there = font.getBestCmap()
o = subset.Options(); o.flavor = 'woff2'; o.hinting = False; o.notdef_outline = True
o.layout_features = ['kern', 'liga', 'mark', 'ccmp', 'locl', 'tnum']; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]  # its name, who made it, its licence
s = subset.Subsetter(o); s.populate(unicodes=[c for c in LETTERS if c in there]); s.subset(font)
font.flavor = 'woff2'; font.save(sys.argv[2])
