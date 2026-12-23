import { test, expect } from '@playwright/test';
import { boot, press, sb } from './helpers.js';

// Strips of pictures of a fight, tick by tick: what a blow, a guard, a special, a super, a throw, a K.O. and a win look like, painted and in 3D.
// They prove nothing, they are to be looked at: so they run only when asked for by name (`gh workflow run one.yml -f test='strip: strong'`), and come out
// of the log with tools/ci-strips.sh. The page is not left to its own clock: each step here is one tick, or a few, and the picture of the last.
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
test.skip(!process.env.TEST && !process.env.ONLY, 'only by name');

const SIZE = { width: 844, height: 390 };
const PAIRS = { painted: 'p1=babbo,p2=gesu,cpu=off,seed=1,touch', solid: 'p1=babbo,p2=babbo,cpu=off,seed=1,touch,figures=3d' };
const WIDE = { id: 'wide', crop: null, w: 520, h: 240, cols: 3, rows: 6 }, CLOSE = { id: 'close', crop: [212, 50, 420, 300], w: 420, h: 300, cols: 3, rows: 5 };
const BIG = { id: 'big', crop: null, w: 780, h: 360, cols: 2, rows: 4 }; // the words are read
const LAMP = { id: 'lamp', crop: [180, 20, 240, 200], w: 240, h: 200, cols: 6, rows: 4 }; // the lamp of a place at 400, with the two of them at 420 and 510

// `at`: where the two stand; `keys`: [tick, key, ...] pressed together at that tick; `plan`: [from, to, every]: the ticks that are shown, counted from the first key;
// `guards`: the other one holds back; `full`: FEDE; `weak`: the other one has a breath of life left; `last`: it is the round that decides; `taps`: the finisher is done,
// or only so many of its beats: the next is left to pass;
// `who`: the two, when they are not those of PAIRS: painted only, unless they are `solid` too.
const SUPER = [[1, 31, 6], [34, 112, 2]]; // the name, then what the super is made of
const FINISHER = { at: [420, 510], weak: true, last: true, keys: [[0, 'KeyK']], strips: [WIDE] }, WHOLE = [[100, 660, 10]], MISSED = [[100, 500, 10]]; // from the last blow to the end of the match and to what is still alive after it, a picture every ten ticks
const BACK = [[480, 620, 20]], HEAD = { id: 'head', w: 440, h: 330, cols: 3, rows: 3 }; // the end of a finisher, and the head of who stands a third into the picture
const SCENES = {
  light: { at: [420, 510], keys: [[0, 'KeyJ']], plan: [[3, 20, 1]], strips: [WIDE, CLOSE] },
  strong: { at: [420, 510], keys: [[0, 'KeyK']], plan: [[7, 36, 1]], strips: [WIDE, CLOSE] },
  guard: { at: [420, 500], keys: [[0, 'KeyK']], guards: true, plan: [[7, 30, 1]], strips: [WIDE, CLOSE] },
  combo: { at: [420, 510], keys: [[0, 'KeyJ'], [6, 'KeyJ'], [14, 'KeyJ']], plan: [[4, 64, 2], [68, 140, 6]], strips: [WIDE, BIG] },
  special: { at: [380, 580], keys: [[0, 'ArrowRight', 'KeyL']], plan: [[10, 45, 1]], strips: [WIDE] },
  super: { at: [380, 580], full: true, keys: [[0, 'Space']], plan: SUPER, strips: [WIDE, CLOSE] },
  ...Object.fromEntries(['gesu', 'giuseppe', 'asinello', 'bue', 'madonna'].map((id) => [`super-${id}`, { who: [id, 'babbo'], at: [380, 560], full: true, keys: [[0, 'Space']], plan: SUPER, strips: [WIDE, CLOSE] }])),
  throw: { at: [420, 505], keys: [[0, 'KeyJ', 'KeyN']], plan: [[3, 32, 1], [35, 86, 3]], strips: [WIDE, CLOSE] },
  jump: { at: [420, 510], keys: [[0, 'ArrowUp']], plan: [[1, 46, 3]], strips: [WIDE] },
  ko: { at: [420, 510], weak: true, keys: [[0, 'KeyK']], plan: [[8, 34, 1], [40, 100, 6], [106, 196, 6]], strips: [WIDE, BIG] },
  win: { at: [420, 510], weak: true, last: true, taps: true, keys: [[0, 'KeyK']], plan: [[100, 370, 10], [376, 520, 6], [530, 640, 10]], strips: [WIDE] },
  finisher: { ...FINISHER, taps: true, plan: WHOLE }, 'finisher-miss': { ...FINISHER, taps: 2, plan: MISSED },
  'finisher-asinello': { ...FINISHER, who: ['asinello', 'babbo'], taps: true, plan: WHOLE }, 'finisher-asinello-miss': { ...FINISHER, who: ['asinello', 'babbo'], taps: 2, plan: MISSED },
  // what he has on his head when he is back, from near, as he looks each way
  'fez-right': { ...FINISHER, who: ['asinello', 'babbo'], taps: true, plan: BACK, strips: [WIDE, { ...HEAD, crop: [170, 100, 220, 165] }] },
  'fez-left': { ...FINISHER, who: ['asinello', 'babbo'], at: [510, 420], taps: true, plan: BACK, strips: [WIDE, { ...HEAD, crop: [454, 100, 220, 165] }] },
  'finisher-bue': { ...FINISHER, who: ['bue', 'babbo'], taps: true, plan: WHOLE }, 'finisher-bue-miss': { ...FINISHER, who: ['bue', 'babbo'], taps: 2, plan: MISSED },
  'finisher-madonna': { ...FINISHER, who: ['madonna', 'babbo'], taps: true, plan: WHOLE }, 'finisher-madonna-miss': { ...FINISHER, who: ['madonna', 'babbo'], taps: 2, plan: MISSED },
  'finisher-giuseppe': { ...FINISHER, who: ['giuseppe', 'babbo'], taps: true, plan: WHOLE }, 'finisher-giuseppe-miss': { ...FINISHER, who: ['giuseppe', 'babbo'], taps: 2, plan: MISSED },
  'finisher-gesu': { ...FINISHER, who: ['gesu', 'babbo'], taps: true, plan: WHOLE }, 'finisher-gesu-miss': { ...FINISHER, who: ['gesu', 'babbo'], taps: 2, plan: MISSED },
  // the lights of each place under a strong blow and under the one that ends a round (lights.js), near its lamp at 400. `place`: where the match must be
  ...Object.fromEntries(Object.entries({ workshop: 'giuseppe', grotto: 'madonna', pole: 'babbo', golgotha: 'gesu', stable: 'bue' }).flatMap(([place, host]) => [['strong', false], ['ko', true]].map(([blow, weak]) =>
    [`lights-${place}-${blow}`, { who: ['babbo', host], place, at: [420, 510], weak, keys: [[0, 'KeyK']], plan: [[4, 164, 4]], strips: [WIDE, LAMP] }]))),
};
// The arts of a fighter, beside who takes them: the strong kick, the throw, the strong blow. `film`: every tick; `art`: the six that tell it (the start, the wind-up, the blow,
// what comes of it, the way back, the end), and once more with the boxes of the game over them.
const ART = { crop: [222, 40, 400, 310], w: 480, h: 372, cols: 3, rows: 2 }, FILM = { id: 'film', crop: [222, 40, 400, 310], w: 300, h: 232, cols: 6, rows: 8 };
const ARTS = { gesu: { kick: [3, 7, 14, 26, 34, 42], throw: [4, 12, 22, 30, 40, 54], blow: [3, 6, 17, 25, 31, 39] }, asinello: { kick: [3, 6, 13, 24, 30, 38], throw: [4, 12, 22, 30, 40, 54], blow: [3, 6, 12, 20, 26, 34] } };
const APART = { babbo: { kick: 92, throw: 85, blow: 92 }, giuseppe: { kick: 135, throw: 85, blow: 92 }, gesu: { kick: 105, throw: 85, blow: 105 }, asinello: { kick: 105, throw: 85, blow: 105 }, bue: { kick: 135, throw: 105, blow: 135 }, madonna: { kick: 165, throw: 95, blow: 105 } }; // where the blow is seen best
ARTS.babbo = { kick: [3, 7, 15, 25, 31, 37], throw: [4, 9, 18, 24, 30, 42], blow: [3, 7, 14, 23, 30, 36] }; ARTS.giuseppe = { kick: [4, 9, 18, 27, 35, 45], throw: [4, 7, 16, 25, 30, 44], blow: [4, 10, 16, 28, 36, 44] };
ARTS.bue = { kick: [4, 10, 18, 31, 38, 46], throw: [3, 8, 18, 28, 34, 46], blow: [4, 10, 17, 29, 36, 44] }; ARTS.madonna = { kick: [4, 10, 18, 29, 36, 44], throw: [3, 8, 18, 28, 34, 46], blow: [4, 8, 14, 23, 29, 36] };
const PRESS = { kick: ['KeyM'], throw: ['KeyJ', 'KeyN'], blow: ['KeyK'] };
for (const [id, arts] of Object.entries(ARTS)) for (const [art, six] of Object.entries(arts)) {
  const scene = { who: [id, id === 'babbo' ? 'gesu' : 'babbo'], solid: true, at: [420, 420 + APART[id][art]], keys: [[0, ...PRESS[art]]] };
  SCENES[`film-${id}-${art}`] = { ...scene, plan: [[1, 48, 1]], strips: [FILM] };
  SCENES[`left-${id}-${art}`] = { ...scene, at: [...scene.at].reverse(), plan: six.map((t) => [t, t, 1]), strips: [{ ...ART, id: 'six' }] };
  SCENES[`art-${id}-${art}`] = { ...scene, plan: six.map((t) => [t, t, 1]), strips: [{ ...ART, id: 'six' }, { ...ART, id: 'box', boxes: true }] };
}
const MOST = 12; // ticks in one step: the loop of the game takes no more than a quarter of a second at a time

// In the page, before anything else: the frames come when they are asked for.
function install() {
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7, BEATS = [90, 180, 270], strips = [];
  let next = null, now = 0, manual = false;
  window.requestAnimationFrame = (f) => { if (manual) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  const sheets = () => [...document.querySelectorAll('body > canvas')].filter((c) => !c.hidden);
  // The body of each in green, and the box of a blow in red, pale while it is not out.
  let game = null;
  function outline(g, draw) {
    for (const f of window.__sb.state.fighters) {
      const c = game.getChar(f.charId), body = game.hurtbox(f, c), m = f.action === 'attack' ? game.getMove(f) : null; if (body) draw(body, '#00ff66');
      if (m?.hitbox) draw(game.worldBox(f, m.hitbox), game.movePhase(f, m) === 'active' ? '#ff2244' : 'rgba(255, 34, 68, 0.35)');
    }
  }
  function snap(label) {
    const W = window.innerWidth, H = window.innerHeight;
    for (const s of strips) {
      const i = s.n % (s.cols * s.rows);
      if (i === 0) { const cv = document.createElement('canvas'); cv.width = s.cols * s.w; cv.height = s.rows * s.h; s.pages.push(cv); }
      const g = s.pages.at(-1).getContext('2d'), x = (i % s.cols) * s.w, y = Math.floor(i / s.cols) * s.h, [cx, cy, cw, ch] = s.crop ?? [0, 0, W, H];
      for (const c of sheets()) { const k = c.width / W; g.drawImage(c, cx * k, cy * k, cw * k, ch * k, x, y, s.w, s.h); } // in the task that drew them: the sheet of the 3D keeps nothing
      if (s.boxes) outline(g, (b, color) => {
        const { scale, offX, offY } = window.__sb.sight, k = s.w / cw, { FLOOR_Y } = game.STAGE; g.strokeStyle = color; g.lineWidth = 2;
        g.strokeRect(x + (offX + b.l * scale - cx) * k, y + (offY + (FLOOR_Y - b.t) * scale - cy) * k, (b.r - b.l) * scale * k, (b.t - b.b) * scale * k); g.lineWidth = 1;
      });
      g.fillStyle = 'rgba(0, 0, 0, 0.8)'; g.fillRect(x, y + s.h - 13, s.w, 13); g.strokeStyle = '#000'; g.strokeRect(x + 0.5, y + 0.5, s.w - 1, s.h - 1);
      g.fillStyle = '#fff'; g.font = '11px monospace'; g.textBaseline = 'top'; g.fillText(label, x + 3, y + s.h - 12);
      s.n += 1;
    }
  }
  window.__strip = {
    async boxes() { const all = await Promise.all(['sim/boxes', 'sim/moves', 'sim/constants', 'data/roster'].map((name) => import(new URL(`src/${name}.js`, document.baseURI).href))); game = Object.assign({}, ...all); },
    hold: () => new Promise((done) => { manual = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }),
    open(list) { strips.length = 0; for (const s of list) strips.push({ ...s, pages: [], n: 0 }); },
    // `n` ticks and one picture; shown in the strips if it has a `label`
    step(n, label = null) {
      const s = window.__sb.state, to = s.tick + n;
      for (let pictures = 0; s.tick < to; pictures++) { // one at a time, as the screen asks for them: where the fight is seen slowly a tick takes more than one
        if (pictures > 4 * n) throw new Error(`${to - s.tick} ticks of ${n} did not come`);
        const f = next; next = null; now += TICK; f(now);
      }
      if (s.tick !== to) throw new Error(`${s.tick - to} ticks more than ${n}`);
      const [a, b] = s.fighters;
      if (label !== null) snap(`${label} ${s.phase}${s.phaseTicks} stop${s.hitstop} freeze${s.freeze} ${a.action}${a.moveId ?? ''}/${b.action} ${b.hp}`);
      return { phase: s.phase, phaseTicks: s.phaseTicks, due: s.phase === 'finish' && s.phaseTicks >= BEATS[s.finish.beat] - 5, beat: s.finish ? s.finish.beat : 0 };
    },
    close: () => strips.flatMap((s) => s.pages.map((cv, i) => ({ name: `${s.id}-${i + 1}`, url: cv.toDataURL('image/jpeg', 0.82) }))),
  };
}

const step = (page, n, label) => page.evaluate(([n, label]) => window.__strip.step(n, label), [n, label ?? null]);
async function keys(page, all) { for (const k of all) await page.keyboard.down(k); for (const k of [...all].reverse()) await page.keyboard.up(k); }

for (const [kind, pair] of Object.entries(PAIRS)) for (const [name, scene] of Object.entries(SCENES)) if (!scene.who || kind === 'painted' || scene.solid) test(`strip: ${name}, ${kind}`, async ({ page }) => {
  const flags = scene.who ? pair.replace(/p1=\w+,p2=\w+/, `p1=${scene.who[0]},p2=${scene.who[1]}`) : pair;
  test.setTimeout(600_000);
  await page.setViewportSize(SIZE); await page.addInitScript(install);
  const { errors } = await boot(page, flags); await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look);
  await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!');
  if (scene.place) await expect.poll(() => sb(page, () => document.documentElement.dataset.place ?? 'stable'), { timeout: 30_000 }).toBe(scene.place); // it comes while the commands are shown: a match that begins before it is fought in the stable
  await press(page, 'BOTTE!');
  await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  if (kind === 'solid') expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await sb(page, () => window.__strip.boxes()); await sb(page, () => window.__strip.hold());
  await sb(page, ({ at, full, weak, last }) => {
    const s = window.__sb.state, [a, b] = s.fighters;
    a.x = at[0]; b.x = at[1]; b.carisma.used = true; if (full) a.meter = 1000; if (weak) b.hp = 5; if (last) s.wins[0] = 1;
  }, scene);
  for (let i = 0; i < 4; i++) await step(page, MOST); // the camera gets there, beards and coats hang still
  if (scene.guards) await sb(page, () => Object.defineProperty(window.__sb.state.fighters[1], 'held', { get: () => 2, set() {}, enumerable: true, configurable: true })); // back, for him
  await sb(page, (list) => window.__strip.open(list), scene.strips);
  const shots = new Set(scene.plan.flatMap(([from, to, every]) => Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every)));
  const stops = [...new Set([...shots, ...scene.keys.map(([t]) => t)])].sort((x, y) => x - y), end = stops.at(-1);
  for (let t = 0; t < end;) {
    for (const [when, ...all] of scene.keys) if (when === t) await keys(page, all);
    const to = Math.min(t + MOST, stops.find((x) => x > t)), now = await step(page, to - t, shots.has(to) ? to : null); t = to;
    if (now.due && (scene.taps === true || now.beat < scene.taps)) await page.keyboard.press('KeyJ');
    if (now.phase === 'matchEnd' && now.phaseTicks > 100) break; // the page of the result comes next
  }
  for (const { name: part, url } of await sb(page, () => window.__strip.close())) {
    const id = `${name}-${kind}-${part}`;
    console.log([`===JPG ${id} BEGIN===`, ...url.split(',')[1].match(/.{1,76}/g), `===JPG ${id} END===`].join('\n'));
  }
  expect(errors).toEqual([]);
});
