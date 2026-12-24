import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createGame } from '../../src/app/game.js';
import { ATLAS } from '../../src/data/atlas/index.js';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { dye, STEP } from '../../src/render/dyed.js';
import { NAMES, TUNICS } from '../../src/app/wardrobe.js';
import { DYES } from '../../src/render/dyes.js';
import { MODELS } from '../../src/render/figures/solid/models/index.js';
import { late } from '../../src/render/late.js';
import { colorIn, dressed, PLATES, SETS, settle, wear } from '../../src/render/palette.js';
import { createArt, FLASH_ALPHA } from '../../src/render/skin-cutout.js';
import { tailOf } from '../../src/render/supers.js';

const HEX = /^#[0-9a-f]{6}$/, linear = (hex) => [1, 3, 5].map((at) => { const v = parseInt(hex.slice(at, at + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const luma = (hex) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// How far two colours are for an eye (Oklab): 0.02 is seen side by side.
function lab(hex) {
  const [r, g, b] = linear(hex), [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));

test('each of them has four sets, the first as he came, each with a name of its own and a colour that is read under white and told from his others', () => {
  const ALL = [...new Set([...ROSTER_ORDER, ...Object.keys(DYES)])].sort(); for (const all of [PLATES, NAMES, TUNICS]) assert.deepEqual(Object.keys(all).sort(), ALL); assert.deepEqual(Object.keys(DYES).sort(), ALL);
  const names = ALL.flatMap((id) => NAMES[id]); assert.equal(names.length, SETS * ALL.length); assert.equal(new Set(names).size, names.length); for (const name of names) assert.ok(name.length <= 26 && name === name.toUpperCase(), name);
  for (const id of ALL) {
    const plates = Array.from({ length: SETS }, (_, set) => colorIn(id, set)); assert.equal(PLATES[id].length, SETS - 1); assert.equal(DYES[id].length, SETS); assert.equal(plates[0], ROSTER[id].skin.color); assert.equal(TUNICS[id].length, SETS); for (const two of TUNICS[id]) for (const c of two.split(' ')) assert.match(c, HEX); assert.equal(DYES[id][0], null);
    for (const [set, color] of plates.entries()) { assert.match(color, HEX); if (set) assert.ok(1.05 / (luma(color) + 0.05) >= 3, `white on ${id} ${set}`); }
    for (let a = 0; a < SETS; a++) for (let b = a + 1; b < SETS; b++) assert.ok(apart(plates[a], plates[b]) > 0.08, `${id}: ${a} and ${b}`);
    for (const parts of DYES[id].slice(1)) { assert.ok(parts.length >= 3 && parts.length <= 5); assert.ok(parts.some(Boolean)); for (const c of parts) if (c) assert.match(c, HEX); }
    if (ROSTER_ORDER.includes(id)) assert.equal(MODELS[id].light.length, 3); for (const v of MODELS[id]?.light ?? []) assert.ok(v > 0 && v < 1);
  }
});
test('two of the same in the same set would be one: the second wears the next one, after the last the first, and always the same; nobody else is touched, and what is no set is the first', () => {
  for (let set = 0; set < SETS; set++) { const [one, two] = dressed(['bue', 'bue'], [set, set]); assert.equal(one, set); assert.equal(two, (set + 1) % SETS); assert.deepEqual(dressed(['bue', 'bue'], [set, set]), [one, two]); }
  assert.deepEqual(dressed(['bue', 'bue'], [1, 2]), [1, 2]); assert.deepEqual(dressed(['bue', 'gesu'], [2, 2]), [2, 2]); assert.deepEqual(dressed(['bue', 'bue']), [0, 1]); assert.deepEqual(dressed(['bue'], [3]).slice(0, 1), [3]);
  assert.deepEqual(dressed(['bue', 'gesu'], [7, -1]), [0, 0]); assert.deepEqual(dressed(['bue', 'gesu'], [NaN, 'x']), [0, 0]);
  const once = dressed(['bue', 'bue'], [1, 1]); assert.deepEqual(dressed(['bue', 'bue'], once), once, 'said twice it is the same');
  assert.deepEqual(dressed(['bue', 'bue'], [0, null]), [0, 0], 'nobody sees what the second wears'); assert.deepEqual(dressed(['bue', 'gesu'], [2, null]), [2, 0]);
});
test('the address of the page says what they wear, for who tries it', () => {
  const worn = (flags) => createGame(flags).config.clothes;
  assert.deepEqual(worn({}), [0, 0]); assert.deepEqual(worn({ clothes: '2' }), [2, 0]); assert.deepEqual(worn({ clothes: '2-1' }), [2, 1]); assert.deepEqual(worn({ clothes: 'nuda' }), [0, 0]);
});

// The pictures that say where the parts are: exact, or a cloth would have a rim of another colour; each is asked for only by who wears one of those sets.
function sizeOf(file) { // of a WebP without loss
  const b = fs.readFileSync(file); assert.equal(b.toString('latin1', 12, 16), 'VP8L', `${file} has loss`); const bits = b.readUInt32LE(21); return { bytes: b.length, w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
}
const DRAWN = Object.keys(ATLAS); // who has a painted body has his clothes, whether he can be met yet or not
test('where the parts of the clothes are, on the models and on the painted pieces: exact, small, and as large as what they are of', () => {
  let all = 0;
  for (const id of DRAWN) {
    const model = sizeOf(`assets/clothes/${id}.webp`), painted = sizeOf(`assets/clothes/${id}-painted.webp`), { w, h } = ATLAS[id];
    assert.deepEqual([model.w, model.h], [512, 512]); assert.deepEqual([painted.w, painted.h], [w, 2 * h]); assert.ok(Math.max(model.bytes, painted.bytes) <= 32 * 1024, id); all += model.bytes + painted.bytes;
  }
  assert.ok(all <= 200 * 1024, `${all} bytes`);
  for (const id of DRAWN) for (let set = 1; set < SETS; set++) { const { size } = fs.statSync(`assets/clothes/${id}-face-${set}.webp`); assert.ok(size > 5000 && size < 24 * 1024, `his portrait in it, which face.js asks for: ${id} ${set}, ${size}`); }
  assert.equal(fs.readdirSync('assets/clothes').length, DRAWN.length * (2 + SETS - 1), 'and no other');
});

const grey = (v) => [v, v, v, 255], done = (steps) => { let stops = 0; while (!steps.next().done) stops += 1; return stops; };
test('a cloth takes its colour, as light and as dark as it was in each point; what is no cloth stays as it is, and so does who is not there', () => {
  const px = new Uint8ClampedArray([...grey(60), ...grey(120), ...grey(180), 200, 150, 120, 255, 9, 9, 9, 0]), was = [...px];
  done(dye(px, ['#26242b', null, null], (i, w) => { w.fill(0); if (i < 3 || i === 4) w[0] = 1; }));
  const of = (i) => [...px.slice(4 * i, 4 * i + 3)]; assert.deepEqual(of(3), was.slice(12, 15)); assert.deepEqual(of(4), [9, 9, 9]);
  assert.ok(of(0)[0] < of(1)[0] && of(1)[0] < of(2)[0], 'the folds are there'); assert.ok(of(1)[2] >= of(1)[0] && of(1)[0] >= of(1)[1], 'and it is of that colour'); assert.ok(of(2)[0] < 90, 'and dark');
  const half = new Uint8ClampedArray([...grey(120), ...grey(120)]); done(dye(half, ['#ff0000'], (i, w) => { w.fill(0); w[0] = i ? 0.5 : 1; })); assert.ok(half[0] > half[4] && half[4] > 120 && half[5] > half[1], 'at a rim it is a little of both');
});
test('a stripe lies over the cloth under it and has its folds', () => {
  const px = new Uint8ClampedArray([...grey(60), ...grey(180), ...grey(120)]); done(dye(px, ['#ffffff', null, null, '#33363d'], (i, w) => { w.fill(0); w[0] = 1; w[3] = i < 2 ? 1 : 0; }));
  assert.ok(px[0] < px[4]); assert.ok(px[4] < 120); assert.ok(px[8] > 200);
});

test('a large picture is dyed a little at a time: whoever has something else to do may do it in between', () => {
  const px = new Uint8ClampedArray(4 * 3 * STEP).fill(120); let most = 0, now = 0; const steps = dye(px, ['#ff0000'], (i, w) => { now += 1; w.fill(0); w[0] = 1; });
  while (!steps.next().done) { most = Math.max(most, now); now = 0; } assert.ok(most > 0 && most <= STEP); assert.equal(done(dye(px, ['#ff0000'], (i, w) => { w.fill(0); })), 6, 'to measure it, and to dye it');
});

// Of the painted ones, what is asked for and what is made.
async function painter(run) {
  const asked = [], made = [];
  class Image { constructor() { this.naturalWidth = 0; } get complete() { return this.naturalWidth > 0; } removeAttribute() {} set src(v) { this.name = v.replace(/^.*\/assets\//, ''); asked.push(this.name); made.push(this); } }
  const document = { createElement: () => { const cv = { width: 0, height: 0, getContext: () => ({ drawImage() {}, fillRect() {}, putImageData() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }) }) }; return cv; } };
  Object.assign(globalThis, { Image, document });
  const lose = async (name) => { for (const img of made) if (img.name === name && !img.naturalWidth) img.onerror?.(); await settle(); }, settle = async () => { for (let i = 0; i < 20; i++) await new Promise((go) => { setTimeout(go, 2); }); };
  const come = async (but = '') => { for (const img of made) if (!img.naturalWidth && img.name !== but) { Object.assign(img, { naturalWidth: 4, naturalHeight: img.name.includes('painted') ? 8 : 4 }); img.onload?.(); } await settle(); };
  try { await run({ asked, come, lose }); } finally { for (const img of made) img.stop?.(); delete globalThis.Image; delete globalThis.document; }
}
test('who comes as he is asks for no clothes; who wears others asks for where they are, and is not drawn before they are on him', () => painter(async ({ asked, come }) => {
  const art = createArt(); art.draws([['babbo', 'gesu']], true, [[0, 0]]); assert.deepEqual([...asked].sort(), ['babbo-light.webp', 'babbo.webp', 'gesu-light.webp', 'gesu.webp']);
  await come(); assert.equal(art.has(['babbo', 'gesu'], [0, 0]), true); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), false); assert.equal(art.count(), 2);
  art.draws([['babbo', 'gesu']], true, [[2, 0]]); assert.deepEqual(asked.slice(4), ['clothes/babbo-painted.webp']); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), false);
  await come(); assert.equal(art.has(['babbo', 'gesu'], [2, 0]), true); const { coats } = art.get('babbo', 2); assert.notEqual(coats[2].img, coats[0].img);
  art.draws([['babbo', 'babbo']], true, [[2, 3]]); await come(); assert.equal(art.has(['babbo', 'babbo'], [2, 3]), true); assert.equal(asked.length, 5, 'one picture for all his sets');
  art.draws([['babbo', 'babbo']], true, [[0, 1]]); await come(); const now = art.get('babbo', 1).coats; assert.deepEqual([!!now[0], !!now[1], !!now[2], !!now[3]], [true, true, false, false], 'what nobody wears is let go');
}));
test('his clothes do not come: no match waits for them, he goes on in the first ones, and at the next match they are asked for again and are on him', (t) => painter(async ({ asked, come, lose }) => {
  const art = createArt(), pair = [['babbo', 'gesu']], sets = [[2, 0]], parts = 'clothes/babbo-painted.webp', wears = () => art.get('babbo', 2).coats[2] !== art.get('babbo', 2).coats[0];
  art.draws(pair, true, sets); await come(parts); assert.equal(art.has(...pair, sets[0]), false, 'it is on its way'); assert.equal(art.lost(pair[0]), false);
  await lose(parts); assert.equal(art.has(...pair, sets[0]), true); assert.equal(art.lost(pair[0]), false); assert.equal(wears(), false); assert.equal(art.ready(), true);
  art.draws(pair, true, sets); art.again(pair[0]); assert.equal(asked.filter((name) => name === parts).length, 2); assert.equal(art.has(...pair, sets[0]), true, 'and nobody waits for that either');
  await come(); assert.equal(wears(), false, 'not in the middle of a match'); art.draws(pair, true, sets); await come(); art.begins(); assert.equal(wears(), true);
  // the picture is here, and what makes his coat is not
  t.mock.method(late, 'ask', async () => { throw new Error('away'); }); art.draws([['bue', 'gesu']], true, [[1, 0]]); await come(); assert.equal(art.has(['bue', 'gesu'], [1, 0]), true); assert.equal(art.get('bue', 1).coats[1], art.get('bue', 1).coats[0]);
  t.mock.restoreAll(); art.draws([['bue', 'gesu']], true, [[1, 0]]); await come(); art.begins(); assert.notEqual(art.get('bue', 1).coats[1], art.get('bue', 1).coats[0]);
}));
test('a file of his clothes that never answers: who does not wait for it goes on in the first ones, to the end of that match, and has the others on at the next; when they are all here he waits for the making', (t) => painter(async ({ come }) => {
  const art = createArt(), pair = ['babbo', 'gesu'], sets = [2, 0], wears = (id = 'babbo', set = 2) => art.get(id, set).coats[set] !== art.get(id, set).coats[0], draws = (...more) => art.draws([pair], true, [sets], ...more);
  draws(); await come('clothes/babbo-painted.webp'); assert.equal(art.has(pair, sets), false); assert.equal(art.has(pair), true, 'nothing else is missing');
  assert.equal(art.wears('babbo', 2), true, 'nobody is seen yet'); draws(true); assert.equal(art.has(pair, sets), true); assert.equal(art.ready(), true); assert.equal(wears(), false); assert.deepEqual([art.wears('babbo', 2), art.wears('gesu', 0)], [false, true]); art.begins();
  await come(); draws(true); await come(); assert.equal(wears(), false, 'it is here, and the match has begun'); draws(); art.begins(); assert.equal(wears(), true); assert.equal(art.wears('babbo', 2), true); assert.equal(art.has(pair, sets), true);
  // the picture is here, and what makes his coat never answers
  t.mock.method(late, 'ask', () => new Promise(() => {})); t.mock.method(late, 'part', () => 0); const bue = [['bue', 'gesu']]; art.draws(bue, true, [[1, 0]]); await come(); assert.equal(art.has(bue[0], [1, 0]), false);
  art.draws(bue, true, [[1, 0]], true); assert.equal(art.has(bue[0], [1, 0]), true); assert.equal(wears('bue', 1), false); assert.equal(art.ready(), true);
  // he goes on without his model, and his clothes are here before his picture
  t.mock.restoreAll(); await late.ask('dyed'); art.draws([['madonna', 'madonna']], true, [[0, 1]], true); await come('madonna.webp'); await come(); assert.equal(art.has(['madonna', 'madonna'], [0, 1]), true); assert.equal(wears('madonna', 1), true, 'two of the same are not one');
  art.draws([['giuseppe', 'asinello']], true, [[0, 0]], true); await come(); assert.equal(art.has(['giuseppe', 'asinello'], [0, 0]), true, 'and who is as he came has no clothes to wait for');
}));
test('somebody else is met while the coat is being made: the copies of it are those of his blows', () => painter(async ({ come }) => {
  const art = createArt(), of = (id) => ROSTER[id].skin.fx + FLASH_ALPHA; art.draws([['bue', 'gesu']], true, [[1, 0]]); const coming = come(); art.draws([['bue', 'madonna']], true, [[1, 0]]); await coming; await come();
  const made = [...art.get('bue', 1).coats[1].tints.keys()]; assert.deepEqual(['bue', 'madonna', 'gesu'].map((id) => made.includes(of(id))), [true, true, false]);
}));
test('what dyes the coils of la Madonna does not come: they stay as they were painted, it is asked for once in a match, and in the next one they are of her set', async (t) => {
  let away = true; const img = { complete: true, naturalWidth: 4, naturalHeight: 4 }, cv = {}, turn = () => new Promise((go) => { setImmediate(go); }), match = () => { const s = { fighters: [{ charId: 'madonna' }, { charId: 'babbo' }] }; wear(s, [2, 0]); return s; };
  const asks = t.mock.method(late, 'ask', async () => { if (away) throw new Error('away'); return { coilsOf: async () => cv }; }), one = match(), two = match();
  for (let i = 0; i < 3; i++) { assert.equal(tailOf(img, one, 0), img); await turn(); } assert.equal(asks.mock.callCount(), 1);
  away = false; assert.equal(tailOf(img, one, 0), img); await turn(); assert.equal(asks.mock.callCount(), 1, 'not in that one'); assert.equal(tailOf(img, two, 0), img); await turn(); assert.equal(tailOf(img, two, 0), cv); assert.equal(tailOf(img, match(), 0), cv);
  assert.equal(asks.mock.callCount(), 2); assert.equal(tailOf(img, two, 1), img, 'who is as he came'); settle(two, () => false); assert.equal(tailOf(img, two, 0), img, 'she goes without her clothes: the coils are of the body she has');
});
test('a coat that nobody wants any more when it is done is not put on; one that is being made is not begun twice', () => painter(async ({ come }) => {
  const art = createArt(); art.draws([['bue', 'gesu']], true, [[1, 0]]); const was = art.count(), coming = come(); art.draws([['bue', 'gesu']], true, [[1, 0]]); art.draws([['bue', 'gesu']], true, [[3, 0]]); await coming; await come();
  assert.deepEqual([1, 3].map((set) => !!art.get('bue', set)), [false, true]); assert.ok(art.count() > was); assert.equal(art.ready(), true);
}));
