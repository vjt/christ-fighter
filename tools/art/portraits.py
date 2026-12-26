#!/usr/bin/env python3
"""The faces of the menus and the two of the title, from the pictures of test/browser/portraits.phone.spec.js (it says how to have them).
  portraits.py sheet <dir> <out.png>     old and new side by side: as large as a phone shows them, and large
  portraits.py keep <dir>                assets/<id>-face.webp of each who is in <dir>, and assets/title.webp
  portraits.py clothes <dir>             assets/clothes/<id>-face-<set>.webp, in the sets of clothes that are not his first"""
import os
import sys
from PIL import Image, ImageDraw

ROOT, FACE, NIGHT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')), 288, (59, 58, 107)
IDS = ['babbo', 'gesu', 'giuseppe', 'madonna', 'bue', 'asinello', 'germano', 'mario', 'margherita', 'padrepio']

def shrink(im, size): # with the colour weighed by how much of it there is: no dark line round a head
    return im.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')

def new(folder, name):
    path = next((os.path.join(folder, f) for f in os.listdir(folder) if f.endswith(f'portrait-{name}.png')), None)
    return Image.open(path).convert('RGBA') if path else None

def sheet(folder, out):
    small, large, gap = 74, FACE, 12 # a tile of the page of the saints at 844x390 is 74 points
    rows = [('oggi', lambda i: Image.open(f'{ROOT}/assets/{i}-face.webp').convert('RGBA'))]
    rows.append(('nuova', lambda i: new(folder, f'face-{i}')))
    width, high = 80 + len(IDS) * (large + gap), len(rows) * (large + gap) + len(rows) * (small + gap)
    page = Image.new('RGB', (width, high + gap), (11, 16, 38)); draw = ImageDraw.Draw(page)
    for n, (what, of) in enumerate(rows):
        for size, y in ((large, gap + n * (large + gap)), (small, gap + len(rows) * (large + gap) + n * (small + gap))):
            draw.text((8, y + size // 2), what, fill=(242, 230, 192))
            for k, i in enumerate(IDS):
                x = 80 + k * (large + gap); page.paste(NIGHT, (x, y, x + size, y + size)); im = of(i)
                if im: im = shrink(im, (size, size)); page.paste(im, (x, y), im)
    page.save(out)

def keep(folder):
    for i in IDS:
        im = new(folder, f'face-{i}')
        if im: shrink(im, (FACE, FACE)).save(f'{ROOT}/assets/{i}-face.webp', quality=88, method=6)
    im = new(folder, 'title')
    if im: im.save(f'{ROOT}/assets/title.webp', quality=86, method=6); print('title', im.size, os.path.getsize(f'{ROOT}/assets/title.webp'))

def clothes(folder):
    for i in IDS:
        for n in (1, 2, 3):
            im = new(folder, f'face-{i}-{n}')
            if im: path = f'{ROOT}/assets/clothes/{i}-face-{n}.webp'; shrink(im, (FACE, FACE)).save(path, quality=88, method=6); print(i, n, os.path.getsize(path))

if __name__ == '__main__':
    sheet(*sys.argv[2:4]) if sys.argv[1] == 'sheet' else {'keep': keep, 'clothes': clothes}[sys.argv[1]](sys.argv[2])
