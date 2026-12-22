import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IN, RULES } from '../../src/sim/constants.js';
import { createMatch } from '../../src/sim/match.js';
import { createFinishers, sceneFile } from '../../src/render/finishers.js';
import { createComboTracker, drawHud } from '../../src/render/hud.js';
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
const pictures = []; // the files of pictures that were asked for
class Picture { get naturalWidth() { return 1; } set src(url) { pictures.push(url.replace(/^.*\/(?=assets\/)/, '')); } }
globalThis.Image = Picture;
globalThis.document = { createElement: () => ({ getContext: () => paper().ctx }) };

const VIEW = computeView(568, 320), EDGE = [-VIEW.offX / VIEW.scale, (568 - VIEW.offX) / VIEW.scale]; // a telephone, and what it shows of the stage
const never = () => new Promise(() => {});
// One frame of a finisher through the door: who is drawn and how, the pictures of the sheet of its scene that are put before the bodies (by where each begins in the sheet), what is written.
function frame(door, motion, s) {
  const back = paper(), front = paper();
  door.behind(back.ctx, VIEW, s);
  const actors = door.cast(s, s.fighters), cast = castOf(s, actors, actors.map((f) => motion.pose(s, f, getChar(f.charId), {})), {});
  door.over(front.ctx, VIEW, s, cast, VIEW);
  const drawn = front.all('drawImage'), sheet = drawn.filter(([img]) => img instanceof Picture).map(([, sx, , sw, sh, , , dw, dh]) => ({ sx, sw, sh, dw, dh }));
  return { phase: s.phase, p: s.phaseTicks, same: actors === s.fighters, who: actors.map(({ idx, x, y, facing, action, moveId, actionTick, hidden, waits }) => ({ idx, x, y, facing, action, moveId, actionTick, hidden: !!hidden, waits: !!waits })),
    sheet, other: drawn.length - sheet.length, texts: front.all('fillText').map(([text]) => text), asked: back.said.length + front.said.length, said: front.said };
}
// The last blow of a match and its finisher, a frame a tick. `hits`: the beats that are tapped, the others pass; `skips`: he sees nothing of the last picture, only what is left of it;
// `comes`: the tick of the finisher at which the files of the scenes come; `door`: one that has seen other matches.
async function play(chars, { hits = 3, calm = false, load = sceneFile, skips = false, more = 30, comes = null, door = null } = {}) {
  const s = place(newFight({ chars }), 620, 710); s.wins = [1, 0]; s.fighters[1].hp = 5; if (s.fighters[1].carisma) s.fighters[1].carisma.used = true;
  const coming = [], sent = [], late = (name) => new Promise((done) => { sent.push(() => done(load(name))); }), motion = createMotion(), bled = [], seen = [], hud = new Set();
  door ??= createFinishers({ calm: () => calm, load: (name) => { coming.push((comes === null ? load : late)(name)); return coming.at(-1); } });
  const here = async () => { await Promise.allSettled(coming); await null; await null; };
  const effects = { bleed: (state, at, wait) => bled.push({ at: state.tick + wait, ...at }) };
  door.behind(paper().ctx, VIEW, s); // the match is made
  if (load !== never && comes === null) await here();
  for (let i = 0; i < 1500 && !(s.phase === 'matchEnd' && s.phaseTicks >= more); i++) {
    const due = s.phase === 'finish' && s.finish.beat < hits && s.phaseTicks === RULES.FINISH_BEATS[s.finish.beat] - 1;
    tap(s, due || s.phase === 'fight' ? IN.HEAVY : 0);
    for (const e of s.events) door.note(e, s, effects);
    if (!s.finish) continue;
    if (s.phase === 'finish' && s.phaseTicks === comes) { for (const send of sent) send(); await here(); }
    if (!skips || s.phase !== 'fatality') seen.push(frame(door, motion, s));
    const words = paper(); drawHud(words.ctx, VIEW, s, createComboTracker(), Infinity); for (const [text] of words.all('fillText')) hud.add(text);
  }
  assert.equal(s.phase, 'matchEnd'); assert.equal(!!s.result.fatality, hits === 3);
  return { s, seen, bled, hud, door, last: frame(door, motion, s), at: (phase, p) => seen.find((f) => f.phase === phase && f.p === p), from: (phase, p) => seen.filter((f) => f.phase === phase && f.p >= p) };
}
const BOX = 0, PAPER = 302, PARCEL = 559, BOW = 781, TAG = 903; // where each thing begins in its sheet
const has = (f, sx) => f.sheet.some((pic) => pic.sx === sx), of = (f, sx) => f.sheet.find((pic) => pic.sx === sx);

test('the scene of a match is asked for at its first tick, once; it has its file and its sheet, and the sheet is small', async () => {
  const asked = [], door = createFinishers({ load: (name) => { asked.push(name); return never(); } });
  const a = createMatch({ chars: ['babbo', 'gesu'] });
  door.behind(paper().ctx, VIEW, a); door.cast(a, a.fighters); assert.deepEqual(asked, [], 'it stands behind a menu'); tap(a);
  door.behind(paper().ctx, VIEW, a); door.behind(paper().ctx, VIEW, a); door.cast(a, a.fighters);
  assert.deepEqual(asked, ['pacco-regalo']);
  door.behind(paper().ctx, VIEW, newFight({ chars: ['gesu', 'babbo'] })); assert.equal(asked.length, 1, 'another match of the same two');
  door.behind(paper().ctx, VIEW, newFight({ chars: ['giuseppe', 'gesu'] })); assert.equal(asked.length, 1, 'In Croce is not one of these');
  for (const name of asked) {
    assert.ok(fs.existsSync(`src/render/finishers/${name}.js`), name);
    const { size } = fs.statSync(`assets/finishers/${name}.webp`); assert.ok(size > 5000 && size < 60000, `${name}: ${size} bytes`);
  }
  const before = pictures.length, { last } = await play(['babbo', 'gesu']);
  assert.deepEqual(pictures.slice(before), ['assets/finishers/pacco-regalo.webp'], 'through urlOf, when the file of the scene comes');
  assert.ok(has(last, PARCEL));
});

test('a scene that did not come is asked for again when the next match is made, not before; and what the scenes share is here before any of them', async () => {
  let fails = true; const asked = [], door = createFinishers({ load: (name) => { asked.push(name); return fails ? Promise.reject(new Error('no line')) : sceneFile(name); } });
  const first = newFight({ chars: ['babbo', 'gesu'] }), ctx = () => paper().ctx;
  door.behind(ctx(), VIEW, first); await null; await null; door.behind(ctx(), VIEW, first); door.cast(first, first.fighters);
  assert.deepEqual(asked, ['pacco-regalo'], 'not at every frame');
  fails = false; door.behind(ctx(), VIEW, newFight({ chars: ['babbo', 'gesu'] })); assert.deepEqual(asked, ['pacco-regalo', 'pacco-regalo']);
  const door2 = fs.readFileSync('src/render/finishers.js', 'utf8'); assert.match(door2, /import\('\.\/finishers\/kit\.js'\)\.then\(\(\) => import\(/);
  for (const name of ['pacco-regalo']) { // nothing else of theirs is new to the page when one is asked for
    const needs = [...fs.readFileSync(`src/render/finishers/${name}.js`, 'utf8').matchAll(/^import .* from '(\.[^']+)';$/gm)].map((m) => m[1]);
    assert.deepEqual(needs.filter((to) => to.startsWith('./')), ['./kit.js'], name);
  }
});

test('a scene that has not come: the finisher goes on as the game makes it, words included, and nothing breaks', async () => {
  for (const load of [never, () => Promise.reject(new Error('no line'))]) for (const hits of [3, 1]) {
    const { seen, hud, bled, s } = await play(['babbo', 'gesu'], { load, hits });
    assert.ok(seen.length > 250 && seen.every((f) => f.same && f.asked === 0), 'the two as they are, and nothing of a scene');
    assert.deepEqual(bled, []);
    const words = T.fatalities.pacco_regalo;
    assert.ok(hud.has(T.finishIt) && hud.has(words.beats[0])); assert.equal(hud.has(words.beats[2]) && hud.has(words.name), hits === 3); assert.equal(hud.has(T.finishFail), hits !== 3);
    assert.equal(s.fighters[1].action, hits === 3 ? 'finished' : 'ko');
  }
  // it comes when the finisher has begun: at its second tick, after the first beat, before the last
  for (const comes of [1, 120, 200]) {
    const first = await play(['babbo', 'gesu'], { comes });
    assert.ok(first.seen.length > 250 && first.seen.every((f) => f.same && f.asked === 0), `at ${comes}: this one stays as it began`); assert.deepEqual(first.bled, []);
    const next = await play(['babbo', 'gesu'], { door: first.door }); assert.ok(has(next.last, PARCEL) && next.last.who[1].hidden, 'and it is there for the next');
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
  // the label
  assert.ok(!has(at('fatality', 25), TAG) && has(at('fatality', 26), TAG));
  const read = from('fatality', 31).filter((f) => f.p < 112); assert.ok(read.length > 75 && read.every((f) => has(f, TAG) && f.texts.join(' ') === T.fatalities.pacco_regalo.label), 'it is read for more than a second');
  const letters = Math.max(...read[0].said.filter(([k]) => k === 'font').map(([, font]) => parseFloat(font.split(' ')[1])));
  assert.ok(letters >= 28, `on a telephone 568 wide its letters are ${letters} pixels high`);
  assert.ok(has(last, TAG) && has(last, PARCEL), 'and it stays on the parcel');
  // the courier
  const goes = from('fatality', 44).map((f) => winner(f).x), away = Math.sign(s.fighters[0].x - s.fighters[1].x);
  assert.ok(goes.every((x, i) => i === 0 || (x - goes[i - 1]) * away > 0) && winner(at('fatality', 60)).action === 'walkF' && winner(at('fatality', 60)).facing === away, 'he turns his back on it and goes');
  assert.ok(!winner(at('fatality', 43)).waits && winner(at('fatality', 43)).x === s.fighters[0].x, 'after his moment');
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

// The real page. The other tests of this file have their own canvas and pictures: these come last, with those of the page.
test('on the page: the title asks for nothing of the scenes, a match that begins asks for its own; and a scene puts only numbers on the canvas', async () => {
  const scenes = (e) => e.images.map((i) => i.src).filter((src) => src.includes('assets/finishers/')).map((src) => src.replace(/^.*\//, ''));
  const title = await boot({ hash: 'seed=1' }); await title.settle(); title.frame(3); await title.sb.look;
  for (let i = 0; i < 20; i++) { title.w = 800 + i; title.win.fire('resize'); title.frame(3); await title.settle(); } // drawn again, with the look, each time
  assert.equal(title.sb.screen, 'title'); assert.deepEqual(scenes(title), []);
  for (const [p1, p2, sheets] of [['babbo', 'gesu', ['pacco-regalo.webp']]]) for (const taps of [3, 2, 1]) {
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
