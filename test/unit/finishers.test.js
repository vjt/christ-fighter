import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { createFinishers } from '../../src/render/finishers.js';
import { BARS_END, createComboTracker, drawHud } from '../../src/render/hud.js';
import { createMotion } from '../../src/render/motion.js';
import { castOf } from '../../src/render/figures/cast.js';
import { colorOf } from '../../src/render/palette.js';
import { computeView } from '../../src/render/view.js';
import { ATLAS } from '../../src/data/atlas/index.js';
import { getChar } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';
import { newFight, place, tap } from '../helpers/sim.js';
import '../../src/render/dyes.js'; // what the second of two of the same wears
import '../../src/render/own/index.js'; // his poses, and his balloon
import { strictContext } from '../helpers/strict.js';

// A canvas that writes down what it is asked: the calls, and what is set.
function paper() {
  const said = [], grad = { addColorStop() {} };
  const ctx = new Proxy({ canvas: { width: 568, height: 320 }, measureText: (text) => ({ width: 10 * text.length }) }, { get: (t, k) => (k in t ? t[k] : (...a) => { said.push([k, ...a]); return k.startsWith('create') ? grad : undefined; }), set: (t, k, v) => { said.push([k, v]); return true; } });
  return { ctx, said, all: (k) => said.filter(([name]) => name === k).map(([, ...a]) => a) };
}
const pictures = []; // the pictures that were asked for: `file`, and whether it is here
let arrive = true;   // a picture is here as soon as it is asked for
class Picture { constructor() { this.naturalWidth = arrive ? 1 : 0; pictures.push(this); } set src(url) { this.file = url.replace(/^.*\/(?=assets\/)/, ''); } }
globalThis.Image = Picture;
globalThis.document = { createElement: () => { const { ctx, said } = paper(); return { getContext: () => ctx, said }; } };

const VIEW = computeView(568, 320), EDGE = [-VIEW.offX / VIEW.scale, (568 - VIEW.offX) / VIEW.scale]; // a telephone, and what it shows of the stage
// Where the ends of his bones are as he is drawn, turned about the middle of his body, in units of the stage; and how far the farthest of them is from a point.
const endsOf = ({ f, size, bones }) => bones.flatMap((b) => [[b.x1, b.y1], [b.x2, b.y2]]).map(([x, y]) => { const a = f.turn || 0, up = y - 100 * size; return [f.x + f.facing * (x * Math.cos(a) + up * Math.sin(a)), f.y + 100 * size + up * Math.cos(a) - x * Math.sin(a)]; });
const reach = ({ at }, x, y) => Math.max(...at.map((p) => Math.hypot(p[0] - x, p[1] - y)));
// One frame of a finisher through the door: who is drawn and how, the pictures of the sheet of its scene that are put before the bodies (by where each begins in the sheet), those it has
// from the paintings of the supers (`lent`), what is written; and of what is put under the bodies: the pictures of the sheet (`under`) and how many lights (`lit`).
function frame(door, motion, s) {
  const back = paper(), front = paper();
  door.behind(back.ctx, VIEW, s);
  const actors = door.cast(s, s.fighters), cast = castOf(s, actors, actors.map((f) => motion.pose(s, f, getChar(f.charId), {})), {});
  door.over(front.ctx, VIEW, s, cast, VIEW);
  const drawn = front.all('drawImage'), mine = ([img]) => img instanceof Picture && img.file.startsWith('assets/finishers/'), lent = ([img]) => img instanceof Picture && !mine([img]);
  const sheet = drawn.filter(mine).map(([, sx, , sw, sh, dx, dy, dw, dh]) => ({ sx, sw, sh, dx, dy, dw, dh }));
  const top = (c) => c.f.y + Math.max(...c.bones.map((b) => Math.max(b.y1, b.y2))); // the highest point of his bones over the floor
  return { phase: s.phase, p: s.phaseTicks, same: actors === s.fighters, who: actors.map(({ idx, x, y, facing, action, moveId, actionTick, hidden, waits, front, turn, scale, twin, pressed, carisma }, i) => ({ idx, x, y, facing, action, moveId, actionTick, hidden: !!hidden, waits: !!waits, front: !!front, turn: turn || 0, scale: scale ?? 1, twin: twin ?? null, at: endsOf(cast[i]), pressed: pressed ? [...pressed] : null, red: carisma?.on > 0, top: top(cast[i]), neck: cast[i].bones.find((b) => b.id === 'head').y1, head: cast[i].bones.find((b) => b.id === 'head') })),
    sheet, under: back.all('drawImage').filter(mine).map(([, sx]) => sx), lit: back.all('drawImage').filter(([img]) => !(img instanceof Picture)).length, lent: drawn.filter(lent).map(([img, sx, , , , dx, dy, dw, dh]) => ({ file: img.file, sx, dx, dy, dw, dh })), other: drawn.filter(([img]) => !(img instanceof Picture)).length, texts: front.all('fillText').map(([text]) => text), asked: back.said.length + front.said.length, said: front.said, back: back.said };
}
// The last blow of a match and its finisher, a frame a tick. `hits`: the beats that are tapped, the others pass; `skips`: he sees nothing of the last picture, only what is left of it;
// `late`: ticks each tap comes after its time; `comes`: the tick of the finisher at which the pictures of the scenes come, `never`: they do not; `door`: one that has seen other matches; `second`: it is the second of the two who wins, from the right.
async function play(chars, { hits = 3, calm = false, skips = false, more = 30, from: [first, other] = [620, 710], late = [0, 0, 0], comes = null, never = false, door = null, second = false, solid = false } = {}) {
  const s = place(newFight({ chars }), first, other), w = second ? 1 : 0, l = s.fighters[1 - w]; s.wins[w] = 1; l.hp = 5; if (l.carisma) l.carisma.used = true;
  const motion = createMotion(), bled = [], stomps = [], seen = [], hud = new Set(), mine = pictures.length; arrive = comes === null && !never;
  door ??= createFinishers({ calm: () => calm, solid: () => solid, stomp: (state, amp, ticks, wait = 0) => stomps.push([state.tick + wait, amp, ticks]) });
  const things = { bleed: (state, at, wait) => bled.push({ at: state.tick + wait, ...at }) };
  door.behind(paper().ctx, VIEW, s); arrive = true; // the first frame of the match: its pictures are asked for
  for (let i = 0; i < 1500 && !(s.phase === 'matchEnd' && s.phaseTicks >= more); i++) {
    const due = s.phase === 'finish' && s.finish.beat < hits && s.phaseTicks === RULES.FINISH_BEATS[s.finish.beat] + late[s.finish.beat] - 1;
    const key = due || s.phase === 'fight' ? IN.HEAVY : 0; tap(s, second ? 0 : key, second ? key : 0);
    for (const e of s.events) door.note(e, s, things);
    if (!s.finish) continue;
    if (s.phase === 'finish' && s.phaseTicks === comes) for (const picture of pictures.slice(mine)) picture.naturalWidth = 1;
    if (!skips || s.phase !== 'fatality') seen.push(frame(door, motion, s));
    const words = paper(); drawHud(words.ctx, VIEW, s, createComboTracker(), Infinity); for (const [text] of words.all('fillText')) hud.add(text);
  }
  assert.equal(s.phase, 'matchEnd'); assert.equal(!!s.result.fatality, hits === 3); assert.equal(s.result.winner, w);
  return { s, seen, bled, stomps, hud, door, last: frame(door, motion, s), at: (phase, p) => seen.find((f) => f.phase === phase && f.p === p), from: (phase, p) => seen.filter((f) => f.phase === phase && f.p >= p) };
}
const BOX = 0, PAPER = 302, PARCEL = 559, BOW = 781, TAG = 903, SIGN = 0, FEZ = 257, PYRAMID = 374, CABBAGE = 0, BELL = 117, FAR = 0, NEAR = 302, SHEPHERD = 604, WARDROBE = 0, OPEN = 182, DOOR = 364, SCREW = 585, CURLS = [435, 485, 535], TABLE = 0, BILL = 377; // where each thing begins in its sheet
const has = (f, sx) => f.sheet.some((pic) => pic.sx === sx), of = (f, sx) => f.sheet.find((pic) => pic.sx === sx);
// Where a thing of the sheet is on the head of `i`, by the point of it that it turns about: rig units from his neck `up` the bone of his head and `ahead` of it; how far it is
// turned from the bone, toward his front (`hangs`); how wide it is, which way it looks, and where that point is on the paper, from its top.
function wornOf(f, i, sx) {
  const at = f.said.findIndex(([k, , x]) => k === 'drawImage' && x === sx), before = f.said.slice(0, at), last = (name) => before.findLast(([k]) => k === name);
  const [, px, py] = last('translate'), [, turn] = last('rotate'), [, flip] = last('scale'), w = f.who[i], { x1, y1, x2, y2 } = w.head, long = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / long, uy = (y2 - y1) / long;
  const dx = ((px - VIEW.offX) / VIEW.scale - w.x) * w.facing - x1, dy = STAGE.FLOOR_Y - (py - VIEW.offY) / VIEW.scale - w.y - y1, size = getChar('asinello').stats.h / 200;
  return { up: (dx * ux + dy * uy) / size, ahead: (dx * uy - dy * ux) / size, hangs: turn * w.facing - Math.atan2(ux, uy), wide: of(f, sx).dw / VIEW.scale / size, flip, py, bone: long / size };
}
const HEAD = ATLAS.asinello.pieces.head, SKULL = { over: (HEAD.w - HEAD.ax - HEAD.len) / ATLAS.asinello.unit, across: HEAD.h / ATLAS.asinello.unit }; // of his painted head: rig units of it past the end of its bone, where his eye is; and from his nape to his nose

test('the pictures of the scenes of the two of a match are asked for at its first tick, once; each sheet is there, and small', async () => {
  const door = createFinishers(), from = pictures.length, asked = () => pictures.slice(from).map((picture) => picture.file), ctx = () => paper().ctx;
  const a = createMatch({ chars: ['babbo', 'asinello'] });
  door.behind(ctx(), VIEW, a); door.cast(a, a.fighters); assert.deepEqual(asked(), [], 'it stands behind a menu'); tap(a);
  door.behind(ctx(), VIEW, a); door.behind(ctx(), VIEW, a); door.cast(a, a.fighters);
  assert.deepEqual(asked(), ['assets/finishers/pacco-regalo.webp', 'assets/finishers/fuga-egitto.webp'], 'through urlOf');
  door.behind(ctx(), VIEW, newFight({ chars: ['asinello', 'babbo'] })); assert.equal(asked().length, 2, 'another match of the same two');
  door.behind(ctx(), VIEW, newFight({ chars: ['giuseppe', 'gesu'] })); assert.deepEqual(asked().slice(2), ['assets/finishers/ultima-cena.webp'], 'what Gesù does to him; In Croce is not one of these');
  for (const first of ['bue', 'madonna', 'giuseppe', 'gesu', 'germano', 'mario', 'margherita', 'padrepio']) door.behind(ctx(), VIEW, newFight({ chars: [first, 'babbo'] })); // the others, each with its own
  createFinishers({ solid: () => true }).behind(ctx(), VIEW, newFight({ chars: ['madonna', 'babbo'] })); // and her own in 3D
  for (const file of asked()) { const { size } = fs.statSync(file); assert.ok(size > 5000 && size < 60000, `${file}: ${size} bytes`); }
  assert.deepEqual(fs.readdirSync('assets/finishers').map((name) => `assets/finishers/${name}`).filter((file) => !asked().includes(file)), [], 'and no sheet is there for nobody');
});

test('La Conversione has the coils of the skin she has: the sheet of a match in 3D is asked for in it, the painted one in a painted match, never both; when the chip is taken away the other one is', async () => {
  let solid = true; const door = createFinishers({ solid: () => solid }), from = pictures.length, asked = () => pictures.slice(from).map(({ file }) => file.replace(/^.*\//, '')), ctx = () => paper().ctx, match = () => newFight({ chars: ['madonna', 'giuseppe'] });
  const s = match(); for (let i = 0; i < 3; i++) door.behind(ctx(), VIEW, s); assert.deepEqual(asked(), ['conversione-3d.webp', 'regola-arte.webp'], 'the scenes that show none of a body have one sheet');
  solid = false; for (let i = 0; i < 3; i++) door.behind(ctx(), VIEW, s); assert.deepEqual(asked().slice(2), ['conversione.webp'], 'in the middle of a match');
  solid = true; door.behind(ctx(), VIEW, match()); solid = false; door.behind(ctx(), VIEW, match()); assert.equal(asked().length, 3, 'each once');
  const seen = async (way) => { const since = pictures.length, { at } = await play(['madonna', 'babbo'], { solid: way }); return { files: pictures.slice(since).map(({ file }) => file).filter((file) => file.includes('conversione')), at }; };
  const [model, paint] = [await seen(true), await seen(false)]; assert.deepEqual([model.files, paint.files], [['assets/finishers/conversione-3d.webp'], ['assets/finishers/conversione.webp']]);
  for (const [phase, p] of [['finish', 120], ['fatality', 20], ['fatality', 50]]) { const [a, b] = [model.at(phase, p), paint.at(phase, p)]; assert.ok(a.sheet.length > 0, `${phase} ${p}`); assert.deepEqual([a.sheet, a.under], [b.sheet, b.under], `${phase} ${p}: the same picture of the other skin`); }
});

test('a scene whose pictures are not here when its finisher begins: the finisher goes on as the game makes it, words included, and nothing breaks', async () => {
  for (const hits of [3, 1]) {
    const { seen, hud, bled, s } = await play(['babbo', 'gesu'], { never: true, hits });
    assert.ok(seen.length > 250 && seen.every((f) => f.same && f.asked === 0), 'the two as they are, and nothing of a scene');
    assert.deepEqual(bled, []);
    const words = T.fatalities.pacco_regalo;
    assert.ok(hud.has(T.finishIt) && hud.has(words.beats[0])); assert.equal(hud.has(words.beats[2]) && hud.has(words.name), hits === 3); assert.equal(hud.has(T.finishFail), hits !== 3);
    assert.equal(s.fighters[1].action, hits === 3 ? 'finished' : 'ko');
  }
  // they come when the finisher has begun: at its second tick, after the first beat, before the last
  for (const comes of [1, 120, 200]) {
    const first = await play(['babbo', 'gesu'], { comes });
    assert.ok(first.seen.length > 250 && first.seen.every((f) => f.same && f.asked === 0), `at ${comes}: this one stays as it began`); assert.deepEqual(first.bled, []);
    const next = await play(['babbo', 'gesu'], { door: first.door }); assert.ok(has(next.last, PARCEL) && next.last.who[1].hidden, 'and the scene is there for the next');
  }
});

test('Pacco Regalo: the box, the paper and the bow, each seen when its word is said, and he is smaller in each', async () => {
  const { seen, bled, at, from, last, s } = await play(['babbo', 'gesu']), tapped = RULES.FINISH_BEATS, loser = (f) => f.who[1], winner = (f) => f.who[0]; // a tap is good at the tick of its beat
  assert.ok(seen.filter((f) => f.phase === 'finish' && f.p < tapped[0]).every((f) => f.sheet.length === 0 && !loser(f).hidden && winner(f).waits), 'before the first tap: the two, and he waits');
  // SCATOLA!
  const falls = from('finish', tapped[0]).slice(0, 7), lands = at('finish', tapped[0] + 7);
  assert.ok(falls.every((f) => has(f, BOX) && !loser(f).hidden), 'it comes down over him');
  assert.ok(lands.who[1].hidden && has(lands, BOX) && lands.other === 2, 'it is over him: he is not drawn any more; dust at its sides');
  assert.deepEqual(bled.map(({ x, y, dir }) => [Math.sign(x - s.fighters[1].x), y > 0, dir]), [[-1, true, -1], [1, true, 1]], 'a little blood from under it, at both sides'); assert.equal(bled[0].at, bled[1].at);
  const wide = (f, sx) => of(f, sx).dw, box = wide(at('finish', tapped[1] - 1), BOX);
  assert.ok(box < wide(lands, BOX) * 0.8 && box > 80 * VIEW.scale, 'he is pushed down in it');
  // CARTA!
  const wraps = from('finish', tapped[1]).slice(0, 10).map((f) => of(f, PAPER)?.sw ?? 0);
  assert.ok(wraps.every((sw, i) => i === 0 || sw > wraps[i - 1]) && wraps.at(-1) < 255, `the paper goes round the box: ${wraps}`);
  const paper1 = at('finish', tapped[2] - 1); assert.ok(has(paper1, PAPER) && !has(paper1, BOX) && of(paper1, PAPER).sw === 255 && wide(paper1, PAPER) < box);
  // FIOCCO!
  assert.ok(from('fatality', 0).slice(0, 6).every((f) => has(f, BOW) && has(f, PAPER)), 'the bow comes down');
  const tied = at('fatality', 30); assert.ok(has(tied, PARCEL) && !has(tied, PAPER) && !has(tied, BOW) && wide(tied, PARCEL) < wide(paper1, PAPER), 'tied');
  assert.ok(seen.filter((f) => f.phase !== 'finish' || f.p >= tapped[0] + 7).every((f) => loser(f).hidden), 'he is in it to the end');
  // the courier: his moment alone, then he turns his back on it and goes
  const moment = from('fatality', 0).filter((f) => f.p < 45); assert.ok(moment.every((f) => !has(f, TAG) && !winner(f).waits && winner(f).action === 'idle' && winner(f).x === s.fighters[0].x), 'his arms up, and nothing over him');
  const goes = from('fatality', 45).map((f) => winner(f).x), away = Math.sign(s.fighters[0].x - s.fighters[1].x);
  assert.ok(goes.every((x, i) => i === 0 || (x - goes[i - 1]) * away > 0) && winner(at('fatality', 60)).action === 'walkF' && winner(at('fatality', 60)).facing === away, 'he goes');
  // the label, when he is on his way: over the parcel and not over him
  assert.ok(!has(at('fatality', 57), TAG) && has(at('fatality', 58), TAG));
  const read = from('fatality', 63).filter((f) => f.p < 118); assert.ok(read.length === 55 && read.every((f) => has(f, TAG) && f.texts.join(' ') === T.fatalities.pacco_regalo.label), 'three words: it is read for 55 ticks');
  const letters = Math.max(...read[0].said.filter(([k]) => k === 'font').map(([, font]) => parseFloat(font.split(' ')[1])));
  assert.ok(letters >= 28, `on a telephone 568 wide its letters are ${letters} pixels high`);
  const middle = (f) => f.said.find(([k], i) => k === 'translate' && f.said[i + 1][0] === 'rotate')[1], long = (521 / 1.25) * VIEW.scale, onScreen = (x) => VIEW.offX + x * VIEW.scale;
  for (const f of read) assert.ok(Math.abs(middle(f) - onScreen(winner(f).x)) > long / 2 && Math.abs(middle(f) - onScreen(s.fighters[1].x)) < long / 2 && middle(f) - long / 2 >= 0 && middle(f) + long / 2 <= 568, `tick ${f.p}: ${middle(f)}`);
  assert.ok(has(last, TAG) && has(last, PARCEL), 'and it stays on the parcel');
});

test('Pacco Regalo: who skips the last picture finds the same end; a beat that is missed leaves the stage clean; less motion, nothing swings', async () => {
  const watched = await play(['babbo', 'gesu']), skipped = await play(['babbo', 'gesu'], { skips: true });
  assert.deepEqual(skipped.last.sheet, watched.last.sheet); assert.deepEqual(skipped.last.texts, watched.last.texts); assert.deepEqual(skipped.last.who, watched.last.who);
  for (const hits of [1, 2]) {
    const { from, at, s } = await play(['babbo', 'gesu'], { hits });
    assert.ok(at('finishFail', 0).sheet.length === 1 && !at('finishFail', 0).who[1].hidden, 'what he was in goes, and he is there again');
    assert.ok(from('finishFail', 16).concat(from('matchEnd', 0)).every((f) => f.asked === 0 && f.who.every((w, i) => !w.hidden && w.x === s.fighters[i].x && w.action === s.fighters[i].action)), 'nothing is left');
  }
  const calm = await play(['babbo', 'gesu'], { calm: true }), lively = await play(['babbo', 'gesu']);
  const squeeze = ({ at }) => { const pic = of(at('finish', RULES.FINISH_BEATS[0] + 8), BOX); return pic.dw / pic.dh; }; // a tick after it has landed
  assert.ok(Math.abs(squeeze(calm) - 300 / 325) < 1e-6 && Math.abs(squeeze(lively) - 300 / 325) > 0.01, 'the box does not swing as it lands');
  assert.deepEqual(calm.last.sheet, lively.last.sheet);
});

test('Fuga in Egitto: the kick, the bray and the sign, the run; the stable is empty, and he comes back by the other side with a fez', async () => {
  const { seen, at, from, last, s } = await play(['asinello', 'babbo']), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, loser = (f) => f.who[1], winner = (f) => f.who[0];
  const side = Math.sign(l.x - w.x), home = l.x - side * 110, high = getChar('asinello').stats.h;
  assert.ok(winner(at('finish', 20)).action === 'walkF' && winner(at('finish', 45)).x === home && winner(at('finish', 45)).facing === side && winner(at('finish', 45)).waits, 'he goes to where he kicks from');
  // CALCIONE!
  const kick = at('finish', tapped[0] + 5); assert.deepEqual([winner(kick).action, winner(kick).moveId, winner(kick).actionTick], ['attack', 'doppio', 5]);
  const flies = from('finish', tapped[0] + 9).slice(0, 27).map(loser), body = getChar('babbo').stats, half = body.h / 2, mids = flies.map((f) => f.y + half), over = winner(at('finish', tapped[1] - 1)).top; // the middle of his body, which he turns about; the ears of who kicks
  const tops = flies.map((f, k) => mids[k] + half * Math.abs(Math.cos(f.turn)) + (body.w / 2) * Math.abs(Math.sin(f.turn))), room = STAGE.FLOOR_Y - BARS_END;
  assert.ok(flies.every((f) => f.action === 'hitstun' && f.front && f.y >= 0) && Math.max(...mids) > over + 40 && Math.max(...tops) <= room && Math.max(...tops) > room - 20, `the other goes up, his middle over the ears, and all of him under the bars: ${Math.max(...mids)}, ${over}, ${Math.max(...tops)}`);
  assert.ok(flies.every((f, k) => k === 0 || f.turn <= flies[k - 1].turn) && flies[0].turn === 0 && Math.abs(flies[26].turn + 2.5 * Math.PI) < 1e-9, 'he turns over once, backwards, and a quarter more');
  assert.ok(mids.every((m, k) => k === 0 || Math.abs(m - mids[k - 1]) < 30), `nothing of him jumps from a tick to the next: ${mids.map(Math.round)}`);
  const packed = loser(at('finish', tapped[1] - 1)); assert.deepEqual([packed.action, Math.round(packed.y + half), Math.abs(packed.x - home) < 20, packed.hidden, packed.front, packed.turn], ['hitstun', 0.6 * high, true, false, true, -2.5 * Math.PI], 'and lies across his back, in front of him, under his head');
  // RAGLIO!
  const bray = at('finish', tapped[1] + 20); assert.deepEqual([winner(bray).moveId, winner(bray).actionTick], ['raglio', 20]); assert.equal(bray.other, 3, 'three waves from his mouth');
  const rises = from('finish', tapped[1] + 7).slice(0, 11).map((f) => of(f, SIGN)?.sh ?? 0);
  assert.ok(rises.every((sh, i) => i === 0 || sh > rises[i - 1]) && rises[0] > 0, `the sign comes out of the floor: ${rises}`);
  const up = at('finish', tapped[2] - 1); assert.ok(of(up, SIGN).sh === 357 && up.texts.join() === T.fatalities.fuga_egitto.sign && !at('finish', tapped[1] + 7).texts.length);
  // SI PARTE!
  const runs = from('fatality', 0).slice(0, 40); assert.ok(runs.every((f) => winner(f).moveId === 'ihoh' && loser(f).front && loser(f).turn === -2.5 * Math.PI && Math.abs(loser(f).x - winner(f).x + side * 8) < 1e-6), 'with him on his back');
  assert.ok(runs.every((f, i) => i === 0 || (winner(f).x - winner(runs[i - 1]).x) * side >= 0) && (winner(runs[39]).x - home) * side > 700, 'off, the way the sign says');
  const inPicture = ({ x, hidden }) => !hidden && x > EDGE[0] - 60 && x < EDGE[1] + 60, empty = from('fatality', 0).filter((f) => !f.who.some(inPicture));
  assert.ok(empty.length >= 40 && empty.every((f, i) => i === 0 || f.p === empty[i - 1].p + 1) && empty.every((f) => has(f, SIGN)), `the stable is empty for ${empty.length} ticks, but for the sign`);
  // and back
  const back = from('fatality', empty.at(-1).p + 1);
  assert.ok(back.every((f) => loser(f).hidden) && (winner(back[0]).x - (side > 0 ? EDGE[0] : EDGE[1])) * side < 0 && winner(back[0]).action === 'walkF' && winner(back[0]).facing === side, 'alone, by the other side');
  assert.ok(back.every((f) => has(f, FEZ) && has(f, PYRAMID)), 'a fez on his head, a pyramid in his teeth');
  for (const f of back) {
    const fez = wornOf(f, 0, FEZ), past = fez.up - fez.bone, near = (a, b) => Math.abs(a - b) < 1e-6;
    assert.ok(past > 3 && past < SKULL.over - 3 && near(fez.ahead, 0), `tick ${f.p}: its opening is on his forehead, past the end of the bone and so over his eye, and on his head: ${past} of ${SKULL.over}`);
    assert.ok(fez.wide < 0.8 * SKULL.across && near(fez.hangs, -0.2) && fez.flip === side, `tick ${f.p}: narrower than his head, pushed back, its tassel behind him: ${fez.wide}, ${fez.hangs}`);
    // the pyramid: the corner he holds it by is where his mouth is, under his eye and ahead of it, and all the rest is ahead of that
    const held = wornOf(f, 0, PYRAMID);
    assert.ok(held.up > 0 && held.up < fez.bone / 2 && held.ahead > 10 && held.ahead < SKULL.across && held.flip === side && near(held.hangs, 0.3), `tick ${f.p}: ${held.up}, ${held.ahead}, ${held.hangs}`);
  }
  assert.deepEqual([winner(last).action, inPicture(winner(last)), has(last, FEZ), has(last, PYRAMID), has(last, SIGN), loser(last).hidden], ['idle', true, true, true, true, true], 'and there he stands');
  assert.ok(seen.every((f) => f.who.every(({ y }) => y >= 0)), 'nobody goes under the floor here: the 3D is not told of it');
});

test('Fuga in Egitto: who skips the last picture finds the same end; a beat that is missed leaves the stage clean', async () => {
  const watched = await play(['asinello', 'babbo']), skipped = await play(['asinello', 'babbo'], { skips: true });
  assert.deepEqual(skipped.last.sheet, watched.last.sheet); assert.deepEqual(skipped.last.texts, watched.last.texts); assert.deepEqual(skipped.last.who, watched.last.who);
  for (const hits of [1, 2]) {
    const { from, at, s } = await play(['asinello', 'babbo'], { hits }), [w, l] = s.fighters, home = l.x - Math.sign(l.x - w.x) * 110;
    assert.equal(at('finishFail', 0).who[1].y, 0.6 * getChar('asinello').stats.h, 'he was on his back'); assert.ok(from('finishFail', 0).every((f) => f.who[1].turn === 0 && !f.who[1].front));
    const left = from('finishFail', 12).concat(from('matchEnd', 0));
    assert.ok(left.every((f) => f.who[1].x === l.x && f.who[1].y === 0 && f.who[1].action === 'ko' && !f.who[1].hidden && f.who[0].x === home && f.who[0].action === 'idle'), 'he is on the floor where the game has him, and the other stands where he kicked from');
    assert.ok(left.every((f) => f.asked === 0), 'and the sign has gone back into the floor');
  }
});

test('Il Buon Seminatore: up and gone, the furrow, down into it to his neck; the stamp, the row of cabbages with his head among them, the bell', async () => {
  const { at, from, last, s, bled } = await play(['bue', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, loser = (f) => f.who[1], winner = (f) => f.who[0];
  const side = Math.sign(l.x - w.x), spot = l.x, home = spot - side * 110, start = home - side * 120, far = spot + side * 130, stand = start - side * 40, long = 130 + 110 + 120 + 20;
  const clods = (f) => f.lent.filter((pic) => pic.file === 'assets/supers/clods.webp').length, cabbages = (f) => f.sheet.filter((pic) => pic.sx === CABBAGE).map((pic) => Math.round((pic.dx + pic.dw / 2 - VIEW.offX) / VIEW.scale));
  const furrow = (f) => { const i = f.said.findIndex(([k, v]) => k === 'fillStyle' && v === '#1d120a'), rect = i < 0 ? null : f.said.slice(i).find(([k]) => k === 'fillRect'); return rect ? Math.round(rect[3] / VIEW.scale) : 0; }; // units of it that are open
  assert.ok(winner(at('finish', 45)).x === home && winner(at('finish', 45)).waits, 'he comes to where he tosses from');
  // IN ARIA!
  const toss = at('finish', tapped[0] + 5); assert.deepEqual([winner(toss).action, winner(toss).moveId, winner(toss).actionTick], ['attack', 'scornata', 5]);
  assert.deepEqual(bled.map(({ x, dir }) => [x, dir]), [[spot, side]], 'a little blood, once: the horns');
  const ups = from('finish', tapped[0] + 7).slice(0, 23).map(loser);
  assert.ok(ups.every((f, k) => f.y === 45 * k && f.turn === -0.5 * k && f.front && !f.hidden && f.action === 'hitstun' && f.x === spot), 'straight up, and he turns over as he goes');
  assert.ok(ups[10].y > 440 && from('finish', tapped[0] + 30).every((f) => loser(f).hidden), 'over the top of the screen, and gone');
  const back = winner(at('finish', tapped[0] + 55)); assert.deepEqual([back.action, back.x, back.facing], ['walkB', home - side * 60, side], 'Il Bue steps back for a run');
  const ready = at('finish', tapped[1] - 1); assert.ok(winner(ready).x === start && winner(ready).action !== 'walkB' && furrow(ready) === 0 && clods(ready) === 0);
  // IL SOLCO!
  const run = at('finish', tapped[1] + 23); assert.deepEqual([winner(run).action, winner(run).moveId, winner(run).actionTick, winner(run).x], ['attack', 'aratura', 23, start + (far - start) / 2]);
  assert.ok(furrow(run) === long / 2 && clods(run) > 5 && run.other === 2, `the furrow opens behind him, heaps beside it, clods and dust at his hooves: ${furrow(run)}, ${clods(run)}`);
  const walks = winner(at('finish', tapped[1] + 60)); assert.deepEqual([walks.action, walks.facing, walks.x], ['walkF', -side, far - side * 7 * 22], 'and he walks back along it');
  const open = at('finish', tapped[2] - 1); assert.ok(furrow(open) === long && clods(open) === 10 && (winner(open).x - spot) * side < -60, 'it is open under where the other will come down, and Il Bue is out of the way');
  // PIANTATO!
  const falls = loser(at('fatality', 5)); assert.deepEqual([falls.y, falls.turn, falls.hidden, falls.action, falls.x], [620 - 60 * 5, 0, false, 'hitstun', spot], 'he comes down on his feet');
  const planted = from('fatality', 13).map(loser); assert.ok(loser(at('fatality', 12)).y === 620 - 60 * 12 && planted.every((f) => f.y < -130 && f.y > -180 && f.front && f.action === 'finished' && f.turn === 0), 'into the furrow');
  const rest = loser(at('fatality', 36)); assert.ok(Math.abs(rest.y + rest.neck - 14) < 2 && rest.top > 30 && rest.top < 70, `up to his neck: ${rest.y}, ${rest.neck}, ${rest.top}`);
  assert.ok(from('fatality', 13).every((f) => clods(f) >= 5) && at('fatality', 14).other >= 2, 'earth all round his neck, and dust: he is planted, not sawn');
  // CHI SEMINA RACCOGLIE!
  const stamp = winner(at('fatality', 30)); assert.deepEqual([stamp.action, stamp.moveId, stamp.actionTick, stamp.x, stamp.facing], ['attack', 'zoccolata', 10, stand, side], 'back where the furrow began, he stamps');
  assert.equal(furrow(at('fatality', 38)), long); assert.equal(furrow(at('fatality', 48)), long - 140, 'the furrow closes from his hoof'); assert.equal(furrow(at('fatality', 66)), 0);
  const row = [-3, -2, -1, 1, 2].map((n) => spot + side * n * 62), grows = from('fatality', 0).map((f) => cabbages(f).length);
  assert.deepEqual(cabbages(at('fatality', 41)), []); assert.deepEqual(cabbages(at('fatality', 80)), row, 'a row of cabbages where the furrow was, and his place in it is free');
  assert.ok(grows.every((n, k) => k === 0 || n >= grows[k - 1]) && cabbages(at('fatality', 50)).length === 2, 'one after the other, as the furrow closes');
  assert.ok(!has(at('fatality', 85), BELL) && has(at('fatality', 86), BELL), 'the bell');
  const rings = from('fatality', 90).filter((f) => f.p < 145); assert.ok(rings.length === 55 && rings.every((f) => f.texts.join() === T.fatalities.seminatore.bell) && at('fatality', 89).texts.length === 0 && at('fatality', 145).texts.length === 0);
  const letters = parseFloat(rings[10].said.find(([k]) => k === 'font')[1].split(' ')[1]); assert.ok(letters >= 28, `on a telephone 568 wide its letters are ${letters} pixels high`);
  // what is left
  assert.deepEqual([winner(last).x, winner(last).facing, winner(last).action, winner(last).waits], [stand, side, 'idle', false]); assert.deepEqual(cabbages(last), row); assert.ok(has(last, BELL) && last.texts.length === 0 && loser(last).y < -130);
  for (const [p, looks] of [[20, 1], [45, -1], [60, 1], [80, 1], [95, -1], [107, -1], [125, 1]]) assert.equal(loser(at('matchEnd', p)).facing, looks * l.facing, `the cabbage with the hat looks round, once at 40 and twice at 90: ${p}`);
  // each to his own neck
  for (const other of ['madonna', 'gesu', 'asinello']) { const end = (await play(['bue', other])).last.who[1]; assert.ok(Math.abs(end.y + end.neck - 14) < 2 && end.top > 25 && end.top < 70, `${other}: ${end.y}, ${end.neck}, ${end.top}`); }
});

test('Il Buon Seminatore: who skips the last picture finds the same end; a beat that is missed leaves the stage clean; less motion, nothing swings', async () => {
  const whole = await play(['bue', 'babbo']), skipped = await play(['bue', 'babbo'], { skips: true });
  assert.deepEqual([skipped.last.sheet, skipped.last.lent, skipped.last.who, skipped.last.texts], [whole.last.sheet, whole.last.lent, whole.last.who, whole.last.texts]);
  for (const hits of [1, 2]) {
    const { from, last, s } = await play(['bue', 'babbo'], { hits }), down = from('finishFail', 0).map((f) => f.who[1]);
    assert.ok(down.every((f, k) => !f.hidden && f.turn === 0 && f.action === 'ko' && (k === 0 || f.y <= down[k - 1].y)) && down[0].y > 440 && down[12].y === 0, 'who was in the sky comes down, and lies');
    assert.ok(from('finishFail', 16).every((f) => f.sheet.length === 0 && f.lent.length === 0 && f.other === 0 && f.texts.length === 0), 'and nothing of the scene is left');
    assert.deepEqual([last.who[1].x, last.who[1].y, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, 0, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['bue', 'babbo'], { calm: true }), still = calm.from('fatality', 13).map((f) => f.who[1].y);
  assert.ok(still.every((y) => y === still[0]), 'he lands, and does not spring');
  assert.ok(calm.from('fatality', 86).every((f) => !f.said.some(([k, turn]) => k === 'rotate' && turn !== 0 && turn !== -0.07)), 'the bell hangs still, the word does not slam');
});

test('La Conversione: the coils to his neck, the apple and the bite, the light of blue and gold; a clay shepherd, crooked, and her finger', async () => {
  const { at, from, last, s, bled } = await play(['madonna', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, loser = (f) => f.who[1], winner = (f) => f.who[0];
  const side = Math.sign(l.x - w.x), spot = l.x, home = spot - side * 130, near = spot - side * 112, floor = VIEW.offY + STAGE.FLOOR_Y * VIEW.scale;
  const coils = (f) => f.sheet.filter((pic) => pic.sx === NEAR), apple = (f) => f.lent.find((pic) => pic.file === 'assets/supers/apple.webp'), lean = (f) => f.said.find(([k]) => k === 'rotate')?.[1];
  assert.ok(winner(at('finish', 45)).x === home && winner(at('finish', 45)).waits && at('finish', tapped[0] - 1).asked === 0, 'she comes to him, and nothing is there yet');
  // LE SPIRE!
  const spire = at('finish', tapped[0] + 5); assert.deepEqual([winner(spire).action, winner(spire).moveId, winner(spire).actionTick], ['attack', 'spire', 5]);
  assert.deepEqual([2, 5, 8, 11, 20].map((a) => coils(at('finish', tapped[0] + a)).length), [1, 2, 3, 4, 4], 'one coil after the other, from the floor');
  const shut = at('finish', tapped[0] + 20), top = Math.max(...coils(shut).map((pic) => (floor - pic.dy) / VIEW.scale)), wide = coils(shut).map((pic) => Math.round(pic.dw / VIEW.scale));
  assert.ok(top <= loser(shut).neck && top > loser(shut).neck - 32 && wide.every((v) => v === 116 + 44), `to his neck and no higher, with a little air at his sides: ${top}, ${loser(shut).neck}, ${wide}`);
  assert.deepEqual(shut.under, [FAR, FAR, FAR, FAR], 'the far half of each is under him, the near half before'); assert.ok(!loser(shut).hidden && loser(shut).action === l.action || loser(shut).action === 'dizzy');
  // LA MELA!
  const falls = [2, 6, 12].map((a) => apple(at('finish', tapped[1] + a)).dy); assert.ok(falls[0] < falls[1] && falls[1] < falls[2] && falls[0] < 0, 'the apple comes down from over the screen');
  const mouth = (floor - apple(at('finish', tapped[1] + 15)).dy - apple(at('finish', tapped[1] + 15)).dh / 2) / VIEW.scale; assert.ok(Math.abs(mouth - loser(shut).neck - 12) < 6, `before his face: ${mouth}`);
  assert.deepEqual([20, 25, 27, 40].map((a) => apple(at('finish', tapped[1] + a)).sx), [0, 0, 148, 148], 'whole, and bitten');
  assert.equal(winner(at('finish', tapped[1] + 9)).moveId, 'peccato');
  // IL MORSO!
  const turn = at('fatality', 20); assert.ok(turn.lit === 2 && turn.other >= 6 && coils(turn).length === 4 && !loser(turn).hidden, 'a light of two colours under him, the venom goes up');
  assert.ok(turn.said.filter(([k, v]) => k === 'globalCompositeOperation' && v === 'lighter').length === 0 && at('fatality', 34).said.some(([k, v]) => k === 'globalCompositeOperation' && v === 'lighter'), 'and a flash when he changes');
  // CONVERTITO!
  assert.ok(!loser(at('fatality', 33)).hidden && !has(at('fatality', 33), SHEPHERD) && loser(at('fatality', 34)).hidden && has(at('fatality', 34), SHEPHERD), 'a clay shepherd in his place');
  assert.ok(coils(at('fatality', 40)).length === 4 && coils(at('fatality', 46)).length === 0 && at('fatality', 46).under.length === 0 && at('fatality', 53).lit === 0, 'the coils open and go, and the light with them');
  assert.ok(from('fatality', 34).filter((f) => f.p < 71).every((f) => lean(f) === side * 0.2), 'crooked');
  const goes = winner(at('fatality', 57)); assert.deepEqual([goes.action, goes.x], ['walkF', home + side * 12]);
  const finger = winner(at('fatality', 69)); assert.deepEqual([finger.action, finger.moveId, finger.actionTick, finger.x], ['attack', 'L1', 3, near], 'she puts him straight with a finger');
  assert.ok(Math.abs(lean(at('fatality', 75))) < 0.2 && lean(at('fatality', 75)) !== 0 && lean(at('fatality', 120)) === 0, 'he swings, and is straight');
  const rings = from('fatality', 0).filter((f) => f.said.some(([k]) => k === 'ellipse')).map((f) => f.p); assert.deepEqual([rings[0], rings.at(-1), rings.length], [74, 88, 15], 'and her halo rings');
  assert.deepEqual(bled, []);
  // what is left, and what is still alive
  assert.deepEqual([winner(last).x, winner(last).facing, winner(last).action, winner(last).waits, loser(last).hidden], [near, side, 'idle', false, true]); assert.deepEqual(last.sheet.map((pic) => pic.sx), [SHEPHERD]);
  for (const [p, rocks] of [[20, false], [45, true], [60, false], [95, true], [108, true], [125, false]]) assert.equal(lean(at('matchEnd', p)) !== 0, rocks, `he rocks, once at 40 and twice at 90: ${p}`);
  // each has as many coils as he is tall
  for (const [other, many] of [['gesu', 7], ['bue', 5]]) {
    const end = (await play(['madonna', other], { hits: 1 })).at('finish', tapped[0] + 30), high = Math.max(...coils(end).map((pic) => (floor - pic.dy) / VIEW.scale));
    assert.ok(coils(end).length === many && high <= end.who[1].neck && high > end.who[1].neck - 32, `${other}: ${coils(end).length}, ${high}, ${end.who[1].neck}`);
  }
});

test('La Conversione: who skips the last picture finds the same end; a beat that is missed leaves the stage clean; less motion, nothing sways', async () => {
  const whole = await play(['madonna', 'babbo']), skipped = await play(['madonna', 'babbo'], { skips: true });
  assert.deepEqual([skipped.last.sheet, skipped.last.lent, skipped.last.who, skipped.last.texts], [whole.last.sheet, whole.last.lent, whole.last.who, whole.last.texts]);
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['madonna', 'babbo'], { hits });
    assert.ok(at('finishFail', 3).sheet.length === 4 && at('finishFail', 3).under.length === 4 && (at('finishFail', 3).lent.length === 1) === (hits === 2), 'the coils open, the apple goes');
    assert.ok(from('finishFail', 12).every((f) => f.sheet.length === 0 && f.under.length === 0 && f.lent.length === 0 && f.other === 0 && f.lit === 0), 'and nothing of the scene is left');
    assert.deepEqual([last.who[1].x, last.who[1].hidden, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, false, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['madonna', 'babbo'], { calm: true, more: 130 }), still = calm.from('finish', RULES.FINISH_BEATS[0] + 20).map((f) => f.sheet.filter((pic) => pic.sx === NEAR).map((pic) => pic.dx).join());
  assert.ok(still.every((xs) => xs === still[0]), 'the coils do not sway');
  assert.ok(calm.from('fatality', 71).every((f) => f.said.find(([k]) => k === 'rotate')[1] === 0), 'the shepherd is straight at once, and does not rock');
  assert.deepEqual([20, 45, 95, 108, 125].map((p) => calm.at('matchEnd', p).said.some(([k]) => k === 'ellipse')), [false, true, true, true, false], 'her halo rings instead');
});

test('A Regola d\'Arte: planed twice, two doors nailed up, the last nail and the sawdust; a wardrobe with eyes, four screws left over, and a door falls off', async () => {
  const { at, from, last, s, bled } = await play(['giuseppe', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, loser = (f) => f.who[1], winner = (f) => f.who[0];
  const side = Math.sign(l.x - w.x), spot = l.x, home = spot - side * 104, count = (f, sx) => f.sheet.filter((pic) => pic.sx === sx).length, curls = (f) => CURLS.reduce((n, sx) => n + count(f, sx), 0);
  const eyes = (f) => f.said.filter(([k]) => k === 'ellipse').map(([, , , rx, ry]) => ry / rx), pose = (f) => [winner(f).action, winner(f).moveId, winner(f).actionTick];
  assert.ok(winner(at('finish', 45)).x === home && winner(at('finish', 45)).waits && at('finish', tapped[0] - 1).asked === 0, 'he comes to him, and nothing is there yet');
  // PIALLA!
  assert.deepEqual([5, 30].map((a) => pose(at('finish', tapped[0] + a))), [['attack', 'pialla', 5], ['attack', 'pialla', 6]], 'twice');
  assert.deepEqual([13, 14, 37, 38, 60].map((a) => curls(at('finish', tapped[0] + a))), [0, 3, 3, 6, 6], 'three shavings curl off at each bite of the plane');
  assert.deepEqual([13, 14, 21, 22, 38].map((a) => loser(at('finish', tapped[0] + a)).action === 'hitstun'), [false, true, true, false, true], 'and he feels each');
  assert.deepEqual(at('finish', tapped[1] - 1).said.filter(([k]) => k === 'rotate').map(([, turn]) => turn), [1, 1, 1, 1, 1, 1].map((n) => (n * Math.PI) / 2), 'they lie where they fall');
  // MARTELLA!
  assert.deepEqual([10, 30].map((a) => pose(at('finish', tapped[1] + a))), [['attack', 'martello', 10], ['attack', 'martello', 6]]);
  assert.deepEqual([8, 9, 16, 32, 33, 40, 60].map((a) => count(at('finish', tapped[1] + a), DOOR)), [0, 1, 1, 1, 2, 2, 2], 'a door stands up at each blow');
  assert.ok(at('finish', tapped[1] + 17).other === 2 && at('finish', tapped[1] + 30).other === 0 && !loser(at('finish', tapped[2] - 1)).hidden, 'a spark and dust where the nail goes in; he is behind them');
  // ULTIMO CHIODO!
  assert.deepEqual(pose(at('fatality', 10)), ['attack', 'chiodo', 10]);
  assert.ok(!loser(at('fatality', 17)).hidden && count(at('fatality', 17), DOOR) === 2 && loser(at('fatality', 18)).hidden && count(at('fatality', 18), WARDROBE) === 1 && count(at('fatality', 18), DOOR) === 0 && at('fatality', 18).other === 7, 'in the sawdust of the last nail he is a wardrobe');
  assert.ok(at('fatality', 43).other === 7 && at('fatality', 44).other === 0 && curls(at('fatality', 30)) === 6 && curls(at('fatality', 40)) === 0, 'he blows it off, and the shavings with it');
  // AVANZANO QUATTRO VITI
  assert.deepEqual([43, 50, 97, 99, 104].map((p) => eyes(at('fatality', p)).map((open) => Math.round(open * 10) / 10)), [[], [1, 1], [0.7, 0.7], [0.1, 0.1], [1, 1]], 'it opens its eyes, one in each door, and blinks');
  assert.deepEqual([49, 50, 53, 59, 79, 84, 88, 92, 96].map((p) => count(at('fatality', p), SCREW)), [0, 1, 2, 4, 4, 3, 2, 1, 0], 'four screws are left over, and he pockets them');
  assert.deepEqual([75, 76, 99, 100].map((p) => winner(at('fatality', p)).action === 'crouch'), [false, true, true, false]);
  const turns = (f) => f.said.filter(([k]) => k === 'rotate').map(([, turn]) => turn), fallen = at('fatality', 120);
  assert.ok(count(at('fatality', 107), WARDROBE) === 1 && count(at('fatality', 108), OPEN) === 1 && count(at('fatality', 108), DOOR) === 1 && turns(fallen).includes(side * Math.PI / 2) && eyes(fallen).length === 2, 'a door falls off, with its eye');
  assert.deepEqual(bled, []);
  // what is left, and what is still alive
  assert.deepEqual([winner(last).x, winner(last).action, winner(last).waits, loser(last).hidden, count(last, OPEN), count(last, DOOR), count(last, SCREW), curls(last)], [home, 'idle', false, true, 1, 1, 0, 0]);
  for (const [p, shut] of [[20, false], [44, true], [60, false], [94, true], [104, true], [125, false]]) assert.deepEqual(eyes(at('matchEnd', p)).map((open) => open < 0.9), [shut, shut], `the wardrobe blinks, once at 40 and twice at 90: ${p}`);
});

test('A Regola d\'Arte: who skips the last picture finds the same end; a beat that is missed leaves the stage clean', async () => {
  const whole = await play(['giuseppe', 'babbo']), skipped = await play(['giuseppe', 'babbo'], { skips: true });
  assert.deepEqual([skipped.last.sheet, skipped.last.who, skipped.last.said.length], [whole.last.sheet, whole.last.who, whole.last.said.length]);
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['giuseppe', 'babbo'], { hits });
    assert.equal(at('finishFail', 3).sheet.length, hits === 2 ? 8 : 6, 'the shavings go, and the doors fall away');
    assert.ok(from('finishFail', 14).every((f) => f.asked === 0), 'and nothing of the scene is left');
    assert.deepEqual([last.who[1].x, last.who[1].hidden, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, false, s.fighters[1].action, s.fighters[0].action, false]);
  }
});

test('L\'Ultima Cena: the table comes down laid and he sits at it; loaves and fishes double; he eats all of it; the bill, the empty pockets, and Gesù goes', async () => {
  const { at, from, last, s, bled } = await play(['gesu', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, loser = (f) => f.who[1], winner = (f) => f.who[0];
  const side = Math.sign(l.x - w.x), spot = l.x, seat = spot - side * 190, count = (f, sx) => f.sheet.filter((pic) => pic.sx === sx).length, pose = (f) => [winner(f).action, winner(f).moveId, winner(f).actionTick];
  const strokes = (f) => f.said.filter(([k]) => k === 'stroke').length, letters = (f) => Math.max(...f.said.filter(([k]) => k === 'font').map(([, font]) => parseFloat(font.split(' ')[1])));
  assert.ok(winner(at('finish', 45)).x === seat && winner(at('finish', 45)).waits && at('finish', tapped[0] - 1).asked === 0, 'he comes to where his end of the table will be, and nothing is there yet');
  // APPARECCHIATE!
  assert.deepEqual(pose(at('finish', tapped[0] + 3)), ['attack', 'cacciata', 3]); assert.deepEqual([1, 2, 8, 9].map((a) => strokes(at('finish', tapped[0] + a))), [0, 2, 2, 0], 'the whip: a cord from his hand');
  const falls = [5, 8, 12, 40].map((a) => at('finish', tapped[0] + a).sheet.find((pic) => pic.sx === TABLE).dy); assert.ok(count(at('finish', tapped[0] + 4), TABLE) === 0 && falls[0] < 0 && falls[0] < falls[1] && falls[1] < falls[2], 'the table comes down from over the screen');
  const middle = at('finish', tapped[0] + 40).sheet.find((pic) => pic.sx === TABLE); assert.ok(Math.abs((middle.dx + middle.dw / 2 - VIEW.offX) / VIEW.scale - (spot + seat) / 2) < 1e-6 && Math.round(middle.dw / VIEW.scale) === 250, 'between the two, and both are at it');
  assert.deepEqual([11, 12, 60].map((a) => loser(at('finish', tapped[0] + a)).action === 'crouch'), [false, true, true], 'who has lost sits');
  // MOLTIPLICATE!
  assert.deepEqual(pose(at('finish', tapped[1] + 5)), ['attack', 'moltiplica', 5]);
  assert.deepEqual([11, 12, 20, 28, 36, 60].map((a) => at('finish', tapped[1] + a).other), [0, 1, 2, 4, 8, 8].map((n) => n * 16), 'one loaf and one fish, and twice as many at each step: a fish is fifteen slices');
  assert.ok(at('finish', tapped[1] + 40).sheet[0].dw > at('finish', tapped[1] + 5).sheet[0].dw && at('finish', tapped[1] + 40).sheet[0].dh < at('finish', tapped[1] + 5).sheet[0].dh, 'and the table sags');
  // MANGIATENE TUTTI!
  assert.deepEqual([0, 3, 6, 45, 48].map((p) => at('fatality', p).other), [128, 113, 112, 1, 0], 'he eats all of it, one thing at a time');
  const bites = from('fatality', 0).filter((f) => f.texts.includes(T.fatalities.ultima_cena.bite)); assert.ok(bites.length === 32 && bites.every((f) => f.p < 48 && f.p % 3 < 2) && letters(bites[0]) >= 28, `a word at each bite, and its letters are ${letters(bites[0])} pixels high on a telephone`);
  assert.deepEqual([0, 3, 6].map((p) => loser(at('fatality', p)).turn), [0.14, 0, 0.14], 'his head goes down to it');
  // IL CONTO!
  assert.deepEqual([54, 55, 66, 100].map((p) => count(at('fatality', p), BILL)), [0, 1, 1, 1]); assert.ok(at('fatality', 60).sheet.find((pic) => pic.sx === BILL).sh < 620 && at('fatality', 66).sheet.find((pic) => pic.sx === BILL).sh === 620, 'the bill unrolls');
  const billed = from('fatality', 66); assert.ok(billed.every((f) => f.texts.join() === T.fatalities.ultima_cena.bill) && at('fatality', 65).texts.length === 0 && letters(billed[10]) >= 28, `and what is on it is read on a telephone: ${letters(billed[10])}`);
  assert.deepEqual([73, 74, 79, 84, 103].map((p) => winner(at('fatality', p)).action === 'blockstun'), [false, true, false, true, false], 'his hands on his pockets, and off, and on');
  const empty = winner(at('fatality', 110)); assert.deepEqual([empty.action, empty.waits, empty.x], ['idle', false, seat], 'he shows that they are empty');
  const goes = winner(at('fatality', 130)); assert.deepEqual([goes.action, goes.facing, goes.x], ['walkF', -side, seat - side * 28], 'and goes');
  assert.deepEqual(bled, []);
  // what is left, and what is still alive
  assert.deepEqual([loser(last).action, loser(last).x, loser(last).hidden, last.sheet.map((pic) => pic.sx), last.texts, last.other], ['crouch', spot, false, [TABLE, BILL], [T.fatalities.ultima_cena.bill], 0]);
  for (const [p, nods] of [[20, false], [45, true], [60, false], [95, true], [107, true], [125, false]]) assert.equal(loser(at('matchEnd', p)).turn > 0, nods, `full, he nods, once at 40 and twice at 90: ${p}`);
});

test('L\'Ultima Cena: who skips the last picture finds the same end; a beat that is missed leaves the stage clean; less motion, the words stay where they are', async () => {
  const whole = await play(['gesu', 'babbo']), skipped = await play(['gesu', 'babbo'], { skips: true });
  assert.deepEqual([skipped.last.sheet, skipped.last.who, skipped.last.texts], [whole.last.sheet, whole.last.who, whole.last.texts]);
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['gesu', 'babbo'], { hits });
    assert.ok(at('finishFail', 3).sheet.length === 1 && at('finishFail', 3).other === 0, 'the table goes, and what was on it');
    assert.ok(from('finishFail', 14).every((f) => f.asked === 0), 'and nothing of the scene is left');
    assert.deepEqual([last.who[1].x, last.who[1].turn, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, 0, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['gesu', 'babbo'], { calm: true }), words = calm.from('fatality', 0).filter((f) => f.texts.includes(T.fatalities.ultima_cena.bite)).map((f) => f.said.filter(([k]) => k === 'translate').at(-1).join());
  assert.ok(words.length === 32 && words.every((place) => place === words[0]) && calm.from('fatality', 0).filter((f) => f.p < 48).every((f) => f.who[1].turn === 0), 'the word is said where it was, and he does not nod');
});

// Where a thing of the sheet is, among `calls`: the point it is put at, in units of the stage, how wide it is there, how it is turned, and how much of it is seen.
function putAt(calls, sx, sy = null) {
  const all = []; calls.forEach(([k, img, x, y, , , , , dw], i) => {
    if (k !== 'drawImage' || !(img instanceof Picture) || x !== sx || (sy !== null && y !== sy)) return;
    const last = (name) => calls.slice(0, i).findLast(([n]) => n === name), [, tx, ty] = last('translate'); all.push({ x: (tx - VIEW.offX) / VIEW.scale, up: STAGE.FLOOR_Y - (ty - VIEW.offY) / VIEW.scale, wide: dw / VIEW.scale, turn: last('rotate')?.[1] ?? 0, flat: last('scale')?.[1] ?? 1 });
  });
  return all;
}
const TUB = 0, GLASS = 242, SUDS = [430, 158], PINK = [580, 158], LABEL = [430, 0], SOCK = 676, PEG = 364, SOAP = [242, 188];
test('La Centrifuga: he throws the machine behind who has lost, puts him in by the window and shuts it; all the soap; it spins and he gets small; he is hung out by two pegs, and the label says by hand only', async () => {
  const { at, seen, s, bled, stomps, last } = await play(['mario', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, side = Math.sign(l.x - w.x), about = (a, b, off = 0.5) => assert.ok(Math.abs(a - b) <= off, `${a}, not ${b}`);
  const pose = (f) => [f.who[0].action, f.who[0].moveId, f.who[0].actionTick], first = (n) => at('finish', tapped[0] + n), second = (n) => at('finish', tapped[1] + n), third = (n) => at('fatality', n), loser = (f) => f.who[1], glass = { x: l.x, up: 78 };
  assert.ok(at('finish', 45).who[0].x === l.x - side * 150 && at('finish', 45).who[0].waits && at('finish', tapped[0] - 1).asked === 0, 'he comes, and nothing is there yet');
  // DENTRO!
  assert.deepEqual(pose(first(3)), ['attack', 'lavatrice', 21]); const flies = [6, 10, 14, 20].map((n) => putAt(first(n).back, TUB)[0]); assert.ok(flies.every((m, i) => !i || m.wide > flies[i - 1].wide)); assert.deepEqual([flies[3].x, Math.round(flies[3].up), Math.round(flies[3].wide)], [l.x, 0, 160], 'behind him, and larger as it comes');
  assert.deepEqual(pose(first(27)), ['attack', 'abbraccio', 3]); assert.deepEqual([29, 40, 48].map((n) => loser(first(n)).scale < 1), [false, true, true]); assert.ok(loser(first(29)).x === l.x && loser(first(29)).y === 0);
  assert.deepEqual([[51, 'back'], [60, 'said']].map(([n, where]) => putAt(first(n)[where], GLASS, 0).length), [1, 1], 'the door is open behind him, and shut before him'); assert.deepEqual(pose(first(57)), ['attack', 'L2', 9]);
  assert.deepEqual(bled.map(({ at: t, x, dir }) => [t, x, dir]), [[s.tick - 130 - RULES.FATALITY_TICKS - (tapped[2] - tapped[0]) + 57, l.x - side * 60, -side]], 'on a foot');
  // SAPONE!
  const box = [9, 20, 29].map((n) => putAt(second(n).said, ...SOAP)[0]); assert.ok(Math.abs(box[0].turn) < 0.1 && Math.abs(box[1].turn) > 2 && box[1].up > 178, 'the box is turned over the drawer'); const lies = putAt(second(60).said, ...SOAP)[0]; about(lies.x, l.x + side * 118); assert.ok(lies.up < 20, 'and thrown away');
  const soap = (f, cell) => putAt([...f.back, ...f.said], ...cell).filter(({ up }) => up > 25 && up < 130); assert.ok(!soap(second(14), SUDS).length && soap(second(50), SUDS).length === 3 && !soap(second(50), PINK).length); assert.ok(soap(third(40), PINK).length === 3 && !soap(third(40), SUDS).length, 'pink, when it has turned');
  // CENTRIFUGA!
  const inside = [...seen.filter((f) => f.phase === 'finish' && f.p >= tapped[0] + 50), ...seen.filter((f) => f.phase === 'fatality' && f.p < 60)]; assert.ok(inside.every((f) => reach(loser(f), glass.x, glass.up) < 58 && !loser(f).hidden), 'he is behind the glass, all of him');
  const turns = [10, 30, 50].map((n) => loser(third(n)).turn); assert.ok(turns[1] - turns[0] > 5 && turns[2] > turns[1]); assert.ok(loser(third(12)).scale > loser(third(30)).scale); assert.equal(loser(third(56)).scale, 0.35);
  assert.deepEqual(pose(third(30)), ['attack', 'abbraccio', 7]); const jumps = [...Array(50).keys()].map((n) => third(n + 5)); assert.ok(Math.max(...jumps.map((f) => putAt(f.back, TUB)[0].up)) > 8 && Math.max(...jumps.map((f) => f.who[0].y)) > 5, 'it jumps, and he with it');
  // LAVATO E STIRATO!
  const neck = (f) => loser(f).y + loser(f).neck; for (const n of [79, 100, 140]) { about(loser(third(n)).x, l.x); about(neck(third(n)), 262, 10); assert.equal(loser(third(n)).scale, 0.35); }
  assert.deepEqual([79, 81, 86, 91, 98].map((n) => putAt(third(n).said, PEG).length), [0, 1, 2, 3, 5]); assert.deepEqual([[89, 96], [92, 97]].map(([a, b]) => [putAt(third(a).said, SOCK, 0).length, putAt(third(b).said, ...LABEL).length]), [[0, 0], [1, 1]]);
  assert.ok(['SOLO', 'A MANO'].every((word) => third(98).texts.includes(word)) && !third(96).texts.length); assert.deepEqual([103, 104].map((n) => third(n).who[0].action), ['attack', 'dizzy'].map((x, i) => (i ? x : third(103).who[0].action))); assert.ok(last.who[0].waits && last.texts.filter((x) => x === 'Z').length === 3, 'he sleeps, and does not stand as who has won');
  for (const [p, kicks] of [[20, false], [45, true], [60, false], [95, true], [107, true], [125, false]]) assert.equal(loser(at('matchEnd', p)).action === 'attack', kicks, `the little one kicks: ${p}`);
  assert.deepEqual(stomps, []); assert.ok(Math.max(...seen.map((f) => f.asked)) < 230, `${Math.max(...seen.map((f) => f.asked))} calls`);
  assert.ok(seen.every((f) => [...f.said, ...f.back].flat().every((x) => typeof x !== 'number' || Number.isFinite(x)))); assert.ok(seen.every((f) => { const n = (name) => [...f.said, ...f.back].filter(([k]) => k === name).length; return n('save') === n('restore'); }), 'and gives the canvas back as it was'); assert.ok(seen.every((f) => f.who.every(({ x, y, turn, scale }) => [x, y, turn, scale].every(Number.isFinite))));
});
test('La Centrifuga: who skips the last picture finds the same end; who is quick with the next tap waits for what is being done; a beat that is missed leaves the stage clean; less motion, nothing turns or shakes; every one of them goes in, and all is seen at the end of the stage', async () => {
  const tapped = RULES.FINISH_BEATS, whole = await play(['mario', 'babbo']), skipped = await play(['mario', 'babbo'], { skips: true }), ends = ({ last }) => [last.sheet, last.under, last.texts, last.who]; assert.deepEqual(ends(skipped), ends(whole));
  const quick = await play(['mario', 'babbo'], { late: [38, -38, -38] }), tap = tapped[1] - 38; assert.ok(putAt(quick.at('finish', tap + 30).said, ...SOAP).length === 0 && !quick.at('finish', tap + 10).who[1].turn && putAt(quick.at('finish', tap + 60).said, ...SOAP).length === 1); assert.deepEqual(ends(quick).slice(0, 3), ends(whole).slice(0, 3));
  for (const late of [[0, 0, 0], [38, 38, -38], [38, -38, -38], [-38, 38, -38]]) { const xs = (await play(['mario', 'babbo'], { late })).seen.map((f) => f.who[0].x), steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i])); assert.ok(Math.max(...steps) < 20, `he goes, he does not leap: ${Math.max(...steps)}`); }
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['mario', 'babbo'], { hits }), f = at('finishFail', 6), me = f.who[1]; assert.ok(putAt(f.back, TUB)[0].up > 60 && !me.hidden && me.scale === 1 && me.turn === 0 && me.x === s.fighters[1].x, 'the machine flies off, and he is there as he was');
    assert.ok(from('finishFail', 16).every((g) => g.asked === 0)); assert.deepEqual([last.who[1].x, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['mario', 'babbo'], { calm: true, more: 130 }); assert.ok(calm.from('finish', tapped[0]).every((f) => f.who[1].turn === 0)); const tub = calm.from('fatality', 0).map((f) => putAt(f.back, TUB)[0]); assert.ok(tub.every(({ x, up }) => x === tub[0].x && Math.abs(up) < 1e-9));
  for (const id of ['gesu', 'bue', 'madonna', 'asinello', 'giuseppe', 'mario']) { const { at, s } = await play(['mario', id]); for (const f of [at('finish', tapped[0] + 58), at('fatality', 30)]) assert.ok(reach(f.who[1], s.fighters[1].x, 78) < 58, `${id}: ${reach(f.who[1], s.fighters[1].x, 78)}`); }
  for (const [chars, from, second] of [[['mario', 'babbo'], [1420, 1540], false], [['babbo', 'mario'], [60, 180], true]]) {
    const { last, at } = await play(chars, { from, second }), i = second ? 1 : 0, spot = second ? 195 : STAGE.W - 195, label = putAt(last.said, ...LABEL)[0]; assert.ok(Math.abs(at('finish', 60).who[i].x - spot) === 150 && Math.abs(last.who[1 - i].x - spot) < 0.01); assert.ok(label.x - label.wide / 2 > 0 && label.x + label.wide / 2 < STAGE.W);
  }
});

// La Porta, in a frame: the leaf, before the bodies or behind them: whether it is its front that is seen, how wide it is, from where to where (units from the middle of the stage view), and what is written on it, with how each line is turned and flipped.
function leafOf(f, spot) {
  for (const [where, all] of [['before', f.said], ['behind', f.back]]) {
    const strips = all.flatMap(([k, img, sx, sy, , , , , dw], i) => (k === 'drawImage' && sx >= 488 && img.file === 'assets/finishers/porta.webp' ? [{ front: sy === 0, x: (all.slice(0, i).findLast(([c]) => c === 'translate')[1] - VIEW.offX) / VIEW.scale - spot, flip: all.slice(0, i).findLast(([c]) => c === 'scale')[1], w: dw / VIEW.scale }] : []));
    if (!strips.length) continue;
    const ends = strips.flatMap(({ x, flip, w }) => [x, x + flip * w]), at = all.findIndex(([k]) => k === 'fillText');
    return { where, front: strips[0].front, l: Math.min(...ends), r: Math.max(...ends), n: strips.length, hangs: all.slice(0, at).findLast(([k]) => k === 'rotate')[1], narrow: all.slice(0, at).filter(([k]) => k === 'scale').at(-2)[1], texts: all.filter(([k]) => k === 'fillText').map(([, text]) => text) };
  }
  return null;
}
test('La Porta: it comes down open, with who has lost in it; through him, and back; shut in his face; then it opens by itself, and he is on the inside of it, flat, and comes down as paper does', async () => {
  for (const second of [false, true]) {
    const { at, seen, s, bled, stomps, last } = await play(second ? ['babbo', 'germano'] : ['germano', 'babbo'], { second, more: 130 }), tapped = RULES.FINISH_BEATS, i = second ? 1 : 0, [w, l] = [s.fighters[i], s.fighters[1 - i]], side = Math.sign(l.x - w.x), leaf = (f) => leafOf(f, l.x);
    const [he, lost] = [(f) => f.who[i], (f) => f.who[1 - i]], first = (n) => at('finish', tapped[0] + n), next = (n) => at('finish', tapped[1] + n), third = (n) => at('fatality', n), pose = (f) => [he(f).action, he(f).moveId, he(f).actionTick], start = s.tick - 130 - RULES.FATALITY_TICKS;
    // it lands before the first beat can be tapped, open: he is seen whole, and Germano is beside it
    assert.ok(!leaf(at('finish', 32)) && leaf(at('finish', 38)) && 42 < tapped[0] - RULES.FINISH_WINDOW); const open = leaf(at('finish', 49)); assert.deepEqual([open.where, open.front, open.texts], ['before', false, ['NON SBATTERE', 'LA PORTA']]);
    assert.ok(side > 0 ? open.r < -66 : open.l > 66, 'the doorway is free but for how thick the leaf is'); assert.equal(he(at('finish', 49)).x, l.x - side * 250); assert.ok(he(at('finish', 49)).waits);
    // AVANTI! INDRIO!
    assert.deepEqual([[6, 'before', true], [10, 'behind', true], [40, 'behind', true]].map(([n]) => [n, leaf(first(n)).where, leaf(first(n)).front]), [[6, 'before', true], [10, 'behind', true], [40, 'behind', true]], 'from before him to behind him');
    assert.deepEqual([[7, 'before'], [9, 'before'], [40, 'before']].map(([n]) => [n, leaf(next(n)).where, leaf(next(n)).front]), [[7, 'behind', true], [9, 'before', true], [40, 'before', false]], 'and back');
    for (const beat of [first, next]) assert.deepEqual([7, 8, 22, 23].map((n) => lost(beat(n)).action), ['dizzy', 'hitstun', 'hitstun', 'dizzy'], 'it is on him'); assert.ok(lost(first(9)).turn * lost(next(9)).turn < 0, 'he sways, one way and the other');
    assert.deepEqual([pose(first(8)), pose(next(12))], [['attack', 'L3', 8], ['attack', 'urlo', 12]]);
    // SBAM!
    assert.ok(he(third(5)).red && Math.abs(he(third(11)).x - l.x) > 250, 'he takes a step back, and is red'); assert.deepEqual([leaf(third(17)).where, lost(third(17)).hidden, leaf(third(18)).where, lost(third(18)).hidden], ['before', false, 'behind', true]);
    for (const n of [18, 40, 63]) { const shut = leaf(third(n)); assert.ok(shut.front && Math.abs(shut.l + 75) < 1.5 && Math.abs(shut.r - 75) < 1.5, 'shut'); }
    assert.deepEqual(bled.map(({ at: t, x, dir }) => [t, x, dir]), [-1, 1].map((dir) => [start + 18, l.x + 79 * dir, dir])); assert.deepEqual(stomps.map(([t, amp]) => [t, amp]), [[start - (tapped[2] - 42), 9], [start + 18, 17]], 'the stage feels it land, and the slam more');
    // the sign, by one nail; and by itself it opens
    assert.equal(leaf(third(41)).hangs, 0); assert.ok(leaf(third(50)).hangs > 1.2 && leaf(third(63)).hangs > 0.5, 'it hangs by one nail'); assert.ok(he(third(60)).facing === -side && he(third(60)).action === 'walkF', 'he has his back to it');
    const ajar = leaf(third(74)), wide = leaf(third(100)); assert.ok(ajar.front && ajar.r - ajar.l < 140 && lost(third(74)).hidden); assert.ok(!wide.front && wide.where === 'behind' && (side > 0 ? wide.r < -70 : wide.l > 70)); assert.equal(wide.hangs, 0, 'the one on the inside has both its nails');
    const stuck = lost(third(100)); assert.ok(!stuck.hidden && stuck.pressed[0] > 1 && Math.abs(stuck.x - l.x - (wide.l + wide.r) / 2) < 3, 'he is in the middle of it'); assert.ok(lost(third(84)).pressed[0] < 0.9, 'as narrow as the leaf is seen');
    const falls = [118, 124, 130, 136, 142].map((n) => lost(third(n))); assert.ok(falls.every((f, k) => f.action === 'knockdown' && f.pressed[1] < 0.8 && (!k || f.y < falls[k - 1].y))); const xs = falls.map((f) => f.x); assert.ok(Math.max(...xs) - Math.min(...xs) > 15, `from side to side: ${xs}`);
    assert.deepEqual([lost(last).action, lost(last).y, lost(last).hidden, he(last).waits, he(last).x], ['ko', 0, false, false, l.x - side * 300]);
    const lies = (p) => lost(at('matchEnd', p)).pressed[1], rest = lies(20); for (const p of [60, 85, 128]) assert.equal(lies(p), rest); for (const p of [46, 96, 110]) assert.ok(lies(p) > rest + 0.05, `he stirs at ${p}`);
    assert.ok(seen.every((f) => f.who.every(({ x, y, turn, pressed }) => [x, y, turn, ...(pressed ?? [])].every(Number.isFinite)) && [...f.said, ...f.back].flat().every((x) => typeof x !== 'number' || Number.isFinite(x)))); assert.ok(seen.every((f) => { const now = leafOf(f, l.x); return !now || now.narrow > 0; }), 'its letters are never turned round');
  }
});
test('La Porta: who skips the last picture finds the same end; a beat that is missed takes it away; less motion, nothing swings but the leaf; at the end of the stage it is seen whole; nobody leaps, however soon the next tap comes', async () => {
  const whole = await play(['germano', 'babbo']), skipped = await play(['germano', 'babbo'], { skips: true }), x = whole.s.fighters[1].x; assert.deepEqual([skipped.last.who, leafOf(skipped.last, x), skipped.last.under], [whole.last.who, leafOf(whole.last, x), whole.last.under]);
  for (const hits of [0, 1, 2]) {
    const { from, last, s } = await play(['germano', 'babbo'], { hits }), clean = from('finishFail', 16); assert.ok(clean.length > 40 && clean.every((g) => g.asked === 0), 'it is gone'); assert.deepEqual([last.who[1].action, last.who[1].hidden, last.who[1].pressed, last.who[0].action, last.who[0].waits], ['ko', false, null, s.fighters[0].action, false]);
  }
  const calm = await play(['germano', 'gesu'], { calm: true, more: 130 }); assert.ok(calm.seen.every((f) => f.who[1].turn === 0)); assert.ok(calm.from('fatality', 43).slice(0, 15).every((f) => leafOf(f, x).hangs === leafOf(calm.at('fatality', 62), x).hangs));
  for (const [chars, from, second] of [[['germano', 'babbo'], [1420, 1540], false], [['babbo', 'germano'], [60, 180], true], [['germano', 'babbo'], [80, 190], false], [['babbo', 'germano'], [1410, 1520], true]]) {
    const { seen, at } = await play(chars, { from, second }), i = second ? 1 : 0, he = at('finish', 60).who[i].x, lost = at('finish', 60).who[1 - i].x; assert.equal(Math.abs(he - lost), 250); assert.ok(lost >= 128 && lost <= STAGE.W - 128); assert.ok(seen.every((f) => f.who[i].x >= STAGE.WALL_L - 10 && f.who[i].x <= STAGE.WALL_R + 10), 'he is on the stage');
  }
  for (const late of [[0, 0, 0], [38, 38, -38], [38, -38, -38], [-38, 38, 38]]) {
    const { seen } = await play(['germano', 'babbo'], { late }), steps = (of) => Math.max(...seen.slice(1).map((f, k) => Math.abs(of(f) - of(seen[k])))); assert.ok(steps((f) => f.who[0].x) < 32, `${late}: ${steps((f) => f.who[0].x)} in a tick`); assert.ok(steps((f) => f.who[1].y) < 28, `he peels off, he does not leap: ${steps((f) => f.who[1].y)}`);
  }
  for (const id of ['gesu', 'giuseppe', 'asinello', 'bue', 'madonna', 'germano']) { const { last, at } = await play(['germano', id]); assert.ok(!last.who[1].hidden && last.who[1].action === 'ko' && at('fatality', 100).who[1].pressed[0] > 1, id); }
});
const EVERY = ['gesu', 'bue', 'madonna', 'asinello', 'giuseppe', 'germano', 'mario', 'margherita', 'padrepio'];
const sound = (seen, most) => { // what every frame of a scene has to be: few calls, only numbers, and the canvas given back as it was
  assert.ok(Math.max(...seen.map((f) => f.asked)) < most, `${Math.max(...seen.map((f) => f.asked))} calls`);
  assert.ok(seen.every((f) => [...f.said, ...f.back].flat().every((v) => typeof v !== 'number' || Number.isFinite(v)))); assert.ok(seen.every((f) => f.who.every((who) => [who.x, who.y, who.turn, who.scale].every(Number.isFinite))));
  assert.ok(seen.every((f) => { const n = (name) => [...f.said, ...f.back].filter(([k]) => k === name).length; return n('save') === n('restore'); }));
};
const MILKY = [0, 0], STARS = [452, 152], COMET = [452, 286];
test('La Costellazione: a kick and he hangs up there, small; a comet sends him away and it is night, he is a star; she lights six more, on his own bones, with his figure behind and a name under; and it kicks', async () => {
  const { at, seen, s, bled, stomps, last } = await play(['margherita', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, side = Math.sign(l.x - w.x);
  const pose = (f) => [f.who[0].action, f.who[0].moveId, f.who[0].actionTick], first = (n) => at('finish', tapped[0] + n), second = (n) => at('finish', tapped[1] + n), third = (n) => at('fatality', n), loser = (f) => f.who[1], stars = (f) => putAt(f.said, ...STARS);
  assert.ok(at('finish', 45).who[0].x === l.x - side * 112 && at('finish', 45).who[0].waits && at('finish', tapped[0] - 1).asked === 0, 'she comes, and nothing is there yet');
  // SU!
  assert.deepEqual(pose(first(8)), ['attack', 'K2', 8]); assert.deepEqual([11, 12, 15].map((n) => loser(first(n)).action), ['idle', 'hitstun', 'knockdown']);
  assert.deepEqual(bled.map(({ at: t, x, dir }) => [t, x, dir]), [[s.tick - 130 - RULES.FATALITY_TICKS - (tapped[2] - tapped[0]) + 12, l.x - 14 * side, side]], 'where her foot is');
  const goes = [12, 18, 24, 38].map((n) => loser(first(n))); assert.ok(goes.every((f, i) => !i || (f.y > goes[i - 1].y && f.scale < goes[i - 1].scale))); assert.equal(goes[3].scale, 0.6); assert.ok([50, 70, 89].every((n) => loser(first(n)).y > 150 && !loser(first(n)).hidden), 'and he stays there');
  // PIÙ SU!
  assert.deepEqual(pose(second(6)), ['attack', 'cometa', 6]); assert.deepEqual([5, 10, 16, 17].map((n) => putAt(second(n).said, ...COMET).length), [0, 1, 1, 0]); assert.ok(loser(second(34)).scale < 0.05); assert.deepEqual([13, 14].map((n) => putAt(second(n).back, ...MILKY).length), [0, 1], 'and it is night');
  assert.deepEqual([34, 35].map((n) => [loser(second(n)).hidden, stars(second(n)).length]), [[false, 0], [true, 1]]);
  // ACCESO!
  assert.deepEqual(pose(third(30)), ['attack', 'meteora', 15]); assert.deepEqual([17, 18, 24, 30, 36, 42, 48, 70].map((n) => stars(third(n)).length), [1, 2, 3, 4, 5, 6, 7, 7]); assert.deepEqual([55, 56].map((n) => loser(third(n)).hidden), [true, false]); assert.deepEqual([61, 62].map((n) => third(n).texts), [[], ['FESSUS MAIOR']]);
  assert.ok(stars(third(100)).every(({ x, up }) => loser(third(100)).at.some((p) => Math.hypot(p[0] - x, p[1] - up) < 1)), 'each is on an end of a bone of his');
  assert.deepEqual([last.who[0].action, last.who[0].waits], ['idle', false], 'she stands as who has won'); for (const [p, kicks] of [[20, false], [45, true], [60, false], [95, true], [107, true], [125, false]]) assert.equal(loser(at('matchEnd', p)).action === 'attack', kicks, `it kicks: ${p}`);
  assert.deepEqual(stomps, []); sound(seen, 170);
});
test('La Costellazione: who skips the last picture finds the same end; who is quick with the next tap waits for what is being done; a beat that is missed leaves the stage clean; less motion, he does not turn; every one of them has seven stars, under the title, and all is seen at the end of the stage', async () => {
  const tapped = RULES.FINISH_BEATS, whole = await play(['margherita', 'babbo']), skipped = await play(['margherita', 'babbo'], { skips: true }), ends = ({ last }) => [last.sheet, last.under, last.texts, last.who]; assert.deepEqual(ends(skipped), ends(whole));
  const quick = await play(['margherita', 'babbo'], { late: [38, -38, -38] }), thrown = tapped[0] + 38 + 57; assert.deepEqual([5, 10].map((n) => putAt(quick.at('finish', thrown + n).said, ...COMET).length), [0, 1]); assert.deepEqual(ends(quick).slice(0, 3), ends(whole).slice(0, 3));
  for (const from of [[620, 710], [1420, 1540]]) for (const late of [[0, 0, 0], [38, -38, -38], [-38, 38, -38]]) { const xs = (await play(['margherita', 'babbo'], { late, from })).seen.map((f) => f.who[0].x), steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i])); assert.ok(Math.max(...steps) < 20, `she goes, she does not leap: ${Math.max(...steps)}`); }
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['margherita', 'babbo'], { hits }), me = at('finishFail', 6).who[1]; assert.ok(!me.hidden && me.scale === 1 && me.turn === 0 && me.x === s.fighters[1].x, 'he is there as he was');
    assert.ok(from('finishFail', 16).every((g) => g.asked === 0), 'and it is day'); assert.deepEqual([last.who[1].x, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['margherita', 'babbo'], { calm: true }); assert.ok(calm.from('finish', tapped[0]).every((f) => f.who[1].turn === 0));
  for (const id of EVERY) { const { last } = await play(['margherita', id]), all = putAt(last.said, ...STARS); assert.equal(all.length, 7, id); assert.ok(all.every(({ up }) => up > 70 && up < 285), `${id}: ${all.map(({ up }) => Math.round(up))}`); }
  for (const [chars, from, second] of [[['margherita', 'babbo'], [1420, 1540], false], [['babbo', 'margherita'], [60, 180], true]]) {
    const { last } = await play(chars, { from, second }), i = second ? 1 : 0, sky = second ? 130 : STAGE.W - 130; assert.ok(Math.abs(Math.abs(last.who[i].x - sky) - 178) < 0.01, 'she steps back to see it'); assert.ok(putAt(last.said, ...STARS).every(({ x }) => x > 10 && x < STAGE.W - 10));
  }
});

const LEAF = [278, 0], CRACKS = [364, 0], HALO = [410, 260], EYES = 410;
const backs = (f) => f.back.filter(([k]) => k === 'fillText').map(([, text]) => text); // what is written behind the bodies
const dyed = (f) => f.back.filter(([k, img]) => k === 'drawImage' && img.said).flatMap(([, img]) => img.said.filter(([k]) => k === 'fillStyle').map(([, color]) => color)); // the colours of the canvases that are put there
test('La Penitenza: he is in two places; a confessional comes up behind who has lost, on his knees; the two shut a door each, it is taken; three and three prayers, more light at each; it is free, and in it there are only his clothes and a halo', async () => {
  const { at, seen, s, bled, stomps, last } = await play(['padrepio', 'babbo'], { more: 130 }), tapped = RULES.FINISH_BEATS, [w, l] = s.fighters, side = Math.sign(l.x - w.x), home = l.x - side * 146, there = l.x + side * 146;
  const pose = (f) => [f.who[0].action, f.who[0].moveId, f.who[0].actionTick], first = (n) => at('finish', tapped[0] + n), second = (n) => at('finish', tapped[1] + n), third = (n) => at('fatality', n), loser = (f) => f.who[1], leaves = (f) => [putAt(f.back, ...LEAF).length, putAt(f.said, ...LEAF).length];
  assert.ok(at('finish', 45).who[0].x === home && at('finish', 45).who[0].waits && at('finish', tapped[0] - 1).asked === 0, 'he comes, and nothing is there yet');
  // IN GINOCCHIO!
  assert.deepEqual(pose(first(7)), ['attack', 'bilocazione', 7]); assert.deepEqual([5, 6, 80].map((n) => first(n).who[0].twin), [null, there, there]); assert.deepEqual([9, 10, 15, 80].map((n) => loser(first(n)).action), ['idle', 'crouch', 'getup', 'getup']); assert.deepEqual([12, 13].map((n) => first(n).under.includes(0)), [false, true]);
  const inside = (f) => loser(f).at.every(([x, up]) => Math.abs(x - l.x) < 58 && up > 14 && up < 190); assert.ok(inside(first(45)) && inside(first(89)), 'all of him is in it'); assert.deepEqual([41, 42, 60].map((n) => leaves(first(n))), [[2, 0], [0, 2], [0, 2]]); assert.deepEqual([first(41), first(42), third(33), third(34)].map((f) => putAt(f.said, 0, 0).length), [0, 1, 1, 0], 'and the hem of his robe does not hang out by the jambs');
  const opened = (f) => putAt(f.said, ...LEAF).map(({ flat }) => Math.sign(flat)); assert.ok(opened(first(60)).every((x, i) => x === -opened(second(14))[i]), 'it is open');
  // TRE AVE!
  assert.deepEqual(pose(second(14)), ['attack', 'stimmate', 14]); assert.deepEqual([5, 6, 40].map((n) => leaves(second(n))), [[0, 2], [0, 2], [0, 2]], 'the doors are before him'); assert.ok(putAt(second(14).said, ...LEAF).every(({ flat }) => Math.abs(Math.abs(flat) / VIEW.scale - 1) < 0.01), 'shut'); assert.deepEqual([16, 17].map((n) => backs(second(n))), [[], ['OCCUPATO']]);
  assert.deepEqual([19, 20, 31, 42].map((n) => second(n).texts.filter((x) => x === 'AVE!').length), [0, 1, 2, 3]); assert.deepEqual([19, 24].map((n) => putAt(second(n).said, ...CRACKS).length), [0, 1]); assert.ok(loser(second(24)).y > loser(second(19)).y + 1, 'it hops, and he with it');
  // TRE PATER!
  assert.deepEqual([5, 6, 18, 30].map((n) => third(n).texts.filter((x) => x === 'PATER!').length), [0, 1, 2, 2]); assert.deepEqual([33, 34].map((n) => loser(third(n)).hidden), [false, true]); assert.ok(leaves(third(34))[1] === 2, 'nobody sees where he goes');
  assert.deepEqual([43, 51].map((n) => leaves(third(n))), [[0, 2], [2, 0]]); assert.deepEqual([49, 50].map((n) => backs(third(n))), [['OCCUPATO'], ['LIBERO']]); assert.ok(seen.slice(0, seen.indexOf(third(34))).every((f) => !loser(f).hidden) && seen.slice(seen.indexOf(third(34))).every((f) => loser(f).hidden));
  // ASSOLTO!
  const { skin } = getChar('babbo'); assert.deepEqual([skin.color, skin.accent].map((color) => dyed(third(60)).includes(color)), [true, true], 'his clothes, in his colours');
  const two = await play(['padrepio', 'padrepio']), violet = colorOf(two.s, 1); assert.notEqual(violet, getChar('padrepio').skin.color); assert.ok(dyed(two.at('fatality', 60)).includes(violet), 'and in those that he wears');
  const halo = [53, 58, 90].map((n) => putAt(third(n).back, ...HALO)[0]); assert.ok(!halo[0] && halo[1].up > halo[2].up && halo[2].up === 71 && halo[2].x === l.x);
  assert.deepEqual([last.who[0].action, last.who[0].x, last.who[0].twin, last.who[0].waits], ['idle', home, there, false], 'both stand as who has won'); for (const [p, looks] of [[20, false], [45, true], [60, false], [95, true], [107, true], [125, false]]) assert.equal(at('matchEnd', p).back.some(([k, , x, y]) => k === 'drawImage' && x === EYES && y === 304), looks, `two eyes: ${p}`);
  assert.deepEqual([bled, stomps], [[], []], 'no blood in it'); assert.ok(Math.max(...seen.map((f) => f.asked)) < 230, `${Math.max(...seen.map((f) => f.asked))} calls`);
  assert.ok(seen.every((f) => [...f.said, ...f.back].flat().every((x) => typeof x !== 'number' || Number.isFinite(x)))); assert.ok(seen.every((f) => { const n = (name) => [...f.said, ...f.back].filter(([k]) => k === name).length; return n('save') === n('restore'); }), 'and gives the canvas back as it was'); assert.ok(seen.every((f) => f.who.every(({ x, y, scale }) => [x, y, scale].every(Number.isFinite))));
});
test('La Penitenza: who skips the last picture finds the same end; who is quick with the next tap waits for what is being done; a beat that is missed leaves the stage clean, and he is one; less motion, nothing hops; every one of them goes in, and both of him are seen at the end of the stage', async () => {
  const tapped = RULES.FINISH_BEATS, whole = await play(['padrepio', 'babbo']), skipped = await play(['padrepio', 'babbo'], { skips: true }), ends = ({ last }) => [last.sheet, last.under, last.texts, last.who]; assert.deepEqual(ends(skipped), ends(whole));
  const quick = await play(['padrepio', 'babbo'], { late: [38, -38, -38] }), shuts = tapped[0] + 38 + 46; assert.deepEqual([16, 17].map((n) => backs(quick.at('finish', shuts + n)).length), [0, 1]); assert.deepEqual(ends(quick).slice(0, 3), ends(whole).slice(0, 3));
  for (const late of [[0, 0, 0], [38, 38, -38], [38, -38, -38], [-38, 38, -38]]) { const xs = (await play(['padrepio', 'babbo'], { late })).seen.map((f) => f.who[0].x), steps = xs.slice(1).map((x, i) => Math.abs(x - xs[i])); assert.ok(Math.max(...steps) < 20, `he goes, he does not leap: ${Math.max(...steps)}`); }
  for (const hits of [1, 2]) {
    const { at, from, last, s } = await play(['padrepio', 'babbo'], { hits }), f = at('finishFail', 6), me = f.who[1]; assert.ok(!me.hidden && me.scale === 1 && me.turn === 0 && me.x === s.fighters[1].x && f.who[0].twin === null, 'he is there as he was, and the other is one again');
    assert.ok(from('finishFail', 16).every((g) => g.asked === 0)); assert.deepEqual([last.who[1].x, last.who[1].action, last.who[0].action, last.who[0].waits], [s.fighters[1].x, s.fighters[1].action, s.fighters[0].action, false]);
  }
  const calm = await play(['padrepio', 'babbo'], { calm: true, more: 130 }), said = calm.from('finish', tapped[0]).concat(calm.from('fatality', 0)); assert.ok(said.flatMap((f) => [...f.back, ...f.said].filter(([k]) => k === 'rotate').map(([, turn]) => turn)).every((turn) => [0, -0.1].includes(turn || 0))); assert.equal(new Set(calm.from('fatality', 0).filter((f) => f.p < 34).map((f) => f.who[1].y)).size, 1);
  for (const id of ['babbo', ...EVERY]) { const { at, s } = await play(['padrepio', id]), { x: spot } = s.fighters[1], { at: all } = at('finish', tapped[1] + 15).who[1]; assert.ok(all.every(([x, up]) => Math.abs(x - spot) < 58 && up > 14 && up < 190), `${id}: ${all.map((p) => p.map(Math.round))}`); }
  for (const [chars, from, second] of [[['padrepio', 'babbo'], [1420, 1540], false], [['babbo', 'padrepio'], [60, 180], true]]) {
    const { last } = await play(chars, { from, second }), { x, twin } = last.who[second ? 1 : 0], spot = second ? 204 : STAGE.W - 204; assert.deepEqual([x, twin], second ? [350, 58] : [STAGE.W - 350, STAGE.W - 58]); assert.ok(Math.abs(putAt(last.back, ...HALO)[0].x - spot) < 0.01);
  }
});

test('when all is done one thing is still alive: once at 40, twice at 90', async () => {
  const still = (f, sx) => of(f, sx).dy, stirs = [45, 95, 107], rests = [20, 60, 80, 125];
  const parcel = await play(['babbo', 'gesu'], { more: 130 }), rest = still(parcel.at('matchEnd', 20), PARCEL);
  assert.deepEqual(rests.map((p) => still(parcel.at('matchEnd', p), PARCEL)), rests.map(() => rest)); for (const p of stirs) assert.ok(still(parcel.at('matchEnd', p), PARCEL) < rest - 4, `somebody kicks from the inside at ${p}`);
  assert.ok(parcel.from('matchEnd', 0).every((f) => has(f, TAG) && !has(f, BOW)), 'and the label goes with it');
  const calm = await play(['babbo', 'gesu'], { more: 130, calm: true });
  assert.ok(calm.from('matchEnd', 0).every((f) => still(f, PARCEL) === still(calm.at('matchEnd', 20), PARCEL)), 'less motion: the parcel is still');
  assert.deepEqual(calm.from('matchEnd', 0).filter((f) => has(f, BOW)).map((f) => f.p).filter((p) => stirs.includes(p) || rests.includes(p)), stirs, 'and its bow moves');
  const donkey = await play(['asinello', 'babbo'], { more: 130 }), bite = (p) => wornOf(donkey.at('matchEnd', p), 0, PYRAMID).py + donkey.at('matchEnd', p).who[0].neck * VIEW.scale, jaw = bite(20); // from his neck: his head moves as he breathes
  for (const p of rests) assert.ok(Math.abs(bite(p) - jaw) < 1, `shut at ${p}: ${bite(p)}, ${jaw}`);
  for (const p of [44, 94, 104]) assert.ok(bite(p) > jaw + 2, `he chews at ${p}, his jaw goes down: ${bite(p)}, ${jaw}`);
  assert.ok(donkey.from('matchEnd', 0).every((f) => f.who[0].action === 'idle'));
});

test('from the right it is the same, the other way round', async () => {
  const tapped = RULES.FINISH_BEATS;
  const parcel = await play(['gesu', 'babbo'], { second: true }), [gesu, babbo] = parcel.s.fighters; assert.ok(babbo.x > gesu.x);
  assert.ok(parcel.at('finish', tapped[0] + 7).who[0].hidden && has(parcel.last, PARCEL) && has(parcel.last, TAG));
  const goes = parcel.from('fatality', 45).map((f) => f.who[1].x); assert.ok(goes.every((x, i) => i === 0 || x > goes[i - 1]) && parcel.at('fatality', 60).who[1].facing === 1, 'the courier goes out to the right');
  const flight = await play(['babbo', 'asinello'], { second: true }), [l, w] = flight.s.fighters, home = l.x + 110;
  assert.equal(flight.at('finish', 45).who[1].x, home); assert.equal(flight.at('finish', 45).who[1].facing, -1);
  const runs = flight.from('fatality', 0).slice(0, 40).map((f) => f.who[1].x); assert.ok(runs.every((x, i) => i === 0 || x <= runs[i - 1]) && runs[39] < home - 700, 'off to the left');
  const back = flight.from('fatality', 78)[0].who[1]; assert.ok(back.x > EDGE[1] && back.facing === -1 && back.action === 'walkF', 'and back from the right');
  assert.deepEqual([flight.last.who[1].action, flight.last.who[1].x < EDGE[1] && flight.last.who[1].x > EDGE[0], has(flight.last, FEZ), flight.last.who[0].hidden], ['idle', true, true, true]);
  const left = (await play(['asinello', 'babbo'])).last, round = ({ py, ...o }) => Object.values(o).map((v) => Math.round(v * 1e6) / 1e6 + 0); // plus nothing: no zero has a sign
  for (const thing of [FEZ, PYRAMID]) { const mine = wornOf(flight.last, 1, thing); assert.deepEqual(round({ ...mine, flip: -mine.flip }), round(wornOf(left, 0, thing)), 'what he has brought back is on him as from the left, seen from its other side'); }
  assert.ok(w.x > l.x);
});

// The real page. The other tests of this file have their own canvas and pictures: these come last, with those of the page.
test('on the page: the title asks for nothing of the scenes, a match that begins asks for its own; and a scene puts only numbers on the canvas', async () => {
  const scenes = (e) => e.images.map((i) => i.src).filter((src) => src.includes('assets/finishers/')).map((src) => src.replace(/^.*\//, ''));
  const title = await boot({ hash: 'seed=1' }); await title.settle(); title.frame(3); await title.sb.look;
  for (let i = 0; i < 20; i++) { title.w = 800 + i; title.win.fire('resize'); title.frame(3); await title.settle(); } // drawn again, with the look, each time
  assert.equal(title.sb.screen, 'title'); assert.deepEqual(scenes(title), []);
  for (const [p1, p2, sheets] of [['babbo', 'gesu', ['pacco-regalo.webp', 'ultima-cena.webp']], ['asinello', 'babbo', ['fuga-egitto.webp', 'pacco-regalo.webp']]]) for (const taps of [3, 2, 1]) {
    const faults = new Set(), e = await boot({ hash: `autostart,cpu=off,p1=${p1},p2=${p2}`, context: (canvas) => strictContext(canvas, { fault: (text) => faults.add(text) }) });
    await e.settle(); await e.sb.look;
    for (let i = 0; i < 200 && scenes(e).length < sheets.length; i++) { e.frame(1); await e.settle(); }
    assert.deepEqual(scenes(e).sort(), sheets); await e.settle();
    const { state: s } = e.sb, [f, o] = s.fighters, acts = new Set(), film = (more) => {
      for (let i = 0; more(); i++) {
        assert.ok(i < 9000, 'it never ends'); e.frame(1); acts.add(s.phase);
        const { depth } = e.game.getContext('2d'); if (!faults.size && !depth) continue;
        assert.fail(`${p1}, ${p2}, ${taps} taps, ${s.phase} ${s.phaseTicks}: ${depth} save() too many; ${[...faults].slice(0, 5).join(' ')}`);
      }
    };
    film(() => s.phase !== 'fight');
    s.wins = [1, 0]; Object.assign(f, { x: 400 }); Object.assign(o, { x: 490, hp: 1 }); if (o.carisma) o.carisma.used = true;
    e.key('KeyJ'); e.keyup('KeyJ');
    film(() => { if (s.phase === 'finish' && RULES.FINISH_BEATS.indexOf(s.phaseTicks) === s.finish.beat && s.finish.beat < taps) { e.key('KeyJ'); e.keyup('KeyJ'); } return e.sb.screen === 'fight'; });
    assert.ok(acts.has('finish') && acts.has(taps === 3 ? 'fatality' : 'finishFail'), `${p1}, ${p2}, ${taps}: ${[...acts]}`);
  }
});
