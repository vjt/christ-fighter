import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HOME, PICTURES } from '../../src/render/late.js';
import { MUSIC } from '../../src/data/music.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { VIEWPORTS, computeLayout, coveredBy } from '../../src/input/touch-layout.js';
import { callAt } from '../../src/render/arenas/school.js';
import { BACK, createStage, FAR } from '../../src/render/arenas/stage.js';
import { gustOf, sinceOf, swingOf } from '../../src/render/lights.js';
import { createCamera, floorShift } from '../../src/render/camera.js';
import { computeView } from '../../src/render/view.js';
import { STAGE } from '../../src/sim/constants.js';
import { newFight, place as put } from '../helpers/sim.js';

// What every place of the fights must be (docs/places.md says what its data mean), without a screen: canvases that paint nothing and count.
const KB = 400;   // what a place may ask of the line, pictures and all
// Counted: for every picture and rectangle drawn in a frame, the pixels of it that fall on the canvas, hidden by a later one or not; as so many canvases.
const SCREENS_A_FRAME = 4;   // with the two of them near each other
const NEAR = [[715, 885], [50, 190], [1410, 1550]];   // in the middle and at both ends
// each: wide, high, pixels to a point, and the phone whose thumbs are on it (or none)
const SCREENS = [...VIEWPORTS.flatMap((v) => [[v.w, v.h, 2, v], [v.w, v.h, 1, null]]), [1920, 1080, 1, null], [1920, 1080, 2, null], [2560, 1080, 1, null]];
const places = Object.fromEntries(await Promise.all(['stable', ...Object.keys(PICTURES)].map(async (id) => [id, (await import(`../../src/render/arenas/${id}.js`)).default])));
// The stable as it was before a plane could be kept in parts: the memory no place may pass.
const WHOLE = { ...places.stable, planes: places.stable.planes.map(({ parts, ...p }) => p) };

// How wide and high a picture is, from the head of its file.
function sizeOf(file) {
  const b = fs.readFileSync(file), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  const bits = b.readUInt32LE(21); return { w: 1 + (bits & 0x3fff), h: 1 + ((bits >> 14) & 0x3fff) }; // VP8L
}
const fileOf = (id, name) => `assets/arenas/${id}/${name}.webp`;
const picturesOf = (p) => [...p.planes, p.lamp].filter((x) => x.picture).map((x) => x.picture);

// A stage on canvases that paint nothing. The one it is drawn on counts: `log` is what is asked of it, and `frame()` says how many pixels were laid on it. `made` are the others.
function onPaper(place, [w, h, dpr, thumbs], { calm = false, blows, get = (file) => ({ ...sizeOf(file), get naturalWidth() { return this.w; }, complete: true, decode: async () => {} }) } = {}) {
  const made = [], log = [], nothing = () => {};
  let m = [1, 0, 0, 1, 0, 0], laid = 0; const kept = [], W = w * dpr, H = h * dpr;
  const by = ([a, b, c, d, e, f]) => { const [A, B, C, D, E, F] = m; m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; };
  // the rectangle as it is asked, turned and sheared as the canvas is: of its four corners, what the four edges of the canvas leave
  const lays = (x, y, dw, dh) => {
    let at = [[x, y], [x + dw, y], [x + dw, y + dh], [x, y + dh]].map(([px, py]) => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]]);
    for (const [axis, edge, side] of [[0, 0, 1], [0, W, -1], [1, 0, 1], [1, H, -1]]) {
      const left = [];
      at.forEach((p, i) => {
        const q = at[(i + 1) % at.length], a = (p[axis] - edge) * side, b = (q[axis] - edge) * side;
        if (a >= 0) left.push(p);
        if ((a >= 0) !== (b >= 0)) left.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
      });
      at = left;
    }
    laid += Math.abs(at.reduce((sum, p, i) => sum + p[0] * at[(i + 1) % at.length][1] - at[(i + 1) % at.length][0] * p[1], 0)) / 2;
  };
  const moves = {
    save: () => kept.push(m), restore: () => { m = kept.pop() ?? m; }, setTransform: (...t) => { m = t; }, transform: (...t) => by(t), translate: (x, y) => by([1, 0, 0, 1, x, y]), scale: (x, y) => by([x, 0, 0, y, 0, 0]),
    rotate: (a) => by([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), drawImage: (...a) => lays(...(a.length > 8 ? a.slice(5) : a.length > 4 ? a.slice(1) : [a[1], a[2], a[0].width, a[0].height])), fillRect: lays,
  };
  const sheet = (into) => new Proxy({}, { get: (_, k) => (String(k).startsWith('create') ? () => ({ addColorStop: nothing }) : k === 'measureText' ? () => ({ width: 10 }) : (...a) => { if (into) { into.push([k, ...a]); moves[k]?.(...a); } }), set: (_, k, v) => { into?.push([`=${String(k)}`, v]); return true; } });
  globalThis.document = { createElement: () => { const cv = { width: 300, height: 150, getContext: () => sheet(null) }; made.push(cv); return cv; } };
  const camera = createCamera({ calm: () => calm });
  const stage = createStage({ camera, calm: () => calm, get, blows }); stage.enter(place);
  camera.resize(w, h, thumbs ? coveredBy(computeLayout(thumbs)) : undefined);
  const ctx = sheet(log);
  // a frame with the two of them at `x0` and `x1`, at that tick of their match: what it asks, and how many screens of pixels
  const frame = (x0, x1, tick = 0) => {
    const state = put(newFight({ chars: ['babbo', 'babbo'] }), x0, x1); state.tick = tick;
    camera.cut(); camera.tick(state);
    const view = camera.view(); log.length = 0; laid = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); stage.draw(ctx, view, state); stage.front(ctx, view);
    return { calls: log.length - 1, screens: laid / (W * H), zoom: view.zoom };
  };
  return { stage, camera, made, log, ctx, frame, fit: () => stage.resize(w, h, dpr, computeView(w, h)) };
}
const name = ([w, h, dpr, thumbs]) => `${w}x${h}@${dpr}${thumbs ? ' touch' : ''}`;
const settle = () => new Promise((r) => { setTimeout(r, 0); });
// The tick of the first four minutes at which most of what comes and goes in a place is there.
const fullest = (p) => { let most = 0, at = 0; for (let t = 0; t < 14400; t++) { const n = p.planes.filter((x) => x.moves?.(t)).length; if (n > most) { most = n; at = t; } } return at; };

for (const [id, p] of Object.entries(places)) {
  test(`${id}: what it is called, its piece, its two lamps, the light of its night`, () => {
    assert.equal(p.id, id); assert.equal(p.music, id); assert.ok(MUSIC[id], 'its piece is in data/music.js');
    assert.equal(p.lamps.length, 2, 'two lamps: the bodies are lit by two, everywhere');
    for (const lamp of p.lamps) {
      const [x, y] = lamp.hook ? [lamp.hook[0], lamp.hook[1] + lamp.cord] : [lamp.x, lamp.y];
      assert.ok(x > STAGE.WALL_L && x < STAGE.WALL_R && y > 100 && y < FAR - 100, `a lamp at ${x}, ${y}`);
      if (lamp.hook) assert.ok(lamp.cord > 0 && p.lamp.box?.length === 4 && (typeof p.lamp.paint === 'function') !== !!p.lamp.picture, 'one that hangs has a cord and a picture of its own');
    }
    const { color, glow, reach, steady, waves } = p.lamp;
    assert.ok(Number.isInteger(color) && glow.length > 1 && reach > 0 && steady > 0 && steady + waves.reduce((s, [much]) => s + Math.abs(much), 0) <= 1, 'the light of a lamp is never more than all of it');
    assert.ok(Number.isInteger(p.night.sky) && p.night.bounce >= 0 && p.night.bounce <= 1);
  });

  test(`${id}: its planes, from the farthest to the nearest, and its pictures within ${KB} kB`, () => {
    const behind = p.planes.filter((x) => !x.front), floor = behind.findIndex((x) => x.far === null), back = p.back ?? BACK;
    assert.ok(back > 0 && back <= BACK, 'its wall stands where the floor begins, or nearer');
    assert.equal(behind.filter((x) => x.far === null).length, 1, 'one floor');
    assert.deepEqual(p.planes.map((x) => !!x.front), p.planes.map((_, i) => i >= behind.length), 'what is before the bodies comes last');
    behind.forEach((x, i) => { if (x.far !== null) assert.ok(i < floor ? x.far > back || (x.sealed && x.far === back) : x.far <= back && x.far >= 0, `${x.id}: ${x.far}, ${i < floor ? 'behind the wall' : 'standing on the floor'}`); });
    const far = p.planes.map((x) => x.far ?? back); assert.deepEqual(far, [...far].sort((a, b) => b - a), 'from the farthest');
    for (const x of p.planes.filter((y) => y.front)) assert.ok(x.far < 0, `${x.id} is nearer than they are`);
    assert.equal(new Set(p.planes.map((x) => x.id)).size, p.planes.length);
    for (const x of p.planes.filter((y) => y.parts)) { // two parts that touch would meet on a thing, or lay a point twice
      const ends = x.parts.map(([l, t, r, b]) => [l ?? -Infinity, t ?? -Infinity, r ?? Infinity, b ?? Infinity]);
      for (const [l, t, r, b] of ends) assert.ok(r > l && b > t, `${x.id}: a part with nothing in it`);
      ends.forEach((a, i) => ends.slice(i + 1).forEach((b) => assert.ok(a[0] - b[2] >= 2 || b[0] - a[2] >= 2 || a[1] - b[3] >= 2 || b[1] - a[3] >= 2, `${x.id}: parts ${a} and ${b} touch`)));
    }
    for (const x of p.planes.filter((y) => y.sealed)) assert.ok(x.through && x.far >= back, `${x.id} is seen through an opening`);
    for (const x of p.planes.filter((y) => y.moves)) assert.ok(x.box && x.far !== null, `${x.id} moves, and is kept whole`);
    for (const x of p.planes.filter((y) => y.sways)) assert.ok(x.box && x.far !== null && !x.sealed && !x.alive, `${x.id} hangs from its top edge, and nothing else is drawn on it`);
    let bytes = 0;
    for (const x of p.planes) {
      assert.ok((typeof x.paint === 'function') !== !!x.picture, `${x.id} is painted or is a picture`);
      if (x.paint) assert.ok(Number.isInteger(x.seed), `${x.id} has its dice`);
      if (!x.picture) continue;
      assert.equal(x.box?.filter(Number.isFinite).length, 4, `${x.id}: where the picture is`);
      const { w, h } = sizeOf(fileOf(id, x.picture)), [l, t, r, b] = x.box, [cols, rows] = x.poses ?? [1, 1];
      assert.ok(Math.abs(w / cols / (h / rows) / ((r - l) / (b - t)) - 1) < 0.01, `${x.id}: the picture is ${w}x${h}, its place ${r - l}x${b - t}`);
      if (x.poses) assert.ok(x.moves && w % cols === 0 && h % rows === 0, `${x.id}: a pose is a whole number of pixels, and what moves says which one is shown`);
    }
    for (const name of new Set(picturesOf(p))) bytes += fs.statSync(fileOf(id, name)).size;
    assert.ok(bytes <= KB * 1024, `${bytes} bytes of pictures`);
    assert.deepEqual(fs.existsSync(`assets/arenas/${id}`) ? fs.readdirSync(`assets/arenas/${id}`).sort() : [], [...new Set(picturesOf(p))].map((n) => `${n}.webp`).sort(), 'no picture that nothing shows');
  });

  test(`${id}: what is behind all and the floor reach both sides of the screen, also of one that is four times as wide as it is high, wherever the two are, and in a shot too`, () => {
    const back = p.planes.find((x) => x.far !== null && !x.through), floor = p.planes.find((x) => x.far === null);
    for (const thumbs of [0, 160]) for (let wide = 1.5; wide <= 4; wide += 0.125) {
      const camera = createCamera(), h = 390, w = wide * h; camera.resize(w, h, { left: thumbs, right: thumbs });
      const covers = (what) => {
        const { offX, scale } = camera.view(), at = camera.look(), l = -offX / scale, r = l + w / scale;
        for (const [x, goes] of [[back, at * back.far], [floor, floorShift(at, FAR)]]) assert.ok((x.box?.[0] ?? -Infinity) + goes <= l - 12 + 1e-6 && (x.box?.[2] ?? Infinity) + goes >= r + 12 - 1e-6, `${wide.toFixed(2)}:1, ${what}: ${x.id} from ${x.box?.[0] + goes} to ${x.box?.[2] + goes}, the screen from ${l} to ${r}`);
      };
      for (let a = STAGE.WALL_L; a < STAGE.WALL_R; a += 100) for (let b = a + 50; b <= Math.min(STAGE.WALL_R, a + STAGE.APART); b += 100) {
        camera.hold(null); camera.cut(); camera.tick({ fighters: [a, b].map((x) => ({ x, y: 0, charId: 'babbo' })) }); covers(`${a} and ${b}`); camera.hold({ zoom: 1.2, x: a, rise: 0 }); covers(`a shot of ${a}`);
      }
    }
  });

  test(`${id}: on every screen no more memory than the stable took whole, no more than ${SCREENS_A_FRAME} screens of pixels in a frame, no more asked of the canvas than the stable asks`, async () => {
    for (const screen of SCREENS) {
      const [mine, stable, before] = [p, places.stable, WHOLE].map((x) => onPaper(x, screen));
      await settle(); mine.fit(); stable.fit(); before.fit();
      assert.ok(mine.stage.ready && mine.stage.memory > 0 && mine.stage.memory <= before.stage.memory, `${name(screen)}: ${mine.stage.memory} bytes against ${before.stage.memory}`);
      for (const at of NEAR.flatMap((two) => [0, 100, fullest(p)].map((tick) => [...two, tick]))) { // when nothing moves, when all that lives there does, and when most of what comes and goes is there
        const [is, was] = [mine, stable].map((one) => one.frame(...at));
        assert.equal(is.zoom, 1);
        assert.ok(is.screens <= SCREENS_A_FRAME, `${name(screen)} at ${at}: ${is.screens.toFixed(2)} screens`);
        assert.ok(is.calls <= was.calls, `${name(screen)} at ${at}: ${is.calls} calls and settings against ${was.calls}`);
      }
    }
  });
}

// How bright a colour is: 0 to 1, by the luminance of its light.
const bright = (hex) => [[16, 0.2126], [8, 0.7152], [0, 0.0722]].reduce((sum, [at, part]) => { const c = ((hex >> at) & 255) / 255; return sum + part * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }, 0);
test('the light on the bodies in 3D has another colour in each place, and is as strong in all: the painted ones are as light in one as in another', () => {
  const step = bright(0x808080) - bright(0x7f7f7f); // a colour is a whole number of steps
  for (const [id, { lamp, night }] of Object.entries(places)) for (const [what, is, as] of [['lamp', lamp.color, places.stable.lamp.color], ['night', night.sky, places.stable.night.sky]]) assert.ok(Math.abs(bright(is) - bright(as)) < step, `${id}: its ${what} is ${bright(is).toFixed(3)} bright, that of the stable ${bright(as).toFixed(3)}`);
});

test('everybody has a home, and it is a place', () => {
  for (const id of ROSTER_ORDER) assert.ok(places[HOME[id]], `${id} lives in ${HOME[id]}`);
});

// The renderer asks for the pictures of a place before the file of the place is here to name them (src/render/renderer.js).
test('the pictures of each place away from the stable are in the table of the first page as its file names them: all, no other, and each is a file', () => {
  const away = Object.keys(PICTURES); assert.deepEqual(away.toSorted(), fs.readdirSync('assets/arenas').sort());
  for (const id of away) {
    assert.deepEqual([...PICTURES[id]].sort(), [...new Set(picturesOf(places[id]))].sort(), id);
    assert.deepEqual(fs.readdirSync(`assets/arenas/${id}`).sort(), PICTURES[id].map((name) => `${name}.webp`).sort(), `the folder of ${id}`);
  }
});

test('the pictures of a place are asked for before one goes there, and it is painted at once; one whose picture fails does not come; without them nothing is drawn until they are here', async () => {
  const waiting = [], held = (one) => one.made.reduce((sum, cv) => sum + cv.width * cv.height * 4, 0);
  const never = () => { const img = { complete: false, naturalWidth: 0, on: {}, addEventListener(what, f) { (this.on[what] ??= []).push(f); }, decode: async () => {} }; waiting.push(img); return img; };
  const comes = (img) => { Object.assign(img, { complete: true, naturalWidth: 2400 }); img.on.load.forEach((f) => f()); };
  const one = onPaper(places.stable, SCREENS.find(([w, , , thumbs]) => w === 844 && thumbs), { get: never }); one.fit();
  const before = held(one), asked = one.frame(600, 1000).calls; assert.ok(before > 1e7 && one.stage.memory === before && asked > 0);
  const late = { ...places.stable, id: 'late', planes: [{ id: 'all', far: 1, clear: false, picture: 'all', box: [-400, -300, 2000, 400] }, { id: 'floor', far: null, clear: false, seed: 1, paint() {} }], lamps: [{ x: 500, y: 196 }, { x: 1100, y: 196 }] };
  const came = []; one.stage.ask(late).then((it) => came.push(['late', it]));
  assert.ok(one.stage.ready && one.stage.place === places.stable);
  comes(waiting[0]); await settle();
  assert.deepEqual(came, [['late', true]]); assert.equal(one.stage.ask(late), one.stage.ask(late), 'asked for once');
  assert.ok(one.stage.place === places.stable && held(one) === before); assert.equal(one.frame(600, 1000).calls, asked, 'the stable is drawn as it was');
  one.stage.enter(late);
  assert.ok(one.stage.ready && one.stage.place === late && held(one) > 0 && held(one) < before, `${held(one)} bytes held, of ${before}`); assert.equal(waiting.length, 1, 'with the pictures it had');
  assert.ok(one.frame(600, 1000).calls > 0); assert.deepEqual(one.stage.lamps().map(({ x }) => Math.round(x)), [500, 1100]);
  // one whose picture fails again and again is given up, and so is one when another is asked for, or none
  one.stage.ask({ ...late, id: 'lost' }).then((it) => came.push(['lost', it]));
  for (let i = 1; i <= 3; i++) { waiting[1].fails = i; waiting[1].on.error.forEach((f) => f()); } // as picture.js counts them
  await settle(); assert.deepEqual(came.at(-1), ['lost', false]); assert.ok(one.stage.ready && one.stage.place === late && waiting[1].onerror === null);
  one.stage.ask({ ...late, id: 'first' }).then((it) => came.push(['first', it])); one.stage.ask({ ...late, id: 'second' }).then((it) => came.push(['second', it])); one.stage.ask(null);
  await settle(); assert.deepEqual(came.slice(-2), [['first', false], ['second', false]]); assert.ok(one.stage.ready && one.stage.place === late);
  // nowhere: nothing is held, nothing is drawn
  one.stage.enter(null); assert.ok(held(one) < 1e6 && !one.stage.ready && one.frame(600, 1000).calls === 0, `${held(one)} bytes held`);
  // a place that was not asked for first: its pictures are, and it is drawn when they are here
  const other = { ...late, id: 'other' }; one.stage.enter(other); one.fit();
  assert.ok(!one.stage.ready && one.stage.place === other); assert.equal(one.frame(600, 1000).calls, 0);
  comes(waiting.at(-1)); await settle(); assert.ok(one.stage.ready && one.frame(600, 1000).calls > 0);
});

// A blow that shakes the stage, as impact.js keeps it (src/render/lights.js says what the lights do with it), and what is seen of the lights in a frame of `one`: how far
// each lantern that hangs is turned, where the pools are laid, what the game is told of the lamps, the shade on each flame that is low ([how dark, x, y, how wide]),
// how strong each small flame is, and how much is asked of the canvas.
const BLOW = { born: 100, much: 1, way: 1, at: 700 }, PHONE = [844, 390, 2, null], MIDDLE = [715, 885];
function lit(one, tick) {
  const { calls } = one.frame(...MIDDLE, tick), reach = one.stage.place.lamp.reach, [glow, , shade] = one.made, drawn = one.log.map((e, i) => [e, one.log[i - 1]]), draws = drawn.filter(([[k, cv]]) => k === 'drawImage' && cv === glow);
  return {
    calls, turns: one.log.filter(([k]) => k === 'rotate').map(([, a]) => a), lamps: one.stage.lamps(),
    pools: draws.filter(([[, , , , w]]) => w === 2 * reach).map(([[, , x, y]]) => [x + reach, y + reach]),
    shades: drawn.filter(([[k, cv]]) => k === 'drawImage' && cv === shade).map(([[, , x, y, w], [k, alpha]]) => { assert.equal(k, '=globalAlpha'); return [alpha, x + w / 2, y + w / 2, w]; }),
    flames: draws.filter(([[, , , , w]]) => w !== 2 * reach).map(([, [k, alpha]]) => { assert.equal(k, '=globalAlpha'); return alpha; }),
  };
}
const same = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} against ${b}`);

for (const id of ['workshop', 'stable']) test(`a blow that shakes the ${id} sends its lanterns out on their cords, the way it went, and their flames are low: the pools and what the game is told of the lamps go with them`, async () => {
  const p = places[id], { sway, gutter, steady } = p.lamp, hooks = p.lamps.map(({ hook }) => hook), cord = p.lamps[0].cord;
  assert.ok(sway[0] > 0.1 && sway[0] < 0.4 && sway[2] > sway[1] && gutter[0] > 0 && gutter[0] < 1, 'they swing as lanterns do, and no flame goes out');
  assert.ok(Math.abs(sway[1] / Math.sqrt(cord) - places.workshop.lamp.sway[1] / Math.sqrt(places.workshop.lamps[0].cord)) < 0.1, 'a shorter cord swings faster, as a pendulum does');
  const [plain, one] = [undefined, () => [BLOW]].map((blows) => onPaper(p, PHONE, { blows })); await settle(); plain.fit(); one.fit();
  const rest = lit(plain, 0); assert.equal(rest.pools.length, 2, 'both are on this screen'); assert.deepEqual(rest.turns, []);
  for (const tick of [0, 99, 100, 104, 110, 118, 126, 140, 160, 200, 259, 280, 400]) {
    const was = lit(plain, tick), is = lit(one, tick), since = hooks.map(([x]) => sinceOf(tick, BLOW, x)), a = since.map((t) => swingOf(t, BLOW, sway)), left = since.map((t) => gustOf(t, BLOW, gutter));
    assert.deepEqual(is.turns, a.filter(Boolean).map((x) => -x), `tick ${tick}: each is turned round its hook as far as it hangs out`);
    hooks.forEach(([x, y], i) => {
      same(is.lamps[i].x - was.lamps[i].x, cord * Math.sin(a[i]), `tick ${tick}, lamp ${i}: where its light is`); same(is.lamps[i].y, y + cord * Math.cos(a[i]), `tick ${tick}, lamp ${i}: and how high`);
      same(is.pools[i][0] - was.pools[i][0], cord * Math.sin(a[i]), `tick ${tick}, lamp ${i}: its pool`); same(is.pools[i][1], is.lamps[i].y, `tick ${tick}, lamp ${i}: its pool, how high`);
      same(is.lamps[i].power, was.lamps[i].power * left[i], `tick ${tick}, lamp ${i}: how strong it is`);
    });
    const low = hooks.map((_, i) => i).filter((i) => left[i] < 1); assert.equal(is.shades.length, low.length, `tick ${tick}: a shade on each flame that is low, and on no other`);
    low.forEach((i, n) => { const [dark, x, y, wide] = is.shades[n]; same(dark, 1 - left[i], `tick ${tick}, lamp ${i}: as dark as it has lost`); same(x, is.pools[i][0], `tick ${tick}, lamp ${i}: on its flame`); same(y, is.pools[i][1], `tick ${tick}, lamp ${i}: on its flame`); assert.equal(wide, gutter[2]); });
    assert.equal(is.calls - was.calls, 4 * is.turns.length + 2 * low.length + (left[0] !== left[1] ? 1 : 0), `tick ${tick}: one that swings is turned about its hook, four calls more than the one picture it is at rest; a shade and how dark it is for each flame that is low, one setting more when the two flames differ; nothing more at rest`);
  }
  // the blow went to our right at 700: the nearer one answers first, to our right; both swing back; then both hang still
  const late = hooks.map(([x]) => Math.abs(x - BLOW.at) / 40); assert.ok(late[0] + 2 < late[1], `it comes to them after ${late} ticks`);
  const first = lit(one, 100 + Math.ceil(late[0]) + 1), out = lit(one, 100 + Math.ceil(late[1]) + Math.round(sway[1] / 6)), back = lit(one, 100 + Math.ceil(late[0]) + Math.round(0.75 * sway[1])); // early in its first swing; three quarters through it
  assert.equal(first.turns.length, 1, 'only the nearer one, the blow is on its way to the other'); assert.ok(out.turns.every((t) => t < 0) && out.lamps.every((l, i) => l.x > rest.lamps[i].x), 'out to our right');
  assert.ok(back.lamps[0].x < rest.lamps[0].x, 'and back past straight down');
  assert.ok(lit(one, 100 + 10).lamps[0].power < 0.9 * lit(plain, 110).lamps[0].power && steady > 0, 'its flame is low at once');
  assert.deepEqual(lit(one, 400), lit(plain, 400), 'then all is as it was');
});

test('what sways hangs from the top edge of its plane, each part by itself and never more than it may; with less motion all of it hangs straight', async () => {
  for (const [id, p] of Object.entries(places)) for (const plane of p.planes.filter((x) => x.sways)) for (const calm of [false, true]) {
    const one = onPaper(p, SCREENS[0], { calm }), [much] = plane.sways, top = plane.box[1], seen = []; await settle(); one.fit();
    for (let tick = 1; tick < 600; tick += 7) {
      one.frame(715, 885, tick); let lean = 0, goes = 0; const all = [];
      for (const [what, a, b, c, d, e, f] of one.log) if (what === 'transform' && c && a === 1 && b === 0 && d === 1 && f === 0 && Math.abs(e + c * top) < 1e-9) { goes += e; lean += c; all.push(lean); assert.ok(Math.abs(lean) <= much + 1e-9 && Math.abs(goes + lean * top) < 1e-9, `${id}, ${plane.id} at ${tick}: ${lean}`); }
      seen.push(all);
    }
    if (calm) { assert.ok(seen.every((all) => !all.length), `${id}: it hangs straight`); continue; }
    assert.ok(seen.every((all) => all.length === plane.parts.length && new Set(all.map((v) => v.toFixed(4))).size > 1), `${id}: each part by itself`);
    plane.parts.forEach((_, i) => { const mine = seen.map((all) => all[i]); assert.ok(Math.max(...mine) > much / 2 && Math.min(...mine) < -much / 2, `${id}: to one side and to the other`); });
  }
});
test('a leaf that stands ajar goes with the lamps that hang: a blow opens it and shuts it, never as far as its frame on either side; with less motion it stands, and all that lives in its place', async () => {
  const p = places.newsroom, { swings: [x, much], box: [free, , hinge] } = p.planes.find(({ id }) => id === 'door'), [from, to] = p.planes.find(({ through }) => through).through;
  assert.ok(hinge === x && x === to && free > from, 'its hinges are on the frame, and it is not shut');
  const [one, still] = [false, true].map((calm) => onPaper(p, PHONE, { calm, blows: () => [BLOW] })); await settle(); one.fit(); still.fit(); const seen = [];
  for (let tick = 99; tick < 300; tick++) {
    one.frame(...MIDDLE, tick); const out = swingOf(sinceOf(tick, BLOW, x), BLOW, p.lamp.sway) * much, is = one.log.filter(([what, a, b, c, d]) => what === 'transform' && a !== 1 && b === 0 && c === 0 && d === 1);
    assert.equal(is.length, out ? 1 : 0, `tick ${tick}`); if (!out) continue;
    const [[, a, , , , e]] = is; same(a * x + e, x, `tick ${tick}: its hinges stay`); same(a, 1 - out, `tick ${tick}: how wide it is`); seen.push(a * free + e);
  }
  assert.ok(Math.min(...seen) > from + 2 && Math.min(...seen) < free - 5 && Math.max(...seen) > free + 5 && Math.max(...seen) < to - 20, `its free edge goes from ${Math.min(...seen)} to ${Math.max(...seen)}`);
  const at = (tick) => { still.frame(...MIDDLE, tick); return structuredClone(still.log.map((e) => e.map((v) => (typeof v === 'object' ? null : v)))); }; assert.deepEqual(at(110), at(400));
});
// What comes and goes (`moves`) goes by a clock of its own: the ticks of the match, but for those of a super and of a finisher.
test('the clock of what comes and goes in a place stands still during a super and a finisher, begins again with a match, and with less motion never goes; what is nowhere is not drawn', async () => {
  const asked = [], it = { id: 'it', far: BACK, clear: true, seed: 1, box: [780, 200, 820, 240], paint() {}, moves: (t) => { asked.push(t); return t < 15 ? null : t < 25 ? undefined : [1, 0, 0, 1, t, 0]; } };
  const p = { ...places.stable, id: 'moving', planes: [...places.stable.planes.filter((x) => !x.front), it] }, bare = { ...p, planes: p.planes.slice(0, -1) };
  const [SUPER] = Object.entries(getChar('babbo').moves).find(([, m]) => m.kind === 'super');
  for (const calm of [false, true]) {
    const [one, none] = [p, bare].map((x) => onPaper(x, PHONE, { calm })); await settle(); one.fit(); none.fit(); asked.length = 0;
    const state = put(newFight({ chars: ['babbo', 'babbo'] }), ...MIDDLE), drawn = [];
    const at = (tick, change = {}, who = {}) => { const s = Object.assign(state, { tick, phase: 'fight', freeze: 0 }, change); Object.assign(s.fighters[0], { action: 'idle', moveId: null }, who); drawn.push([one, none].map((x) => { x.log.length = 0; x.stage.draw(x.ctx, x.camera.view(), s); return x.log.filter(([k]) => k === 'drawImage').length; }).reduce((a, b) => a - b)); };
    at(10); at(20); at(30, { freeze: 9 }); at(40, {}, { action: 'attack', moveId: SUPER }); at(50, { phase: 'finish' }); at(60, { phase: 'fatality' }); at(70); at(75, {}, { action: 'attack', moveId: 'L' });
    assert.deepEqual(asked, calm ? Array(8).fill(0) : [10, 20, 20, 20, 20, 20, 30, 35]); assert.deepEqual(drawn, calm ? Array(8).fill(0) : [0, 1, 1, 1, 1, 1, 1, 1]);
    if (!calm) assert.ok(one.log.some(([k, ...m]) => k === 'transform' && String(m) === '1,0,0,1,35,0'), 'and it is where it says');
    asked.length = 0; const other = newFight({ chars: ['babbo', 'babbo'] }); other.tick = 5; one.stage.draw(one.ctx, one.camera.view(), other); assert.deepEqual(asked, [calm ? 0 : 5], 'another match');
  }
});
// What lives in a place knows where the fight is, and hears a blow.
test('what moves is told the middle of the two and the last blow that shook the stage; not a new one during a super; with less motion it hears nothing; a pose is a cell of its sheet, and as much of it is laid as it says', async () => {
  const asked = [], it = { id: 'it', far: BACK, clear: true, picture: 'sheet', box: [-10, -20, 10, 0], poses: [4, 2], moves: (t, seen) => { asked.push([t, { ...seen }]); return [1, 0, 0, 1, 800, 300, 6, 0.5]; } };
  const p = { ...places.stable, id: 'lives', planes: [...places.stable.planes.filter((x) => !x.front), it] }, [SUPER] = Object.entries(getChar('babbo').moves).find(([, m]) => m.kind === 'super');
  const blows = [], get = () => ({ naturalWidth: 80, naturalHeight: 40, complete: true, decode: async () => {} });
  for (const calm of [false, true]) {
    const one = onPaper(p, PHONE, { calm, blows: () => blows, get }); await settle(); one.fit(); asked.length = 0; blows.length = 0;
    const state = put(newFight({ chars: ['babbo', 'babbo'] }), 600, 800), at = (tick, who = {}) => { Object.assign(state, { tick, phase: 'fight', freeze: 0 }); Object.assign(state.fighters[0], { action: 'idle', moveId: null }, who); one.log.length = 0; one.stage.draw(one.ctx, one.camera.view(), state); return asked.at(-1); };
    const [, first] = at(10); assert.equal(first.since, Infinity, 'no blow yet'); if (!calm) assert.equal(first.x, 700);
    blows.push({ ...BLOW, born: 12, at: 650 }); const [, then] = at(20); if (!calm) { assert.equal(then.at, 650); assert.ok(then.since >= 0 && then.since <= 10, `${then.since} ticks ago`); }
    blows.push({ ...BLOW, born: 25, at: 900 }); const [t, during] = at(30, { action: 'attack', moveId: SUPER }); if (!calm) { assert.equal(t, 20); assert.deepEqual(during, then, 'during a super nothing new is told'); }
    put(state, 900, 1000); for (let tick = 31; tick < 130; tick++) at(tick); if (!calm) assert.ok(Math.abs(asked.at(-1)[1].x - 950) < 1, `it looks after them: ${asked.at(-1)[1].x}`);
    if (calm) assert.ok(asked.every(([tick, seen]) => tick === 0 && seen.since === Infinity && seen.x === 800), 'with less motion the fight does not turn its head');
    const [, cv, x, y, w, h] = one.log.find((e) => e[0] === 'drawImage' && e.length === 10); assert.deepEqual([x, y, w, h], [2 * cv.width / 4, cv.height / 2, cv.width / 4, cv.height / 2], 'the seventh of eight');
    assert.ok(one.log.some(([k, v]) => k === '=globalAlpha' && v === 0.5));
  }
});
test('the observatory: two of its cats walk, never both at once, and rest for as long as it takes to forget them; on the ledge no paw slides; the others stay; the nearest of those at rest starts at a blow; no two ends of the round are different', () => {
  const p = places.observatory, of = (id) => p.planes.find((x) => x.id === id).moves, ROUND = 9000, QUIET = { x: 800, since: Infinity, at: 0 }, ginger = (t, seen = QUIET) => of('ginger')(t, seen) ?? of('ginger-up')(t, seen).with(6, of('ginger-up')(t, seen)[6] + 100);
  const spans = (cat) => { const all = []; let was = cat(0).join(); for (let t = 1; t < ROUND; t++) { const is = cat(t).join(); if (is !== was) { if (t - (all.at(-1)?.[1] ?? -Infinity) > 250) all.push([t, t]); else all.at(-1)[1] = t; } was = is; } return all; };
  const walks = [(t) => of('tux')(t, QUIET), ginger].map(spans), all = walks.flat().sort((a, b) => a[0] - b[0]); for (const own of walks) assert.equal(own.length, 4);
  all.slice(1).forEach(([from], i) => assert.ok(from > all[i][1] + 60, `one goes at ${from}, the other has stood since ${all[i][1]}`));
  for (const own of walks) assert.equal(new Set(own.slice(1).map(([from], i) => Math.round((from - own[i][1]) / 200))).size, 3, 'no two rests are as long');
  assert.deepEqual(of('tux')(ROUND, QUIET), of('tux')(0, QUIET)); assert.deepEqual(ginger(ROUND), ginger(0)); // and so it goes round
  const way = Array.from({ length: ROUND }, (_, t) => of('tux')(t, QUIET)); way.slice(1).forEach((is, t) => { const far = Math.abs(is[4] - way[t][4]); assert.ok(far < 2.31 && is[5] === way[0][5], `${far} units at ${t}`); const [from, to] = [way[t], is].map((v) => v[6] - (v[0] > 0 ? 0 : 31)); if (far && from < 20 && to < 20) assert.ok(Math.abs(far - 31.2 / 20) < 1e-9 && to === (from + 1) % 20, `at ${t} a paw slides`); }); // he is painted twice: 31 poses for each way
  const deepest = Math.max(...Array.from({ length: ROUND }, (_, t) => ginger(t)[5])); assert.ok(deepest < FAR - 30, 'none of them comes to the floor');
  for (const [at, who] of [[540, 'tux'], [330, 'ginger'], [900, 'black'], [1230, 'white'], [1340, 'calico'], [1470, 'cream'], [0, 'tortie']]) {
    const start = Object.fromEntries(['tux', 'ginger', 'black', 'white', 'calico', 'cream', 'tortie'].map((id) => { const cat = id === 'ginger' ? ginger : of(id); return [id, cat(100, { ...QUIET, since: 5, at })[5] - cat(100, QUIET)[5]]; }));
    assert.deepEqual(Object.keys(start).filter((id) => start[id]), [who], `a blow at ${at}`); assert.ok(start[who] < 0, 'up, not down');
  }
});
test('the school: they ring him in turn, and a van goes by; it comes from behind the wall and goes behind it, stops with all of its name in one casement, and no more of it is drawn than the windows show', async () => {
  const p = places.school, van = p.planes.find(({ id }) => id === 'van'), [L, , R] = van.box, [from, to] = van.through, way = Array.from({ length: 4 * 3600 }, (_, t) => van.moves(t)?.[4] ?? null), calls = way.map((_, t) => callAt(t)), begins = (all) => all.flatMap((x, t) => (x !== null && (all[t - 1] ?? null) === null ? [t] : []));
  assert.deepEqual(begins(calls).map((t) => calls[t].who), [0, 1, 0, 1, 0, 1]); assert.ok(calls.every((c) => c === null || (c.since >= 0 && c.since < 300)));
  assert.equal(begins(way).length, 4); for (const [n, t] of begins(way).entries()) {
    let end = t; while (way[end] !== null) end += 1; const all = way.slice(t, end), steps = all.slice(1).map((x, i) => all[i] - x), stood = all.filter((x) => x === 0).length;
    assert.ok(L + all[0] > to && R + all.at(-1) < from + 3, `it is out of sight at ${all[0]} and at ${all.at(-1)}`); assert.ok(steps.every((d, i) => d >= 0 && d < 3.001 && Math.abs(d - (steps[i - 1] ?? d)) < 0.1), 'always to our left, and no jerk');
    assert.ok(n % 2 ? stood <= 1 : stood === 240, `it stands for ${stood} ticks`);
  }
  const one = onPaper(p, PHONE); await settle(); one.fit(); const NAME = [722, 829]; // where its name is on it
  for (const two of NEAR) for (const t of [...Array(40).keys()].map((i) => begins(way)[0] + 12 * i)) {
    const x = way[t]; if (x === null || L + x >= to || R + x <= from) continue; one.frame(...two, t); const [, cv, c0, , cols, , l, , w] = one.log.filter((e) => e.length === 10).at(-1), px = (R - L) / cv.width;
    assert.ok(Math.abs(l - (L + c0 * px)) < 1e-6 && Math.abs(w - cols * px) < 1e-6 && c0 + cols <= cv.width && c0 >= 0);
    assert.ok(l + x <= Math.max(L + x, from) + 1e-6 && l + w + x >= Math.min(R + x, to) - 1e-6 && l + x >= from - 6 && l + w + x <= to + 6, `at ${t} it is seen from ${l + x} to ${l + w + x}`);
    if (x === 0) assert.ok(l < NAME[0] && l + w > NAME[1], 'its name is whole');
  }
});
test('with less motion no light answers a blow; a place whose lamps stand has flames that gutter and nothing that swings', async () => {
  const still = [undefined, () => [BLOW]].map((blows) => onPaper(places.workshop, PHONE, { blows, calm: true })); await settle(); still.forEach((x) => x.fit());
  for (const tick of [100, 110, 126, 160]) assert.deepEqual(lit(still[1], tick), lit(still[0], tick), `tick ${tick}`);
  for (const id of ['grotto', 'pole', 'golgotha']) {
    const p = places[id], { gutter } = p.lamp; assert.ok(!p.lamp.sway && p.lamps.every((l) => !l.hook) && gutter[0] > 0 && gutter[0] < 1 && gutter[2] > 20 && gutter[2] < p.lamp.reach, `${id}: its lamps stand, no flame goes out, and it is as wide as a flame`);
    const [plain, one] = [undefined, () => [BLOW]].map((blows) => onPaper(p, PHONE, { blows })); await settle(); plain.fit(); one.fit();
    for (const tick of [99, 100, 105, 112, 120, 100 + gutter[1] + 30]) {
      const was = lit(plain, tick), is = lit(one, tick);
      assert.deepEqual(is.turns, []); assert.deepEqual(is.pools, was.pools, `${id}, tick ${tick}: where the pools are`);
      p.lamps.forEach(({ x }, i) => same(is.lamps[i].power, was.lamps[i].power * gustOf(sinceOf(tick, BLOW, x), BLOW, gutter), `${id}, tick ${tick}, lamp ${i}`));
      const low = p.lamps.filter(({ x }) => gustOf(sinceOf(tick, BLOW, x), BLOW, gutter) < 1);
      assert.deepEqual(is.shades.map(([, x, y, wide]) => [x, y, wide]), low.map((lamp) => [is.pools[p.lamps.indexOf(lamp)][0], lamp.y, gutter[2]]), `${id}, tick ${tick}: a shade on each flame that is low, where it burns`);
      assert.ok(is.calls - was.calls <= 2 * low.length + 1, `${id}, tick ${tick}: ${is.calls - was.calls} more asked of the canvas`);
    }
    assert.ok(lit(one, 110).lamps[0].power < lit(plain, 110).lamps[0].power, `${id}: the blow has come to the nearer lamp`);
  }
});

test('the candles of the grotto gutter one after the other, as the blow comes to each', async () => {
  const p = places.grotto, { gutter } = p.lamp, [plain, one] = [undefined, () => [BLOW]].map((blows) => onPaper(p, [1920, 1080, 1, null], { blows })); await settle(); plain.fit(); one.fit();
  const low = (tick) => { const was = lit(plain, tick).flames, is = lit(one, tick).flames; assert.ok(was.length >= 4 && is.length === was.length, `${was.length} candles on the screen`); return is.map((f, i) => f / was[i]); };
  const at = [99, 101, 107, 111, 100 + gutter[1] + 40].map(low), down = (ratios) => ratios.filter((r) => r < 1 - 1e-9).length;
  assert.equal(down(at[0]), 0, 'before the blow'); assert.ok(down(at[1]) < down(at[2]) && down(at[2]) < down(at[3]), `more of them at each tick: ${[1, 2, 3].map((i) => down(at[i]))}`);
  assert.ok(Math.min(...at[1]) > 0 && Math.min(...at[1]) < 0.45, `the one it has come to is nearly out: ${Math.min(...at[1])}`); assert.equal(down(at[4]), 0, 'and they all burn as before');
});
test('the convent: one old friar in two places at once, always at work: he sweeps to and fro at the left, no foot slides, and he turns only at the ends of his way; at the right the rope ends in his fists and the bell goes with it; neither comes between the two who fight', () => {
  const p = places.convent, of = (id) => p.planes.find((x) => x.id === id).moves, ONCE = 99 * 7, WAY = ONCE + 18 * 8;
  const broom = (t) => { const both = ['sweeps', 'turns'].map((id) => of(id)(t)), at = both.findIndex(Boolean); assert.equal(both.filter(Boolean).length, 1, `one friar with a broom at ${t}`); return { turns: at === 1, is: both[at] }; };
  const way = Array.from({ length: 2 * WAY + 1 }, (_, t) => broom(t)); assert.deepEqual(way.at(-1), way[0], 'and so it goes round');
  const xs = way.map(({ is }) => is[4]); assert.ok(Math.min(...xs) > 320 && Math.max(...xs) < 600, `from ${Math.min(...xs)} to ${Math.max(...xs)}`);
  for (const { is } of way) assert.ok(is[5] > FAR && is[5] < STAGE.FLOOR_Y - 140 * p.back, 'behind the wall');
  way.slice(1).forEach((now, i) => {
    const was = way[i], far = (now.is[4] - was.is[4]) * now.is[0];
    if (now.turns && was.turns) assert.ok(now.is[0] === was.is[0] ? far === 0 : now.is[6] === 8 && was.is[6] === 8, `at ${i} he looks the other way before his back is to us`);
    else if (!now.turns && !was.turns) assert.ok(now.is[6] === was.is[6] ? far === 0 : now.is[6] === (was.is[6] + 1) % 20 && Math.abs(far - 2.2331) < 1e-3, `at ${i} a foot slides by ${far}`);
    else assert.ok(Math.abs(far) < 2.24 + 4 && now.is[0] === was.is[0], `a leap of ${far} at ${i}`); // a step, and what lies between the two pictures of the same pose
  });
  assert.equal(way.slice(1).filter((now, i) => now.turns && !way[i].turns).length, 2, 'he turns twice, once at each end');
  assert.ok(xs[0] > 480 && xs[0] < 540 && !way[0].turns, 'with less motion he stands in his arch');
  const rope = p.planes.find((x) => x.id === 'rope'), PEAL = 6 * 20 * 8 + 260, seen = new Set(), angles = [];
  for (let t = 0; t < 2 * PEAL; t++) {
    const he = of('rings')(t), [, , a, b, x, y] = rope.moves(t), [c, s, , , bx, by] = of('bell')(t), long = rope.box[3]; seen.add(he[6]); angles.push(Math.atan2(s, c));
    assert.ok(Math.abs(x - bx - 40 * c) < 1e-9 && Math.abs(y - by - 40 * s) < 1e-9, 'the rope begins at the end of the arm of the bell');
    assert.ok(x + a * long > he[4] && x + a * long < he[4] + 32 && y + b * long > he[5] - 145 && y + b * long < he[5] - 65, `and ends in his fists at ${t}`);
  }
  assert.equal(seen.size, 10, 'he pulls it all the way'); assert.ok(Math.max(...angles) > 0.6 && Math.min(...angles) < -0.05, 'the bell swings to both sides'); angles.slice(1).forEach((a, i) => assert.ok(Math.abs(a - angles[i]) < 0.12, `the bell jumps at ${i}`));
  assert.ok(Math.abs(angles[0]) < 1e-9, 'with less motion it hangs still'); assert.ok(of('rings')(0)[4] - 40 > 960 && of('rings')(0)[4] + 40 < 1142, 'in the arch of the bell');
});
