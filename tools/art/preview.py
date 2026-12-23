#!/usr/bin/env python3
"""Draws the key poses with a cut atlas, to judge joints and poses without a browser.

usage: tools/art/preview.py <id> <out.png> [--lamp x,y] [pose ...]     (all poses by default)

--lamp lights them with the lantern at x, y in rig units, from between the feet.

The same placing as src/render/skin-cutout.js, redone here; the real check is the pose sheet of the CI.
"""
import json, math, os, re, sys
from PIL import Image, ImageDraw, ImageEnhance

import poses

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
K, W, H = 2.2, 560, 600  # pixels per rig unit, size of a cell


def order():
    src = open(f'{ROOT}/src/data/rigs/humanoid.js').read()
    return re.findall(r"'(\w+)'", re.search(r'cutout: \[(.*?)\]', src)[1])


def segments(pose):
    """The bones of a pose, as src/render/rig.js places them."""
    seg, a = {}, iter(pose['angles'])
    def bone(name, start, length):
        t = math.radians(next(a))
        seg[name] = (start, (start[0] + length * math.cos(t), start[1] + length * math.sin(t)))
        return seg[name][1]
    torso = pose['angles'][0]
    neck = bone('torso', pose['hip'], poses.TORSO)
    bone('head', neck, poses.HEAD)
    for kind, center, at, turn, lens in (('arm', neck, poses.SHOULDER, pose['arms'], poses.ARM), ('leg', pose['hip'], poses.HIP, pose['legs'], poses.LEG)):
        for side, sign in (('F', -1), ('B', 1)):
            mid = bone(f'{kind}{side}_u', poses.attach(center, torso, (at[0], sign * at[1]), turn), lens[0])
            end = bone(f'{kind}{side}_l', mid, lens[1])
            if kind == 'leg':
                bone(f'foot{side}', end, math.hypot(poses.ANKLE, poses.BALL))
    return seg


def fit(seg, pose, body, depth):
    """The same as fitLimbs() in src/render/rigs.js, for feet on the floor."""
    (x0, y0), (x1, y1) = seg['torso']
    n = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / n, (y1 - y0) / n
    wide = math.sqrt(pose['arms'] ** 2 + depth ** 2 * (1 - pose['arms'] ** 2))
    lift = max(0, (body['front'] if ux > 0 else body['back']) * wide * abs(ux) - min(y0, y1))
    up = lambda p: (p[0], p[1] + lift)
    out = {**seg, 'torso': tuple(map(up, seg['torso'])), 'head': tuple(map(up, seg['head']))}
    for kind, lens, at, bend in (('arm', poses.ARM, poses.SHOULDER, 1), ('leg', poses.LEG, poses.HIP, -1)):
        for side, sign in (('F', -1), ('B', 1)):
            own, end, (a, b) = up(seg[f'{kind}{side}_u'][0]), seg[f'{kind}{side}_l'][1], lens
            s = own
            if kind == 'arm':
                more = sign * (body['shoulder'] - at[1]) * max(0, pose['arms'])
                for i in range(101):  # from the wide shoulder back to the rig's, until the hand is in reach
                    m = more * (1 - i / 100)
                    s = (own[0] + m * uy, own[1] - m * ux)
                    if math.hypot(end[0] - s[0], end[1] - s[1]) <= 0.999 * (a + b):
                        break
            dx, dy = end[0] - s[0], end[1] - s[1]
            d = math.hypot(dx, dy)
            along = max(-a, min(a, (a * a - b * b + d * d) / (2 * d)))
            o = bend * math.sqrt(a * a - along * along)
            mid = (s[0] + (along * dx + o * dy) / d, s[1] + (along * dy - o * dx) / d)
            out[f'{kind}{side}_u'], out[f'{kind}{side}_l'] = (s, mid), (mid, end)
    return out


def rest_of(q, bone, unit):
    """Where a loose piece hangs when nothing moves, as src/render/loose.js places it."""
    (x0, y0), (x1, y1) = bone
    n = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / n, (y1 - y0) / n
    x, y = x0 + q['at'][0] * ux + q['at'][1] * uy, y0 + q['at'][0] * uy - q['at'][1] * ux
    lean = (math.degrees(math.atan2(y1 - y0, x1 - x0)) - q['upright'] + 540) % 360 - 180
    t = math.radians(q['rest'] + q['follow'] * lean)
    return (x, y), (x + q['len'] / unit * math.cos(t), y + q['len'] / unit * math.sin(t))


def clip(im, x, y):
    """alpha_composite takes no negative destination."""
    return im, (max(0, x), max(0, y)), (max(0, -x), max(0, -y))


def main():
    args = sys.argv[1:]
    lamp = [float(v) for v in args.pop(args.index('--lamp') + 1).split(',')] if '--lamp' in args else None
    cid, out, *only = [a for a in args if a != '--lamp']
    js = open(f'{ROOT}/src/data/atlas/{cid}.js').read()
    js = js[js.index('{'):js.rindex('}') + 1].replace("'", '"')
    js = re.sub(r'\b(true|false)\b', r'"\1"', js)
    atlas = json.loads(re.sub(r',(\s*[}\]])', r'\1', re.sub(r'(\w+):', r'"\1":', js)))
    sheet = Image.open(f'{ROOT}/{atlas["image"]}').convert('RGBA')
    glow = Image.open(f'{ROOT}/{atlas["light"]["image"]}').convert('RGBA')
    glow = glow.resize((glow.width * 2, glow.height * 2), Image.BILINEAR)
    dark = ImageEnhance.Brightness(sheet).enhance(0.62)
    names = only or list(poses.POSES)
    cols = min(len(names), 6)
    sheet_of = Image.new('RGB', (cols * W, math.ceil(len(names) / cols) * H))
    for i, name in enumerate(names):
        img = Image.new('RGBA', (W, H), (52, 50, 84, 255))
        d = ImageDraw.Draw(img)
        ox, oy = W * 0.45, H - 40
        d.line([(ox - W * .42, oy), (ox + W * .5, oy)], fill=(150, 150, 150, 255))
        d.text((ox - 30, oy + 10), name, fill=(255, 255, 255, 255))
        pose = poses.solve(name, *poses.POSES[name])
        seg = fit(segments(pose), pose, atlas['body'], atlas['depth'])
        todo = []  # (piece, segment, bone) from the back to the front, loose pieces at rest
        for b in order():
            hang = [(q, rest_of(q, seg[q['on']], atlas['unit']), b) for q in atlas['loose'].values() if q.get('before', q['on']) == b]
            todo += [h for h in hang if h[0]['under'] == 'true'] + [(atlas['pieces'][b], seg[b], b)] + [h for h in hang if h[0]['under'] != 'true']
        for p, ends, b in todo:
            (sx, sy), (ex, ey) = [(ox + x * K, oy - y * K) for x, y in ends]
            n = math.hypot(ex - sx, ey - sy)
            c, s = (ex - sx) / n, (ey - sy) / n
            wide = math.sqrt(pose['arms'] ** 2 + atlas['depth'] ** 2 * (1 - pose['arms'] ** 2)) if p is atlas['pieces']['torso'] else 1
            al, ac = n / p['len'], wide * K / atlas['unit']
            # screen -> piece: undo the shift, the turn, the scales
            coef = (c / al, s / al, p['ax'] - (c * sx + s * sy) / al, -s / ac, c / ac, p['ay'] - (-s * sx + c * sy) / ac)
            box = (p['x'], p['y'], p['x'] + p['w'], p['y'] + p['h'])
            layers = [((dark if 'B' in b else sheet).crop(box), 1)]
            if lamp:  # as lightOn in src/render/figures/cutout.js
                lx, ly = ox + lamp[0] * K - (sx + ex) / 2, oy - lamp[1] * K - (sy + ey) / 2
                far = math.hypot(lx, ly)
                along, across, strong = (lx * c + ly * s) / far, (ly * c - lx * s) / far, 1 / (1 + (far / K / 380) ** 2)
                for side, share in ((0 if along > 0 else 1, abs(along)), (2 if across > 0 else 3, abs(across))):
                    y = side * atlas['light']['step']
                    layers.append((glow.crop((box[0], box[1] + y, box[2], box[3] + y)), share * strong))
            x0, y0 = int(sx) - 280, int(sy) - 280
            coef = (*coef[:2], coef[2] + coef[0] * x0 + coef[1] * y0, *coef[3:5], coef[5] + coef[3] * x0 + coef[4] * y0)
            for src, share in layers:
                im = src.transform((560, 560), Image.AFFINE, coef, Image.BICUBIC)
                im.putalpha(im.getchannel('A').point(lambda v: v * share))
                img.alpha_composite(*clip(im, x0, y0))
        if pose['flip']:  # he turns his back, around the point between his feet
            img = img.transform(img.size, Image.AFFINE, (-1, 0, 2 * ox, 0, 1, 0), fillcolor=(52, 50, 84, 255))
        sheet_of.paste(img.convert('RGB'), ((i % cols) * W, (i // cols) * H))
    sheet_of.save(out)


main()
