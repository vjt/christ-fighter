import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IN, RULES, STAGE } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { createFinishers } from '../../src/render/finishers.js';
import { BARS_END, createComboTracker, drawHud } from '../../src/render/hud.js';
import { createMotion } from '../../src/render/motion.js';
import { castOf } from '../../src/render/figures/cast.js';
import { computeView } from '../../src/render/view.js';
import { getChar } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { boot } from '../helpers/dom.js';
import { newFight, place, tap } from '../helpers/sim.js';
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
globalThis.document = { createElement: () => ({ getContext: () => paper().ctx }) };

const VIEW = computeView(568, 320), EDGE = [-VIEW.offX / VIEW.scale, (568 - VIEW.offX) / VIEW.scale]; // a telephone, and what it shows of the stage
// One frame of a finisher through the door: who is drawn and how, the pictures of the sheet of its scene that are put before the bodies (by where each begins in the sheet), what is written.
function frame(door, motion, s) {
  const back = paper(), front = paper();
  door.behind(back.ctx, VIEW, s);
  const actors = door.cast(s, s.fighters), cast = castOf(s, actors, actors.map((f) => motion.pose(s, f, getChar(f.charId), {})), {});
  door.over(front.ctx, VIEW, s, cast, VIEW);
  const drawn = front.all('drawImage'), sheet = drawn.filter(([img]) => img instanceof Picture).map(([, sx, , sw, sh, dx, dy, dw, dh]) => ({ sx, sw, sh, dx, dy, dw, dh }));
  const top = (c) => c.f.y + Math.max(...c.bones.map((b) => Math.max(b.y1, b.y2))); // the highest point of his bones over the floor
  return { phase: s.phase, p: s.phaseTicks, same: actors === s.fighters, who: actors.map(({ idx, x, y, facing, action, moveId, actionTick, hidden, waits, front, turn }, i) => ({ idx, x, y, facing, action, moveId, actionTick, hidden: !!hidden, waits: !!waits, front: !!front, turn: turn || 0, top: top(cast[i]) })),
    sheet, other: drawn.length - sheet.length, texts: front.all('fillText').map(([text]) => text), asked: back.said.length + front.said.length, said: front.said };
}
// The last blow of a match and its finisher, a frame a tick. `hits`: the beats that are tapped, the others pass; `skips`: he sees nothing of the last picture, only what is left of it;
// `comes`: the tick of the finisher at which the pictures of the scenes come, `never`: they do not; `door`: one that has seen other matches; `second`: it is the second of the two who wins, from the right.
async function play(chars, { hits = 3, calm = false, skips = false, more = 30, comes = null, never = false, door = null, second = false } = {}) {
  const s = place(newFight({ chars }), 620, 710), w = second ? 1 : 0, l = s.fighters[1 - w]; s.wins[w] = 1; l.hp = 5; if (l.carisma) l.carisma.used = true;
  const motion = createMotion(), bled = [], seen = [], hud = new Set(), mine = pictures.length; arrive = comes === null && !never;
  door ??= createFinishers({ calm: () => calm });
  const things = { bleed: (state, at, wait) => bled.push({ at: state.tick + wait, ...at }) };
  door.behind(paper().ctx, VIEW, s); arrive = true; // the first frame of the match: its pictures are asked for
  for (let i = 0; i < 1500 && !(s.phase === 'matchEnd' && s.phaseTicks >= more); i++) {
    const due = s.phase === 'finish' && s.finish.beat < hits && s.phaseTicks === RULES.FINISH_BEATS[s.finish.beat] - 1;
    const key = due || s.phase === 'fight' ? IN.HEAVY : 0; tap(s, second ? 0 : key, second ? key : 0);
    for (const e of s.events) door.note(e, s, things);
    if (!s.finish) continue;
    if (s.phase === 'finish' && s.phaseTicks === comes) for (const picture of pictures.slice(mine)) picture.naturalWidth = 1;
    if (!skips || s.phase !== 'fatality') seen.push(frame(door, motion, s));
    const words = paper(); drawHud(words.ctx, VIEW, s, createComboTracker(), Infinity); for (const [text] of words.all('fillText')) hud.add(text);
  }
  assert.equal(s.phase, 'matchEnd'); assert.equal(!!s.result.fatality, hits === 3); assert.equal(s.result.winner, w);
  return { s, seen, bled, hud, door, last: frame(door, motion, s), at: (phase, p) => seen.find((f) => f.phase === phase && f.p === p), from: (phase, p) => seen.filter((f) => f.phase === phase && f.p >= p) };
}
const BOX = 0, PAPER = 302, PARCEL = 559, BOW = 781, TAG = 903, SIGN = 0, FEZ = 257, PYRAMID = 374; // where each thing begins in its sheet
const has = (f, sx) => f.sheet.some((pic) => pic.sx === sx), of = (f, sx) => f.sheet.find((pic) => pic.sx === sx);

test('the pictures of the scenes of the two of a match are asked for at its first tick, once; each sheet is there, and small', async () => {
  const door = createFinishers(), from = pictures.length, asked = () => pictures.slice(from).map((picture) => picture.file), ctx = () => paper().ctx;
  const a = createMatch({ chars: ['babbo', 'asinello'] });
  door.behind(ctx(), VIEW, a); door.cast(a, a.fighters); assert.deepEqual(asked(), [], 'it stands behind a menu'); tap(a);
  door.behind(ctx(), VIEW, a); door.behind(ctx(), VIEW, a); door.cast(a, a.fighters);
  assert.deepEqual(asked(), ['assets/finishers/pacco-regalo.webp', 'assets/finishers/fuga-egitto.webp'], 'through urlOf');
  door.behind(ctx(), VIEW, newFight({ chars: ['asinello', 'babbo'] })); assert.equal(asked().length, 2, 'another match of the same two');
  door.behind(ctx(), VIEW, newFight({ chars: ['giuseppe', 'gesu'] })); assert.equal(asked().length, 2, 'In Croce is not one of these');
  for (const file of asked()) { const { size } = fs.statSync(file); assert.ok(size > 5000 && size < 60000, `${file}: ${size} bytes`); }
  assert.deepEqual(fs.readdirSync('assets/finishers').map((name) => `assets/finishers/${name}`).filter((file) => !asked().includes(file)), [], 'and no sheet is there for nobody');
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

test('when all is done one thing is still alive: once at 40, twice at 90', async () => {
  const still = (f, sx) => of(f, sx).dy, stirs = [45, 95, 107], rests = [20, 60, 80, 125];
  const parcel = await play(['babbo', 'gesu'], { more: 130 }), rest = still(parcel.at('matchEnd', 20), PARCEL);
  assert.deepEqual(rests.map((p) => still(parcel.at('matchEnd', p), PARCEL)), rests.map(() => rest)); for (const p of stirs) assert.ok(still(parcel.at('matchEnd', p), PARCEL) < rest - 4, `somebody kicks from the inside at ${p}`);
  assert.ok(parcel.from('matchEnd', 0).every((f) => has(f, TAG) && !has(f, BOW)), 'and the label goes with it');
  const calm = await play(['babbo', 'gesu'], { more: 130, calm: true });
  assert.ok(calm.from('matchEnd', 0).every((f) => still(f, PARCEL) === still(calm.at('matchEnd', 20), PARCEL)), 'less motion: the parcel is still');
  assert.deepEqual(calm.from('matchEnd', 0).filter((f) => has(f, BOW)).map((f) => f.p).filter((p) => stirs.includes(p) || rests.includes(p)), stirs, 'and its bow moves');
  const donkey = await play(['asinello', 'babbo'], { more: 130 }), bite = (p) => still(donkey.at('matchEnd', p), PYRAMID) - still(donkey.at('matchEnd', p), FEZ), jaw = bite(20); // from his fez: his head moves as he breathes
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
  assert.ok(w.x > l.x);
});

// The real page. The other tests of this file have their own canvas and pictures: these come last, with those of the page.
test('on the page: the title asks for nothing of the scenes, a match that begins asks for its own; and a scene puts only numbers on the canvas', async () => {
  const scenes = (e) => e.images.map((i) => i.src).filter((src) => src.includes('assets/finishers/')).map((src) => src.replace(/^.*\//, ''));
  const title = await boot({ hash: 'seed=1' }); await title.settle(); title.frame(3); await title.sb.look;
  for (let i = 0; i < 20; i++) { title.w = 800 + i; title.win.fire('resize'); title.frame(3); await title.settle(); } // drawn again, with the look, each time
  assert.equal(title.sb.screen, 'title'); assert.deepEqual(scenes(title), []);
  for (const [p1, p2, sheets] of [['babbo', 'gesu', ['pacco-regalo.webp']], ['asinello', 'babbo', ['fuga-egitto.webp', 'pacco-regalo.webp']]]) for (const taps of [3, 2, 1]) {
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
