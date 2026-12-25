#!/usr/bin/env python3
"""Cuts one full-body picture into one piece per bone.

usage: tools/art/cut.py <id> [--check out.png] [--clothes]

Reads tools/art/<id>.json and the picture it names; writes assets/<id>.webp, assets/clothes/<id>-painted.webp (which
part of his clothes each point of it is of, see `dye`), assets/<id>-light.webp (the light of the lantern), assets/<id>-face.webp (the portrait)
and src/data/atlas/<id>.js. --check writes the picture with the joints and outlines on it, nothing else; --clothes the
parts of his clothes, nothing else.

The json:
  image   picture next to the json: one figure facing right on flat green
  px      picture pixels per rig unit
  unit    atlas pixels per rig unit
  shoulder  how far the shoulders are from the spine, in rig units
  depth   how wide the torso is side on, against its width in the picture
  same    optional { <bone>: <bone> }: the first uses the piece of the second
  bones   { <bone>: { a: [x, y], b: [x, y], ra, rb, poly?, patches? } } in picture pixels: the two joints, the
          radius kept around each, an optional outline used in place of the band between the joints, and
          [{ from: [x, y, w, h], to: [x, y, w?, h?] }] copied in the picture before this piece is cut, to paint what
          another part hides (the jacket over the legs, the beard over the jacket); with `flip` upside down, so that
          the copy goes on from what is under it without a seam. Or { mend: [x, y, w, h] }: that box is painted over from its
          two sides, each row evenly from one to the other (a shirt under a tie)
  soft    in a bone, optional: how wide the edge of the cut fades, in picture pixels (1): bare skin over bare skin.
          The outline must then stay that far out of the figure where the figure ends
  fat     optional { <piece>: [[along, back, front], ...] }: how much wider than in the picture a piece is, on the two
          sides of its bone, at some points along it (rig units from its first joint); in between it goes smoothly
          from one to the next
  loose   optional { <name>: { on, under?, a, b, poly, follow, limit, period, damping, jolt, r } }: what hangs from a
          bone and swings from a (see src/render/loose.js); `under` draws it before that bone. For what the picture shows
          in another place than the side view needs it (the donkey's tail, between his legs): `size` against the
          picture, `at` along and across the bone in rig units, `rest` in degrees, `before` the bone it is drawn before
  face    [x, y, side]: the square of the picture, head and shoulders, that is his portrait in the menus
  dye     the parts of his clothes, to which src/render/dyes.js gives a colour: up to four of
          { <piece>: { hue?, sat?, val?, along?, lean?, inside?, rings?, patches? } }, or a list of those: what is in any of them.
          A point of a piece is of that part if its hue (degrees, -180 to 180), saturation and value (0 to 1), and where it
          is along the piece (0 to 1; `lean`: farther by so much of its height, from its upper side to its lower), are inside:
          [a, b, c, d] is nothing below a, all from b to c, nothing above d.
          `inside`: a polygon of the picture, for cloth that skin or leather of the same colour touches. `rings`: stripes
          across the bone, one in so many rig units; `patches`: [seed, size in rig units], as on a cow. `but`: all that is not of that part, by its number
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SS = 2  # masks are drawn this many times larger, then reduced: smooth edges
FACE = 288  # the side of a portrait, in pixels
RIM = 2.4  # width of the edge that the lantern lights, in rig units
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))  # where the lantern is, on a piece: see lightOn in figures/cutout.js
WARM, EDGE, NIGHT = (255, 170, 80), (255, 201, 135), (6, 8, 34)


def blur(a, r):
    """Box blur of radius r, twice, over the first two axes."""
    for _ in range(2):
        for axis in (0, 1):
            pad = [(0, 0)] * a.ndim
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
            n = a.shape[axis]
            a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(c, range(0, n), axis)) / (2 * r + 1)
    return a.astype(np.float32)


def valley(v):
    """Otsu: the value that best splits a histogram with two humps."""
    n, edges = np.histogram(v, 256)
    mid = (edges[1:] + edges[:-1]) / 2
    w, m = np.cumsum(n), np.cumsum(n * mid)
    with np.errstate(divide='ignore', invalid='ignore'):
        between = (m[-1] * w / w[-1] - m) ** 2 / (w * (w[-1] - w))
    return mid[np.nanargmax(between[:-1])]


def from_border(mask):
    """The part of a mask that hangs together with the border of the picture. Runs of a row, joined to those
    they touch in the row above."""
    boss = []

    def top(i):
        while boss[i] != i:
            boss[i] = boss[boss[i]]
            i = boss[i]
        return i
    rows, above = [], []
    for line in mask:
        edge = np.flatnonzero(np.diff(np.concatenate([[0], line.astype(np.int8), [0]])))
        runs = []
        for x0, x1 in zip(edge[::2], edge[1::2]):
            boss.append(len(boss))
            for a0, a1, k in above:
                if a0 < x1 and x0 < a1:
                    boss[top(k)] = top(len(boss) - 1)
            runs.append((x0, x1, len(boss) - 1))
        rows.append(runs)
        above = runs
    outside = {top(k) for y, runs in enumerate(rows) for x0, x1, k in runs
               if y in (0, len(rows) - 1) or x0 == 0 or x1 == mask.shape[1]}
    out = np.zeros(mask.shape, np.float32)
    for y, runs in enumerate(rows):
        for x0, x1, k in runs:
            out[y, x0:x1] = top(k) in outside
    return out


def key_green(img):
    """Takes a green background out, even one with shades and shadows on it.

    How far green stands above the other channels splits the picture in two: background and figure. Black
    leather mirrors the green, so its hue is green too, but by far not as much of it; and where it is, that
    green does not reach the border of the picture, as the background does. The colour of the background is then known all around the figure, and only the pixels at its edge are unmixed from it.
    Inside, alpha is 1.
    """
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    excess = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    sure = from_border(excess > valley(np.maximum(excess, 0)))
    if min(sure[:, 0].min(), sure[:, -1].min(), sure[0].min()) == 0:
        sys.exit('the figure touches the border, or the background is not green')
    weight = blur(sure, 8)
    bg = blur(a * sure[..., None], 8) / np.maximum(weight, 1e-3)[..., None]
    room = np.maximum(bg[..., 1] - np.maximum(bg[..., 0], bg[..., 2]), 1)
    alpha = np.clip(1 - excess / room, 0, 1)
    alpha[sure > 0] = 0
    alpha[blur(sure, 2) < 1e-3] = 1  # no background within reach: not an edge
    # a pixel is alpha * figure + (1 - alpha) * background: take the background out, then the green spill
    fig = (a - (1 - alpha)[..., None] * bg) / np.maximum(alpha, 0.05)[..., None]
    fig[..., 1] = np.minimum(fig[..., 1], np.maximum(fig[..., 0], fig[..., 2]))
    return Image.fromarray(np.dstack([np.clip(fig, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')


def lights(alpha, figure, axis, rim):
    """What to lay over a piece for a lantern on each of its SIDES: a lit edge, warm light that fades across
    the piece, a cold dark on the other side. `alpha` is that of the piece, `figure` that of the whole figure in
    the same place: only the outline of the figure catches the light, not the cut through a joint. `axis` is
    the row of the bone. Along the bone only the edge is lit: light and dark across it would break at the joints."""
    h, w = alpha.shape
    rows = np.where(alpha.max(axis=1) > 2)[0]
    half = np.maximum(np.where(np.arange(h) > axis, rows.max() - axis, axis - rows.min()), 1)
    v = np.repeat(((np.arange(h) - axis) / half)[:, None], w, axis=1)
    pad = math.ceil(rim) + 1
    big = np.pad(figure / 255, pad)
    out = []
    for dx, dy in SIDES:
        t = (np.clip(v * dy, -1, 1) + 1) / 2
        night = np.interp(t, (0, .55, .8), (.72, .2, 0)) if dy else 0 * v
        warm = np.interp(t, (.45, 1), (0, .5)) if dy else 0 * v
        edge = 0 * v
        for part in (.34, .67, 1):  # brightest at the very edge
            sx, sy = round(dx * rim * part), round(dy * rim * part)
            edge += (1 - big[pad + sy:pad + sy + h, pad + sx:pad + sx + w]) / 3
        a, rgb = 0 * v, np.zeros((h, w, 3))
        for color, cover in ((NIGHT, night), (WARM, warm), (EDGE, edge)):
            rgb = rgb * (1 - cover[..., None]) + np.array(color) * cover[..., None]
            a = a * (1 - cover) + cover
        rgb /= np.maximum(a, 1e-3)[..., None]
        out.append(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * alpha]).astype(np.uint8), 'RGBA'))
    return out


def mended(im, x, y, w, h, side=8):
    """Paints a box over from its two sides: every row goes evenly from the colour that is left of the box to the one that is right of it."""
    px = np.asarray(im).astype(np.float32)
    ends = [np.stack([np.convolve(np.pad(px[y:y + h, at:at + side, c].mean(1), side, 'edge'), np.ones(2 * side + 1) / (2 * side + 1), 'valid') for c in range(4)], -1) for at in (x - side, x + w)]
    t = ((np.arange(w) + 0.5) / w)[None, :, None]
    im.paste(Image.fromarray((ends[0][:, None] * (1 - t) + ends[1][:, None] * t).round().astype(np.uint8), 'RGBA'), (x, y))

def width(fat, along):
    """How wide a piece is made `along` its bone, against the picture, behind the bone and in front: see `fat` above."""
    at, *sides = (np.array(v, float) for v in zip(*fat))
    i = np.clip(np.searchsorted(at, along) - 1, 0, len(at) - 2)
    t = np.clip((along - at[i]) / (at[i + 1] - at[i]), 0, 1)
    return [w[i] + (w[i + 1] - w[i]) * t * t * (3 - 2 * t) for w in sides]


def widened(chan, axis, back, front):
    """A channel with each of its columns stretched away from the row `axis`, up by `back` and down by `front`."""
    row = np.arange(chan.shape[0])[:, None] + 0.5 - axis
    row = row / np.where(row < 0, back, front) + axis - 0.5
    low = np.floor(row).astype(int)
    pick = lambda r: np.take_along_axis(chan, np.clip(r, 0, chan.shape[0] - 1), 0)
    return pick(low) + (pick(low + 1) - pick(low)) * (row - low)


def cloth(piece, pick, place, unit):
    """How much each point of a piece is of a part of his clothes, 0 to 1: see `dye` above. `place`: from the picture to the piece; `unit`: its pixels per rig unit."""
    a = np.asarray(piece).astype(np.float32) / 255
    rgb = a[..., :3]
    top, low = rgb.max(-1), rgb.min(-1)
    d = np.maximum(top - low, 1e-3)
    r, g, b = (rgb[..., i] for i in range(3))
    hue = np.where(top == r, (g - b) / d, np.where(top == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    y, x = np.mgrid[:piece.height, :piece.width] + 0.5
    seen = {'hue': (hue + 180) % 360 - 180, 'sat': d / np.maximum(top, 1e-3), 'val': top}
    much = np.ones(top.shape)
    for k in seen.keys() & pick.keys():
        much *= np.interp(seen[k], pick[k], (0, 1, 1, 0))
    much *= a[..., 3] > 0.5 # what is not there has a colour too
    # a few points of another colour are a hair or a stain, not another cloth; and where the edge fades its colour says nothing
    solid = Image.fromarray((much * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))
    rim = np.asarray(Image.fromarray((a[..., 3] < 0.98).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0
    much = np.maximum(np.asarray(solid), np.where(rim, np.asarray(solid.filter(ImageFilter.MaxFilter(7))), 0)) / 255
    if 'along' in pick:
        much = much * np.interp(x / piece.width - pick.get('lean', 0) * (y / piece.height - 0.5), pick['along'], (0, 1, 1, 0))
    if 'inside' in pick:
        mask = Image.new('L', (piece.width * SS, piece.height * SS))
        ImageDraw.Draw(mask).polygon([(x * SS, y * SS) for x, y in map(place, pick['inside'])], fill=255)
        much = much * np.asarray(mask.resize(piece.size, Image.BOX)) / 255
    if 'rings' in pick:
        much = much * np.clip(np.sin((x + 0.12 * (y - piece.height / 2)) * 2 * np.pi / (pick['rings'] * unit)) / 0.3 + 0.5, 0, 1)
    if 'patches' in pick:
        (seed, size), field = pick['patches'], 0
        rng = np.random.default_rng(seed)
        for i in range(24):
            turn, wave, strong = rng.uniform(0, 7), 2 * np.pi / (size * unit) * rng.uniform(0.7, 1.4) * (3 if i % 4 == 3 else 1), 0.5 if i % 4 == 3 else 1
            field = field + np.cos((np.cos(turn) * x + np.sin(turn) * y) * wave + rng.uniform(0, 7)) * strong
        much = much * np.clip(field / 0.5 + 0.2, 0, 1)
    return much


def outline(b):
    """The parts of a piece: a polygon if there is one, else the band between the joints; and the joint discs."""
    (ax, ay), (bx, by), ra, rb = b['a'], b['b'], b.get('ra', 0), b.get('rb', 0)
    disc = lambda x, y, r: [(x + r * math.cos(t * math.pi / 32), y + r * math.sin(t * math.pi / 32)) for t in range(64)]
    parts = [disc(x, y, r) for x, y, r in ((ax, ay, ra), (bx, by, rb)) if r]
    if 'poly' in b:
        return [[tuple(p) for p in b['poly']], *parts]
    n = math.hypot(bx - ax, by - ay)
    nx, ny = -(by - ay) / n, (bx - ax) / n
    return [[(ax + nx * ra, ay + ny * ra), (bx + nx * rb, by + ny * rb), (bx - nx * rb, by - ny * rb), (ax - nx * ra, ay - ny * ra)], *parts]


def main():
    cid = sys.argv[1]
    spec = json.load(open(f'{HERE}/{cid}.json'))
    src = Image.open(f'{HERE}/{spec["image"]}').convert('RGB')
    if '--check' in sys.argv:
        d = ImageDraw.Draw(src)
        for k, b in [*spec['bones'].items(), *spec.get('loose', {}).items()]:
            for poly in outline(b):
                d.polygon(poly, outline=(255, 0, 255))
            d.line([tuple(b['a']), tuple(b['b'])], fill=(0, 0, 255), width=4)
            d.text(((b['a'][0] + b['b'][0]) / 2, (b['a'][1] + b['b'][1]) / 2), k, fill=(255, 255, 0))
        x, y, side = spec['face']
        d.rectangle([x, y, x + side, y + side], outline=(255, 255, 0))
        src.save(sys.argv[sys.argv.index('--check') + 1])
        return
    fig, only = key_green(src), '--clothes' in sys.argv
    same = spec.get('same', {})
    cut = {}
    loose, fat = spec.get('loose', {}), spec.get('fat', {})
    for k, b in [*spec['bones'].items(), *loose.items()]:
        scale = spec['unit'] / spec['px'] * b.get('size', 1)  # atlas pixels per picture pixel
        whole = fig.copy() if 'patches' in b else fig
        for p in b.get('patches', []):
            if 'mend' in p:
                mended(whole, *p['mend'])
                continue
            x, y, w, h = p['from']
            tx, ty, *size = p['to']
            copy = fig.crop((x, y, x + w, y + h)).resize(size or (w, h), Image.BICUBIC)
            whole.paste(copy.transpose(Image.FLIP_TOP_BOTTOM) if p.get('flip') else copy, (tx, ty))
        # work on the box around the outline only
        pts = [p for poly in outline(b) for p in poly]
        room = 4 + math.ceil(RIM * spec['px'])
        x0, y0 = (max(0, int(min(p[i] for p in pts)) - room) for i in (0, 1))
        x1, y1 = (min(src.size[i], int(max(p[i] for p in pts)) + room + 1) for i in (0, 1))
        part = whole.crop((x0, y0, x1, y1))
        mask = Image.new('L', (part.width * SS, part.height * SS))
        d = ImageDraw.Draw(mask)
        for poly in outline(b):
            d.polygon([((x - x0) * SS, (y - y0) * SS) for x, y in poly], fill=255)
        mask = mask.resize(part.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(b.get('soft', 1)))
        alpha = np.asarray(part.getchannel('A')).astype(np.float32) * np.asarray(mask) / 255
        (ax, ay), (bx, by) = ((b[e][0] - x0, b[e][1] - y0) for e in 'ab')
        length = math.hypot(bx - ax, by - ay)
        cos, sin = (bx - ax) / length, (by - ay) / length
        # turn the bone onto +x around joint a, reduce, crop. Colour is premultiplied while it is resampled.
        prgb = np.asarray(part.convert('RGB')).astype(np.float32) * (alpha[..., None] / 255)
        chans = [Image.fromarray(prgb[..., i]) for i in range(3)] + [Image.fromarray(alpha), Image.fromarray(np.asarray(part.getchannel('A')).astype(np.float32))]
        reach = 2 * math.ceil(math.hypot(*part.size) * scale + 4)
        o, q = reach // 2, 2  # joint a sits at (o, o); sampled q times finer, then reduced
        s = scale * q
        coef = (cos / s, -sin / s, ax - (cos - sin) * o * q / s, sin / s, cos / s, ay - (sin + cos) * o * q / s)
        big = [c.transform((reach * q, reach * q), Image.AFFINE, coef, Image.BICUBIC) for c in chans]
        if k in fat:
            sides = width(fat[k], (np.arange(reach * q) + 0.5 - o * q) / (q * spec['unit']))
            big = [Image.fromarray(widened(np.asarray(c), o * q, *sides).astype(np.float32)) for c in big]
        out = [np.asarray(c.resize((reach, reach), Image.BOX)) for c in big]
        al = np.clip(out[3], 0, 255)
        rgb = np.dstack(out[:3]) / np.maximum(al, 1)[..., None] * 255
        im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8), 'RGBA')
        ys, xs = np.where(al > 2)
        x0, x1 = min(xs.min(), o) - 1, max(xs.max(), math.ceil(o + length * scale)) + 2
        y0, y1 = min(ys.min(), o) - 1, max(ys.max(), o) + 2
        shine = [s.crop((x0, y0, x1, y1)) for s in lights(al, np.clip(out[4], 0, 255), o, RIM * spec['unit'])] if not only else []
        cut[k] = (im.crop((x0, y0, x1, y1)), o - x0, o - y0, length * scale, shine)
    # rows of at most 1024 px, tallest first
    pieces, x, y, row, W = {}, 0, 0, 0, 0
    for k, (im, ax, ay, ln, _) in sorted(cut.items(), key=lambda t: -t[1][0].height):
        if x + im.width > 1024:
            x, y, row = 0, y + row, 0
        pieces[k] = (im, x, y, ax, ay, ln)
        x += im.width; row = max(row, im.height); W = max(W, x)
    sheet = Image.new('RGBA', (W, y + row))
    for im, px, py, *_ in pieces.values():
        sheet.paste(im, (px, py))
    os.makedirs(f'{ROOT}/assets', exist_ok=True)
    if not only: sheet.save(f'{ROOT}/assets/{cid}.webp', quality=88, method=6)
    where = np.zeros((y + row, W, 4))
    for n, part in enumerate(spec['dye']):
        for k, pick in part.items():
            im, px, py, jx, jy, _ = pieces[k]
            b = spec['bones'].get(k) or loose[k]
            (ax, ay), (bx, by) = b['a'], b['b']
            scale = spec['unit'] / spec['px'] * b.get('size', 1)
            length = math.hypot(bx - ax, by - ay)
            cos, sin = (bx - ax) / length * scale, (by - ay) / length * scale
            def place(p):
                along, across = (p[0] - ax) * cos + (p[1] - ay) * sin, (p[1] - ay) * cos - (p[0] - ax) * sin
                return jx + along, jy + across * (width(fat[k], along / spec['unit'])[int(across > 0)] if k in fat else 1)
            here = np.s_[py:py + im.height, px:px + im.width, n]
            for one in pick if isinstance(pick, list) else [pick]:
                much = 1 - where[here[0], here[1], one['but']] if 'but' in one else cloth(im, one, place, spec['unit'])
                where[here] = np.maximum(where[here], much * (np.asarray(im)[..., 3] > 0))
    for n in (1, 2): # each lies over those before it
        where[..., :n] *= 1 - where[..., n:n + 1]
    # the fourth of them is grey, under the other three: a picture with an alpha loses its colours where that is nothing
    where = (where * 7).round() / 7 * 255
    os.makedirs(f'{ROOT}/assets/clothes', exist_ok=True)
    Image.fromarray(np.vstack([where[..., :3], np.repeat(where[..., 3:], 3, axis=-1)]).round().astype(np.uint8)).save(f'{ROOT}/assets/clothes/{cid}-painted.webp', lossless=True, quality=100, method=6)
    if only: return
    left, top, side = spec['face']
    face = fig.crop((left, top, left + side, top + side)).convert('RGBa').resize((FACE, FACE), Image.LANCZOS).convert('RGBA')
    face.save(f'{ROOT}/assets/{cid}-face.webp', quality=88, method=6)
    # the light: the same sheet once for each side, one under the other, at half the size
    step = y + row + (y + row) % 2
    glow = Image.new('RGBA', (W + W % 2, step * len(SIDES)))
    for k, (_, px, py, *_) in pieces.items():
        for i, s in enumerate(cut[k][4]):
            glow.paste(s, (px, py + i * step))
    glow.resize((glow.width // 2, glow.height // 2), Image.BOX).save(f'{ROOT}/assets/{cid}-light.webp', quality=80, method=6)
    lines = [f"  {k}: {{ x: {px}, y: {py}, w: {im.width}, h: {im.height}, ax: {ax}, ay: {ay}, len: {ln:.1f} }},"
             for k in [*spec['bones'], *same] for im, px, py, ax, ay, ln in [pieces[same.get(k, k)]]]
    hang = []
    chest, _, _, _, spine, _ = pieces['torso']
    for k, b in loose.items():
        im, px, py, ax, ay, ln = pieces[k]
        p = spec['bones'][b['on']]
        turn = lambda q: math.degrees(math.atan2(q['a'][1] - q['b'][1], q['b'][0] - q['a'][0]))  # y up
        up = math.radians(turn(p))
        dx, dy = (b['a'][0] - p['a'][0]) / spec['px'], (p['a'][1] - b['a'][1]) / spec['px']
        at = b.get('at') or [round(dx * math.cos(up) + dy * math.sin(up), 1), round(dx * math.sin(up) - dy * math.cos(up), 1)]
        hang.append(f"  {k}: {{ x: {px}, y: {py}, w: {im.width}, h: {im.height}, ax: {ax}, ay: {ay}, len: {ln:.1f}, on: '{b['on']}', "
                    + (f"before: '{b['before']}', " if 'before' in b else '')
                    + f"under: {str(b.get('under', False)).lower()},\n    at: {at}, rest: {b.get('rest', turn(b)):.1f}, upright: {turn(p):.1f}, "
                    + ', '.join(f'{n}: {b[n]}' for n in ('follow', 'limit', 'period', 'damping', 'jolt', 'r')) + ' },')
    with open(f'{ROOT}/src/data/atlas/{cid}.js', 'w') as f:
        f.write(f"// Generated by tools/art/cut.py from tools/art/{cid}.json. Do not edit.\n"
                f"export default {{ image: 'assets/{cid}.webp', w: {W}, h: {y + row}, unit: {spec['unit']},\n"
                f"  face: 'assets/{cid}-face.webp',\n"
                f"  light: {{ image: 'assets/{cid}-light.webp', step: {step}, scale: 0.5 }},\n"
                f"  depth: {spec['depth']}, body: {{ shoulder: {spec['shoulder']}, back: {spine / spec['unit']:.1f}, front: {(chest.height - spine) / spec['unit']:.1f} }}, pieces: {{\n"
                + '\n'.join(lines) + '\n}, loose: {\n' + ''.join(h + '\n' for h in hang) + '} };\n')
    print(f'{cid}: {W}x{y + row},', *(f'{os.path.getsize(f"{ROOT}/assets/{n}.webp") // 1024} KB' for n in (cid, f'clothes/{cid}-painted', f'{cid}-light', f'{cid}-face')))


main()
