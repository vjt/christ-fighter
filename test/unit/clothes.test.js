import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame } from '../../src/app/game.js';
import { ATLAS } from '../../src/data/atlas/index.js';
import { CLOTHES, dressed, SETS } from '../../src/data/clothes.js';
import { DYES } from '../../src/data/dyes.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { dye } from '../../src/render/dyed.js';
import { MODELS } from '../../src/render/figures/solid/models/index.js';
import { createArt } from '../../src/render/skin-cutout.js';

const HEX = /^#[0-9a-f]{6}$/, linear = (hex) => [1, 3, 5].map((at) => { const v = parseInt(hex.slice(at, at + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const luma = (hex) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// How far two colours are for an eye (Oklab): 0.02 is seen side by side.
function lab(hex) {
  const [r, g, b] = linear(hex), [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

test('each of the six has four sets, the first as he came, each with a name of its own and a colour that is read under white and told from his others', () => {
  assert.deepEqual(Object.keys(CLOTHES).sort(), [...ROSTER_ORDER].sort()); assert.deepEqual(Object.keys(DYES).sort(), [...ROSTER_ORDER].sort());
  const names = ROSTER_ORDER.flatMap((id) => T.clothes[id]); assert.equal(names.length, SETS * ROSTER_ORDER.length); assert.equal(new Set(names).size, names.length); for (const name of names) assert.ok(name.length <= 26 && name === name.toUpperCase(), name);
  for (const id of ROSTER_ORDER) {
    assert.equal(CLOTHES[id].length, SETS); assert.equal(DYES[id].length, SETS); assert.equal(CLOTHES[id][0], ROSTER[id].skin.color); assert.equal(DYES[id][0], null);
    for (const [set, color] of CLOTHES[id].entries()) { assert.match(color, HEX); if (set) assert.ok(1.05 / (luma(color) + 0.05) >= 3, `white on ${id} ${set}`); }
    for (let a = 0; a < SETS; a++) for (let b = a + 1; b < SETS; b++) assert.ok(apart(CLOTHES[id][a], CLOTHES[id][b]) > 0.08, `${id}: ${a} and ${b}`);
    for (const parts of DYES[id].slice(1)) { assert.ok(parts.length >= 3 && parts.length <= 5); assert.ok(parts.some(Boolean)); for (const c of parts) if (c) assert.match(c, HEX); }
    assert.equal(MODELS[id].light.length, 3); for (const v of MODELS[id].light) assert.ok(v > 0 && v < 1);
  }
});
test('two of the same in the same set would be one: the second wears another, never the first of all, always the same; nobody else is touched, and what is no set is the first', () => {
  for (let set = 0; set < SETS; set++) { const [one, two] = dressed(['bue', 'bue'], [set, set]); assert.equal(one, set); assert.ok(two > 0 && two < SETS && two !== set); assert.deepEqual(dressed(['bue', 'bue'], [set, set]), [one, two]); }
  assert.deepEqual(dressed(['bue', 'bue'], [1, 2]), [1, 2]); assert.deepEqual(dressed(['bue', 'gesu'], [2, 2]), [2, 2]); assert.deepEqual(dressed(['bue', 'bue']), [0, 1]); assert.deepEqual(dressed(['bue'], [3]).slice(0, 1), [3]);
  assert.deepEqual(dressed(['bue', 'gesu'], [7, -1]), [0, 0]); assert.deepEqual(dressed(['bue', 'gesu'], [NaN, 'x']), [0, 0]);
  const once = dressed(['bue', 'bue'], [1, 1]); assert.deepEqual(dressed(['bue', 'bue'], once), once, 'said twice it is the same');
});
test('the address of the page says what they wear, for who tries it', () => {
  const worn = (flags) => createGame({ flags }).config.clothes;
  assert.deepEqual(worn({}), [0, 0]); assert.deepEqual(worn({ clothes: '2' }), [2, 0]); assert.deepEqual(worn({ clothes: '2-1' }), [2, 1]); assert.deepEqual(worn({ clothes: 'nuda' }), [0, 0]);
});

// The pictures that say where the parts are: exact, or a cloth would have a rim of another colour; each is asked for only by who wears one of those sets.
function sizeOf(file) { // of a WebP without loss
  const b = fs.readFileSync(file); assert.equal(b.toString('latin1', 12, 16), 'VP8L', `${file} has loss`); const bits = b.readUInt32LE(21); return { bytes: b.length, w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
}
test('where the parts of the clothes are, on the models and on the painted pieces: exact, small, and as large as what they are of', () => {
  let all = 0;
  for (const id of ROSTER_ORDER) {
    const model = sizeOf(`assets/clothes/${id}.webp`), painted = sizeOf(`assets/clothes/${id}-painted.webp`), { w, h } = ATLAS[id];
    assert.deepEqual([model.w, model.h], [512, 512]); assert.deepEqual([painted.w, painted.h], [w, 2 * h]); assert.ok(Math.max(model.bytes, painted.bytes) <= 32 * 1024, id); all += model.bytes + painted.bytes;
  }
  assert.ok(all <= 200 * 1024, `${all} bytes`);
});

const grey = (v) => [v, v, v, 255];
test('a cloth takes its colour, as light and as dark as it was in each point; what is no cloth stays as it is, and so does who is not there', () => {
  const px = new Uint8ClampedArray([...grey(60), ...grey(120), ...grey(180), 200, 150, 120, 255, 9, 9, 9, 0]), was = [...px];
  dye(px, ['#26242b', null, null], (i, w) => { w.fill(0); if (i < 3 || i === 4) w[0] = 1; });
  const of = (i) => [...px.slice(4 * i, 4 * i + 3)]; assert.deepEqual(of(3), was.slice(12, 15)); assert.deepEqual(of(4), [9, 9, 9]);
  assert.ok(of(0)[0] < of(1)[0] && of(1)[0] < of(2)[0], 'the folds are there'); assert.ok(of(1)[2] >= of(1)[0] && of(1)[0] >= of(1)[1], 'and it is of that colour'); assert.ok(of(2)[0] < 90, 'and dark');
  const half = new Uint8ClampedArray([...grey(120), ...grey(120)]); dye(half, ['#ff0000'], (i, w) => { w.fill(0); w[0] = i ? 0.5 : 1; }); assert.ok(half[0] > half[4] && half[4] > 120 && half[5] > half[1], 'at a rim it is a little of both');
});
test('a stripe lies over the cloth under it and has its folds', () => {
  const px = new Uint8ClampedArray([...grey(60), ...grey(180), ...grey(120)]); dye(px, ['#ffffff', null, null, '#33363d'], (i, w) => { w.fill(0); w[0] = 1; w[3] = i < 2 ? 1 : 0; });
  assert.ok(px[0] < px[4]); assert.ok(px[4] < 120); assert.ok(px[8] > 200);
});

// Of the painted ones, what is asked for and what is made.
async function painter(run) {
  const asked = [], made = [];
  class Image { constructor() { this.naturalWidth = 0; } get complete() { return this.naturalWidth > 0; } removeAttribute() {} set src(v) { this.name = v.replace(/^.*\/assets\//, ''); asked.push(this.name); made.push(this); } }
  const document = { createElement: () => { const cv = { width: 0, height: 0, getContext: () => ({ drawImage() {}, fillRect() {}, putImageData() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }) }) }; return cv; } };
  Object.assign(globalThis, { Image, document });
  const come = async (but = '') => { for (const img of made) if (!img.naturalWidth && img.name !== but) { Object.assign(img, { naturalWidth: 4, naturalHeight: img.name.includes('painted') ? 8 : 4 }); img.onload?.(); } for (let i = 0; i < 20; i++) await new Promise((go) => { setImmediate(go); }); };
  try { await run({ asked, come }); } finally { delete globalThis.Image; delete globalThis.document; }
}
test('who comes as he is asks for no clothes; who wears others asks for where they are, and is not drawn before they are on him', () => painter(async ({ asked, come }) => {
  const art = createArt(); art.draws([['babbo', 'gesu']], true, [[0, 0]]); assert.deepEqual([...asked].sort(), ['babbo-light.webp', 'babbo.webp', 'gesu-light.webp', 'gesu.webp']);
  await come(); assert.equal(art.has(['babbo', 'gesu'], [0, 0]), true); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), false); assert.equal(art.count(), 2);
  art.draws([['babbo', 'gesu']], true, [[2, 0]]); assert.deepEqual(asked.slice(4), ['clothes/babbo-painted.webp']); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), false);
  await come(); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), true); const { coats } = art.get('babbo', 2); assert.notEqual(coats[2].img, coats[0].img);
  art.draws([['babbo', 'babbo']], true, [[2, 3]]); await come(); assert.equal(art.has(['babbo', 'babbo'], [2, 3]), true); assert.equal(asked.length, 5, 'one picture for all his sets');
  art.draws([['babbo', 'babbo']], true, [[0, 1]]); await come(); const now = art.get('babbo', 1).coats; assert.deepEqual([!!now[0], !!now[1], !!now[2], !!now[3]], [true, true, false, false], 'what nobody wears is let go');
}));
