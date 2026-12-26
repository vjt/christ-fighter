#!/usr/bin/env python3
"""The parts of the clothes of the fighters, to which src/render/dyes.js gives a colour.
  clothes.py [id ...]     assets/clothes/<id>.webp, 512 x 512 on the points of the model's own picture: red, green and blue are his parts 1, 2 and 3 (part 0 is in the
                          red of the picture of the roughness), and prints for each part how light it is as it came: `light` in models/<id>.js
A point belongs to a part by the piece of the mesh it is on, its colour, its bone and where it is on him as he stands in his file: metres, y from the floor, z towards us."""
import io
import json
import os
import struct
import sys
import numpy as np
from PIL import Image, ImageFilter

ROOT, SIDE, KEPT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')), 1024, 512
NUMBER = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
MOST, MANY = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}, {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
IDS = ['babbo', 'gesu', 'giuseppe', 'madonna', 'bue', 'asinello', 'germano', 'mario', 'margherita', 'padrepio']

class Model:
    """The mesh of a glb as it stands, all its parts, and its pictures."""
    def __init__(self, path):
        with open(path, 'rb') as f: whole = f.read()
        n = struct.unpack('<I', whole[12:16])[0]; j = self.json = json.loads(whole[20:20 + n]); self.bin = whole[28 + n:]
        parts, tri, n = [x for m in j['meshes'] for x in m['primitives']], [], 0; paint = j['materials'][0]['pbrMetallicRoughness'] # one material for all
        for m in parts: tri.append(self.read(m['indices']).reshape(-1, 3).astype(int) + n); n += j['accessors'][m['attributes']['POSITION']]['count']
        at = {k: np.concatenate([self.read(m['attributes'][k]) for m in parts]) for k in parts[0]['attributes']}; self.tri = np.concatenate(tri); self.uv = at['TEXCOORD_0'].astype(np.float32); self.joints = at['JOINTS_0'].astype(int); self.weights = at['WEIGHTS_0'].astype(np.float32)
        moved = paint['baseColorTexture'].get('extensions', {}).get('KHR_texture_transform')
        if moved: self.uv = self.uv * np.array(moved.get('scale', [1, 1])) + np.array(moved.get('offset', [0, 0]))
        skin = next(j['skins'][x['skin']] for x in j['nodes'] if 'mesh' in x); self.bones = [j['nodes'][k]['name'] for k in skin['joints']]
        over = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}
        def placed(i): return (placed(over[i]) if i in over else np.eye(4)) @ self.matrix(j['nodes'][i])
        stands = np.array([placed(k) for k in skin['joints']]) @ self.read(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        self.pos = np.einsum('ij,ijkl,il->ik', self.weights, stands[self.joints], np.c_[at['POSITION'], np.ones(len(self.uv))])[:, :3].astype(np.float32)
        self.color = np.asarray(self.picture(paint['baseColorTexture']).convert('RGB').resize((SIDE, SIDE))).astype(np.float32) / 255
        self.dyed = np.asarray(self.picture(paint['metallicRoughnessTexture']).convert('RGB').resize((SIDE, SIDE), Image.BILINEAR))[..., 0].astype(np.float32) / 255
    @staticmethod
    def matrix(x):
        if 'matrix' in x: return np.array(x['matrix'], float).reshape(4, 4).T
        a, b, c, d = x.get('rotation', [0, 0, 0, 1]); m = np.eye(4); m[:3, 3] = x.get('translation', [0, 0, 0])
        m[:3, :3] = np.array([[1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d)], [2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d)], [2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)]]) * np.array(x.get('scale', [1, 1, 1]))
        return m
    def read(self, i):
        a = self.json['accessors'][i]; v = self.json['bufferViews'][a['bufferView']]; kind = np.dtype(NUMBER[a['componentType']]); n = MANY[a['type']] * kind.itemsize; step = v.get('byteStride') or n
        at = np.arange(a['count'])[:, None] * step + np.arange(n)[None] + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        out = np.frombuffer(self.bin, np.uint8)[at].copy().view(kind).reshape(a['count'], -1)
        return out.astype(np.float32) / MOST[a['componentType']] if a.get('normalized') else out
    def picture(self, texture):
        t = self.json['textures'][texture['index']]; source = t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')); v = self.json['bufferViews'][self.json['images'][source]['bufferView']]
        return Image.open(io.BytesIO(self.bin[v.get('byteOffset', 0):][:v['byteLength']]))
    def pieces(self):
        """For each triangle, the first point of the piece of the mesh it is on: points in one place are one."""
        _, same = np.unique(np.round(self.pos * 2000).astype(int), axis=0, return_inverse=True); same = same.ravel(); label = np.arange(same.max() + 1); t = same[self.tri]
        while True:
            low = label[t].min(1); new = label.copy(); np.minimum.at(new, t.ravel(), np.repeat(low, 3)); new = new[new]
            if (new == label).all(): return label[t[:, 0]]
            label = new

class Points:
    """What is known of each point of his picture: where on him it is, on which piece of the mesh and by which bone, and its colour."""
    def __init__(self, model):
        m, n = model, SIDE; self.on = np.zeros((n, n), bool); at = np.zeros((n, n, 3), np.float32); piece = np.full((n, n), -1); bone = np.full((n, n), -1); pieces = m.pieces(); uv = m.uv * n
        for k, t in enumerate(m.tri):
            a, b, c = uv[t]; area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
            if abs(area) < 1e-6: continue
            (x0, y0), (x1, y1) = np.maximum(0, np.floor(uv[t].min(0)).astype(int) - 1), np.minimum(n, np.ceil(uv[t].max(0)).astype(int) + 1)
            x, y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area; v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area; w = 1 - u - v; here = (u >= -1e-3) & (v >= -1e-3) & (w >= -1e-3)
            s = np.s_[y0:y1, x0:x1]; self.on[s] |= here; at[s][here] = (u[..., None] * m.pos[t[0]] + v[..., None] * m.pos[t[1]] + w[..., None] * m.pos[t[2]])[here]; piece[s][here] = pieces[k]
            mine = np.zeros(len(m.bones)); np.add.at(mine, m.joints[t].ravel(), m.weights[t].ravel()); bone[s][here] = mine.argmax()
        self.x, self.y, self.z = at.transpose(2, 0, 1); self.piece = piece; self.dyed = m.dyed; r, g, b = m.color.transpose(2, 0, 1); self.r, self.g, self.b = r, g, b
        self.v = m.color.max(-1); self.s = (self.v - m.color.min(-1)) / np.maximum(self.v, 1e-3); self.bone, self.bones = bone, m.bones
    def of(self, *names): return np.isin(self.bone, [k for k, b in enumerate(self.bones) if any(b == x or b.startswith(x + '_') for x in names)])
    def piece_at(self, *points): # the pieces that have a point near each of these places
        return np.isin(self.piece, [self.piece[self.on][((self.x - x) ** 2 + (self.y - y) ** 2 + (self.z - z) ** 2)[self.on].argmin()] for x, y, z in points])

def noise(x, y, z, seed, size):
    """A field with no direction, about -1 to 1, that changes over `size` metres."""
    rng = np.random.default_rng(seed); out = 0
    for _ in range(24): way = rng.normal(size=3); way *= 2 * np.pi / size / np.linalg.norm(way) * rng.uniform(0.7, 1.3); out = out + np.cos(way[0] * x + way[1] * y + way[2] * z + rng.uniform(0, 7))
    return out / 24 ** 0.5
soft = lambda field, edge: np.clip(field / edge + 0.5, 0, 1) # 1 where it is above nothing, with an edge as wide as that

def arm(p): # metres along an arm from the shoulder, in the pose of the files: it goes out and down
    return (np.abs(p.x) - 0.2) * 0.74 + (1.6 - p.y) * 0.68

def inside(x, y, *corners):
    """Whether a point is in a polygon."""
    out = np.zeros(x.shape, bool)
    for (x0, y0), (x1, y1) in zip(corners, corners[1:] + corners[:1]):
        if y0 != y1: out ^= ((y0 > y) != (y1 > y)) & (x < x0 + (x1 - x0) * (y - y0) / (y1 - y0))
    return out

def babbo(p):
    head = p.piece == p.piece[p.of('beard')][0]; cloth, hem = p.dyed > 0.5, 1.86 + 0.2 * p.z # of the hat: over the brows, and lower on the nape
    red = (p.r > 0.3) & (p.g < 0.45 * p.r) # what the red of his cloth has left on the edge of the fur
    return ((p.v > 0.4) & (p.s < 0.2) | red) & ~cloth & (~head | (p.y > hem)), (p.v < 0.42) & (p.s < 0.6) & ~head & ~cloth & ~red, 0 * p.y

def gesu(p):
    red = (p.r > 0.2) & (p.g < 0.5 * p.r) & (p.b < 0.55 * p.r) & ~p.of('head', 'hairF', 'hairB', 'hairN')
    rope = p.piece_at((0.19, 1.21, 0), (0.12, 0.8, 0.2)); return red & ~rope, rope, (p.dyed > 0.5) & (p.piece == p.piece[p.of('footF')][0]) & (p.y < 1.1)

def giuseppe(p):
    trousers = (p.piece == p.piece[p.of('footF')][0]) & (p.r < 0.72) & (p.y > 0.24); arms = p.of('armF', 'armB')
    ring = lambda at, y, wide=0.035: soft(wide - np.abs(at - y), 0.01)
    return trousers, p.piece_at((0, 0.9, 0.18)), np.where(trousers, ring(p.y, 0.43), np.where(p.dyed > 0.5, np.where(arms, ring(arm(p), 0.2), ring(p.y, 1.36)), 0))

def madonna(p):
    head, tail = p.piece == p.piece[p.of('head')][0], p.piece == p.piece[p.of('tail_5')][0]; pale = (p.s < 0.42) & (p.v > 0.35) | (p.s < 0.22) & (p.v > 0.22)
    face = (p.x / 0.137) ** 2 + ((p.y - 2) / 0.19) ** 2 + ((p.z - 0.13) / 0.15) ** 2 < 1; face |= (np.abs(p.x) < 0.085) & (p.y > 1.6) & (p.y < 1.85) & (p.z > -0.02) # and her neck
    face |= (np.abs(p.x) < 0.1) & (p.y > 2) & (p.y < 2.175) & (p.z > 0.1) & (p.v < 0.6) # and the hair over her brow
    return tail & (p.dyed > 0.05), pale & (head & ~face | (p.piece == p.piece[p.of('handF')][0]) & ~p.of('handF', 'handB') & (p.y > 1.3)), tail & (p.dyed <= 0.05)

def bue(p):
    belt = p.piece_at((0.34, 1.12, 0), (0.17, 1.9, 0)); skirt = (p.dyed < 0.5) & (p.v < 0.45) & (p.y > 0.6) & (p.y < 1.06) & ~belt
    return belt, skirt, soft(noise(p.x, p.y, p.z, 11, 0.55) + 0.35 * noise(p.x, p.y, p.z, 4, 0.16) - 0.1, 0.1) * (p.dyed > 0.02)

def asinello(p):
    vest = p.piece_at((0.23, 1.4, 0), (0.23, 1.1, 0), (0.08, 1.0, 0.2), (0.13, 1.0, 0.19)) | (p.piece != p.piece[p.of('head')][0]) & (p.v > 0.45) & (p.y > 0.9) & (p.y < 1.75) # and what is frayed of it, each thread a piece
    shorts = (p.dyed < 0.5) & (p.y > 0.7) & (p.y < 1.14) & (p.v < 0.5) & ~vest & ~p.of('tail'); clothes = vest | shorts
    along = np.where(p.of('armF', 'armB', 'handF', 'handB'), arm(p), np.where(p.of('head', 'earF', 'earB'), 0.8 * p.y - 0.6 * p.z, np.where(p.of('torso', 'hips'), p.y + 0.45 * np.abs(p.x), p.y)))
    zebra = np.sin((along + 0.022 * noise(p.x, p.y, p.z, 3, 0.3)) * 2 * np.pi / 0.105) + 0.3 * noise(p.x, p.y, p.z, 8, 0.35)
    return shorts, vest, np.where(clothes, soft(np.sin(p.y * 2 * np.pi / 0.13), 0.3), soft(zebra, 0.4) * (p.dyed > 0.02))

def germano(p):
    trousers = (p.piece == p.piece[p.of('footF')][0]) & (p.y > 0.115) # over the shoes
    lapels = inside(np.abs(p.x), p.y, (0.075, 1.76), (0.13, 1.66), (0.155, 1.625), (0.133, 1.615), (0.165, 1.6), (0.12, 1.49), (0.062, 1.34), (0.045, 1.34), (0.06, 1.48), (0.07, 1.6)) & (p.z > -0.02) | (p.y > 1.655) & (np.abs(p.x) < 0.1) & (p.z <= -0.02)
    shirt = (p.piece == p.piece[p.of('torso')][0]) & (p.dyed < 0.5) & (p.b > p.r) & (p.y > 0.9); tie = p.piece == p.piece[p.of('tie')][0]
    whole = np.asarray(Image.fromarray((p.dyed * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 200 # where the jacket ends the lapels have a rim of it, or the tie's colour would be seen there
    return trousers, shirt | tie, lapels & whole | tie # the tie goes by how light the shirt is

def mario(p):
    trousers = p.piece_at((0.3, 0.6, 0)) & (p.s < 0.3); tie = p.piece == p.piece[p.of('tie')][0] # and not his ankles
    shirt = (p.piece == p.piece[p.of('torso')][0]) & (p.dyed < 0.5) & (p.s < 0.3) & (p.v > 0.5) & ~p.of('head')
    return trousers | tie, shirt, tie # the tie goes by how light the trousers are, and is as dark as they are

def falling(x, y, way, *stars):
    """Falling stars: for each its place, how long its tail is and how large it is; the tails go up and `way`."""
    out = np.zeros(x.shape, bool)
    for x0, y0, tail, size in stars:
        dx, dy = x - x0, y - y0; along, across = (dx * way * 0.8 + dy * 0.6), np.abs(dy * 0.8 - dx * way * 0.6)
        out |= (along > 0) & (along < tail) & (across < 0.34 * size * (1 - along / tail)) | (np.sqrt(np.abs(dx)) + np.sqrt(np.abs(dy)) < np.sqrt(size))
    return out

def margherita(p):
    legs, grey = p.piece == p.piece[p.of('footF')][0], p.s < 0.2; arms = p.of('armF', 'armB', 'twistF', 'twistB', 'swingF', 'swingB', 'handF', 'handB') # the cloth is under 0.06, the skin of her ankles over 0.25
    front = falling(p.x, p.y, 1, (-0.13, 1.42, 0.17, 0.045), (0.09, 1.26, 0.19, 0.05), (-0.1, 1.1, 0.16, 0.04)); behind = falling(p.x, p.y, -1, (0.12, 1.46, 0.17, 0.045), (-0.06, 1.3, 0.2, 0.052), (0.1, 1.12, 0.17, 0.042))
    sleeves = falling(np.abs(p.x), p.y, 1, (0.33, 1.4, 0.1, 0.038), (0.5, 1.22, 0.1, 0.034))
    return legs & grey & (p.y > 0.125), legs & (p.v < 0.55) & (p.y <= 0.125), np.where(arms, sleeves, np.where(p.z > 0, front, behind)) & (p.dyed > 0.5)

def padrepio(p):
    body, legs_on = [p.piece == p.piece[p.of(x)][0] for x in ('head', 'footF')]; rope = ~body & ~legs_on & (p.dyed < 0.5) # twice round him, its two ends, and the collar of his shirt: each a piece
    under = (legs_on & (p.y > 0.13) | body & p.of('handF', 'handB', 'armF_l', 'armB_l', 'sleeveF', 'sleeveB')) & (p.v < 0.42) & (p.dyed < 0.5) # trousers and half-gloves, and not his sandals
    patch = lambda x, y, wide, high, turn, front=True: (np.abs((p.x - x) * np.cos(turn) + (p.y - y) * np.sin(turn)) < wide) & (np.abs((p.y - y) * np.cos(turn) - (p.x - x) * np.sin(turn)) < high) & ((p.z > 0) == front)
    legs, arms = p.y < 1.08, p.of('armF', 'armB', 'twistF', 'twistB', 'sleeveF', 'sleeveB'); elbow = arms & (np.abs(arm(p) - 0.34) < 0.05) & (p.z < 0.03)
    patches = legs & (patch(-0.17, 0.62, 0.06, 0.075, 0.12) | patch(0.2, 0.36, 0.05, 0.06, -0.2) | patch(-0.05, 0.86, 0.04, 0.045, -0.1) | patch(0.12, 0.7, 0.07, 0.06, 0.1, False) | patch(-0.14, 0.4, 0.05, 0.07, -0.15, False)) | ~legs & ~arms & (patch(0.1, 1.33, 0.05, 0.06, 0.15) | patch(-0.12, 1.3, 0.06, 0.055, -0.1, False)) | elbow
    return rope, under, patches & (p.dyed > 0.5)

def parts(p, i):
    out = np.stack([np.asarray(x, np.float32) * p.on for x in globals()[i](p)], -1); known = p.on.copy()
    for _ in range(8): # the colour goes on a little past the edge of each patch, or a seam shows the colour below
        grown = np.zeros_like(out); n = np.zeros(known.shape, np.float32)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): near = np.roll(known, (dy, dx), (0, 1)); n += near; grown += np.roll(out * known[..., None], (dy, dx), (0, 1))
        new = ~known & (n > 0); out[new] = grown[new] / n[new][:, None]; known |= new
    return out

if __name__ == '__main__':
    os.makedirs(f'{ROOT}/assets/clothes', exist_ok=True)
    for i in sys.argv[1:] or IDS:
        model = Model(f'{ROOT}/assets/models/{i}.glb'); p = Points(model); mask = parts(p, i); light = np.where(p.v <= 0.04045, p.v / 12.92, ((p.v + 0.055) / 1.055) ** 2.4); path = f'{ROOT}/assets/clothes/{i}.webp'
        Image.fromarray((mask * 255).round().astype(np.uint8)).resize((KEPT, KEPT), Image.BOX).point(lambda v: round(v / 36.4) * 36.4).save(path, lossless=True, quality=100, method=6)
        own = [float((light * w)[p.on].sum() / max(1, w[p.on].sum())) for w in (p.dyed, *mask.transpose(2, 0, 1))]; print(i, os.path.getsize(path), 'own', [round(v, 3) for v in own])
