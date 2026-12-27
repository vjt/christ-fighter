#!/usr/bin/env python3
"""A drawing of the map of the places, from a picture of it in ink on white paper: assets/map/<place>.webp, 768 wide, for who looks from near, and assets/map/<place>-small.webp, 256 wide.

usage: tools/art/map.py <picture> <place> [left,top,right,bottom]      only what is in there, in the points of the picture

What is kept is how much ink there is on each point, in grey, white where there is none; src/app/map.js gives it its colours. It prints the line for `ink` (src/app/roads.js): how far the drawing goes from the
middle of its box, with the face of who lives there, in units of the map and in sixteen directions, to the right first and then all round as a clock goes. docs/places.md says how a place comes on the map."""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'))
BOX, FACE = (27, 18), (10.8, 2, 4.9) # as in src/app/roads.js; the middle of the face and half its width, as the style of src/app/map.js puts it
SIZES = (('', 768, 22), ('-small', 256, 16)) # what its file ends with, how wide its box is, and the quality of the file


def ink_of(picture):
    """How dark each point is, 0 to 1. The paper is the pale that is near each point: so a sheet that is darker in a corner, or yellow, is still nothing."""
    im = Image.open(picture).convert('RGBA'); white = Image.new('RGBA', im.size, 'white'); white.alpha_composite(im); lum = np.asarray(white.convert('L')).astype(np.float32) / 255
    h, w = lum.shape; n = 24; cells = lum[:h // n * n, :w // n * n].reshape(h // n, n, w // n, n)
    pale = Image.fromarray((np.percentile(cells, 92, axis=(1, 3)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(20))
    return np.clip((1 - np.clip(lum / np.maximum(np.asarray(pale).astype(np.float32) / 255, 0.35), 0, 1) - 0.06) / 0.8, 0, 1)


def cut(ink):
    """Without the empty paper round it."""
    rows, cols = np.where((ink > 0.1).any(axis=1))[0], np.where((ink > 0.1).any(axis=0))[0]
    return ink[rows[0]:rows[-1] + 1, cols[0]:cols[-1] + 1]


def sized(ink, wide):
    """As large as goes into a box so wide: the lines a little fuller, but not broader."""
    k = min(wide / ink.shape[1], wide * BOX[1] / BOX[0] / ink.shape[0]); size = round(ink.shape[1] * k), round(ink.shape[0] * k)
    return np.clip(np.asarray(Image.fromarray(ink).resize(size, Image.LANCZOS)) / 0.8, 0, 1) ** 0.85


def reach(small):
    """How far it goes, in sixteen directions, and the face with it, as if a string were tied round both. It stands on the lower side of its box, in the middle."""
    h, w = small.shape; ys, xs = np.where(small > 0.3); k = BOX[0] / SIZES[1][1]; turn = np.linspace(0, 2 * np.pi, 180, endpoint=False)
    x = np.concatenate([(xs + 0.5 - w / 2) * k, FACE[0] + FACE[2] * np.cos(turn)]); y = np.concatenate([(ys + 0.5 - h) * k + BOX[1] / 2, FACE[1] + FACE[2] * np.sin(turn)])
    side = np.array([(x * np.cos(t) + y * np.sin(t)).max() for t in turn]) # how far off the string is that lies across each way
    string = [(side / np.cos(t - turn).clip(1e-6)).min() for t in np.arange(720) * np.pi / 360]; far = string[::45]
    for _ in range(9): # between two directions the line is straight: the nearer one goes further out, until no corner of the drawing is out of it by more than a unit
        for i, r in enumerate(string): at, part = i // 45, i % 45 / 45; far[(at + round(part)) % 16] += max(0, r - 1 - far[at] * (1 - part) - far[(at + 1) % 16] * part)
    return [round(float(r)) for r in far]


def keep(ink, place, root=ROOT):
    os.makedirs(f'{root}/assets/map', exist_ok=True)
    for tail, wide, quality in SIZES:
        Image.fromarray(((1 - sized(ink, wide)) * 255 + 0.5).astype(np.uint8)).save(f'{root}/assets/map/{place}{tail}.webp', 'WEBP', quality=quality, method=6)
    print(f"    {place}: {reach(sized(ink, SIZES[1][1]))},", *(f'{os.path.getsize(f"{root}/assets/map/{place}{tail}.webp")} bytes' for tail, *_ in SIZES))


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    ink = ink_of(sys.argv[1])
    if len(sys.argv) > 3: left, top, right, bottom = map(int, sys.argv[3].split(',')); ink = ink[top:bottom, left:right]
    keep(cut(ink), sys.argv[2])
