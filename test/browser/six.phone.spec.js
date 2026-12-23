import { test, expect } from '@playwright/test';
import { T } from '../../src/data/strings.js';
import { ladderOf } from '../../src/data/roster.js';
import { boot, endMatch, mapHere, press, sb, shot } from './helpers.js';

// Not to land. All that have a model, in 3D: to see now what breaks when they are all there. Only by name: gh workflow run one.yml --ref six -f test='six: places'
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, deviceScaleFactor: 1 });
test.skip(!process.env.TEST && !process.env.ONLY, 'only by name');
const IDS = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], PLACES = ['stable', 'pole', 'golgotha', 'workshop', 'grotto'], MOST = 12;

function install() { // as in rules.phone.spec.js: the frames come when they are asked for
  const real = window.requestAnimationFrame.bind(window), TICK = 1000 / 60 + 1e-7; let next = null, now = 0, held = false;
  window.requestAnimationFrame = (f) => { if (held) { next = f; return 0; } return real((t) => { now = t; f(t); }); };
  window.__clock = { hold: () => new Promise((done) => { held = true; const wait = () => (next ? done() : setTimeout(wait, 5)); wait(); }), go(n) { const f = next; next = null; now += n * TICK; f(now); return window.__sb.state.tick; } };
}
async function go(page, n) { for (let left = n; left > 0; left -= MOST) await sb(page, (k) => window.__clock.go(k), Math.min(MOST, left)); }
const keys = async (page, ...all) => { for (const k of all) await page.keyboard.down(k); for (const k of all) await page.keyboard.up(k); };
const look = (page) => sb(page, () => { const [f, o] = window.__sb.state.fighters; return { move: f.moveId, at: f.actionTick, charged: f.status.charged, other: o.action, hp: o.hp }; });
const changed = (page, file, from, to) => page.route(`**/${file}`, async (route) => { const r = await route.fetch(), js = await r.text(); if (!js.includes(from)) throw new Error(`${file} is another`); await route.fulfill({ response: r, body: js.replace(from, to) }); });

// A fight in 3D that goes on only when it is told, in the place that is asked for.
async function begin(page, a, b, place = null, painted = false) {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); await page.addInitScript(install);
  await changed(page, 'figures/solid.js', 'cut = createCut();', 'cut = createCut(); globalThis.__scene = scene;');
  const { errors } = await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${painted ? '' : ',figures=3d'}`);
  await page.waitForFunction(() => window.__sb.artReady); await sb(page, () => window.__sb.look); if (place) await mapHere(page); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', ...(place ? [T.place, T.places[place]] : ['BOTTE!'])); // on the map, as who plays does
  if (!painted) await page.waitForFunction((n) => window.__sb.solid.count >= n, new Set([a, b]).size, { timeout: 90_000 });
  if (place) await page.waitForFunction((p) => (document.documentElement.dataset.place ?? 'stable') === p, place, { timeout: 60_000 });
  await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
  if (!painted) expect(await sb(page, () => window.__sb.solid.on)).toBe(true);
  await sb(page, () => window.__clock.hold()); await sb(page, () => { for (const f of window.__sb.state.fighters) if ('used' in f.carisma) f.carisma.used = true; });
  const stand = async (x, y) => { await sb(page, ([x, y]) => { const { fighters, timer } = window.__sb.state; fighters[0].x = x; fighters[1].x = y; window.__sb.state.timer = Math.max(timer, 2400); }, [x, y]); await go(page, 48); };
  return { errors, stand, see: (name) => shot(page, `six-${name}`) };
}

for (const place of PLACES) for (const [a, b] of [['babbo', 'gesu'], ['giuseppe', 'asinello'], ['bue', 'babbo'], ['madonna', 'giuseppe']]) test(`six: places, ${place}, ${a} and ${b}`, async ({ page }) => {
  const { errors, stand, see } = await begin(page, a, b, place); await stand(400, 560); await see(`place-${place}-${a}-${b}`);
  console.log('SIX memory', a, b, place, JSON.stringify(await sb(page, () => { const { memory, triangles, calls } = globalThis.__scene, sheet = innerWidth * innerHeight * 36; return { all: memory, sheet, rest: memory - sheet, triangles, calls }; })));
  expect(errors).toEqual([]);
});

for (const [i, id] of IDS.entries()) test(`six: rules, ${id}`, async ({ page }) => {
  const other = IDS[(i + 1) % IDS.length], { errors, stand, see } = await begin(page, id, other);
  await stand(400, 620); await keys(page, 'KeyK', 'KeyM'); await go(page, 90); expect((await look(page)).move).toBe('glory'); await see(`glory-${id}-half`);
  await go(page, 92); expect((await look(page)).charged).toBe(1); await go(page, 30); await see(`glory-${id}-gold`);
  await stand(480, 575); await sb(page, () => { window.__sb.state.fighters[1].shock = 5000; }); await keys(page, 'KeyJ');
  for (let n = 0; n < 160 && (await look(page)).other !== 'dizzy'; n++) await go(page, 1);
  expect((await look(page)).other).toBe('dizzy'); await go(page, 12); await see(`dizzy-${other}-by-${id}`); expect(errors).toEqual([]);
});

for (const id of IDS) test(`six: double, ${id}`, async ({ page }) => {
  const { errors, stand, see } = await begin(page, id, id); await stand(400, 560); await see(`second-${id}`);
  await stand(470, 570); await keys(page, 'KeyK'); await go(page, 14); await see(`second-${id}-blow`); expect(errors).toEqual([]);
});

test('six: three Gesù', async ({ page }) => {
  const { errors, stand, see } = await begin(page, 'gesu', 'babbo'), doubles = () => sb(page, () => window.__sb.state.doubles.length);
  await stand(480, 1000); await keys(page, 'KeyA', 'KeyL'); for (let i = 0; i < 30 && !(await doubles()); i++) await go(page, 1); expect(await doubles()).toBe(2);
  await go(page, 5); await see('three-1-out'); await go(page, 24); await see('three-2-three'); await keys(page, 'KeyK'); await go(page, 8); await see('three-3-strike'); await go(page, 40);
  await sb(page, () => { window.__sb.state.fighters[0].status.charged = 1; }); await go(page, 20); await see('three-4-gold'); expect(errors).toEqual([]);
});

// Her tail: she turns round, goes one way and the other, and goes down, in each place. One picture for a few ticks, side by side.
for (const place of PLACES) test(`six: tail, ${place}`, async ({ page }) => {
  const { errors, stand } = await begin(page, 'madonna', 'babbo', place), clip = { x: 172, y: 150, width: 500, height: 240 };
  const see = (name) => shot(page, `six-tail-${place}-${name}`, clip), film = async (name, plan) => { let at = 0; for (const t of plan) { await go(page, t - at); at = t; await see(`${name}-${String(t).padStart(2, '0')}`); } };
  await stand(480, 620); await see('still');
  await sb(page, () => { const [f, o] = window.__sb.state.fighters; [f.x, o.x] = [o.x, f.x]; }); await film('turn', place === 'stable' ? [2, 4, 6, 9, 12, 16, 22, 30] : [6, 12]);
  await stand(480, 760); await page.keyboard.down('KeyD'); await go(page, 18); await see('walk'); await page.keyboard.up('KeyD'); await page.keyboard.down('KeyA'); await film('back', [4, 10, 18]); await page.keyboard.up('KeyA');
  await stand(480, 580); await page.keyboard.down('KeyS'); await go(page, 20); await see('crouch'); await page.keyboard.up('KeyS');
  expect(errors).toEqual([]);
});

// She crouches close to him, painted and in 3D: how near her face comes is the pose's, or the body's.
for (const how of ['painted', 'solid']) test(`six: crouch, ${how}`, async ({ page }) => {
  const { errors, stand } = await begin(page, 'madonna', 'babbo', 'stable', how === 'painted'), clip = { x: 172, y: 150, width: 500, height: 240 };
  for (const apart of [100, 140]) { await stand(480, 480 + apart); await page.keyboard.down('KeyS'); await go(page, 20); await shot(page, `six-crouch-${how}-${apart}`, clip); console.log('SIX crouch', how, apart, JSON.stringify(await sb(page, () => window.__sb.state.fighters.map((f) => [Math.round(f.x), f.action])))); await page.keyboard.up('KeyS'); await go(page, 30); }
  expect(errors).toEqual([]);
});

// From the choice to the first tick, for who presses on at once: `mbit` on the line, 40 ms to the server. The machine has no graphics card and reads the models slowly: what is said of the files is the line's.
for (const mbit of [4, 10]) for (const [a, b, flag] of [['babbo', 'gesu', ',figures=3d'], ['asinello', 'bue', ',figures=3d'], ['asinello', 'bue', ''], ['madonna', 'babbo', ',figures=3d'], ['madonna', 'gesu', ',figures=3d']]) test(`six: wait, ${a} and ${b}${flag ? '' : ' painted'}, ${mbit} Mbit`, async ({ page }) => {
  test.setTimeout(300_000); const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 125_000 });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
  await boot(page, `p1=${a},p2=${b},cpu=off,seed=1,touch${flag}`); await page.waitForFunction(() => window.__sb.artReady, null, { timeout: 120_000 }); const title = await sb(page, () => performance.now());
  await page.waitForTimeout(2000); await press(page, 'TOCCA PER INIZIARE'); await page.waitForTimeout(1000); await press(page, 'SFIDA'); await page.waitForTimeout(3000);
  const seen = await sb(page, () => new Promise((done) => {
    const fight = () => [...document.querySelectorAll('button')].find((x) => x.textContent === 'BOTTE!').click(), from = performance.now(), was = []; fight(); let guided = null;
    const wait = () => {
      const { screen, state } = window.__sb, now = performance.now() - from; if (was.at(-1)?.[0] !== screen) was.push([screen, Math.round(now)]);
      if (screen === 'guide' && guided === null) { guided = now; fight(); }
      if (screen === 'fight' && state.tick > 0) { const files = performance.getEntriesByType('resource'); done({ from: Math.round(from), tick: Math.round(now), was, on: window.__sb.solid?.on ?? null, models: files.filter((f) => f.name.endsWith('.glb')).map((f) => [f.name.split('/').at(-1), f.encodedBodySize, Math.round(f.startTime - from), Math.round(f.responseEnd - from)]), others: files.filter((f) => !f.name.endsWith('.glb') && f.responseEnd > from).map((f) => [f.name.split('/').slice(-2).join('/'), f.encodedBodySize]) }); return; }
      requestAnimationFrame(wait);
    }; wait();
  }));
  console.log('SIX wait', `${a}-${b}${flag ? ' 3D' : ' painted'}`, `${mbit} Mbit`, JSON.stringify({ title: Math.round(title), ...seen }));
});

// GRAFICA LEGGERA: no shadows, fewer points. Two pairs, for the four who have hair, a skirt, a tail and horns.
for (const [a, b, place] of [['madonna', 'bue', 'grotto'], ['gesu', 'giuseppe', 'golgotha']]) test(`six: light, ${a} and ${b}`, async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sb-detail', 'no')); const { errors, stand, see } = await begin(page, a, b, place); await stand(400, 560); await see(`light-${a}-${b}`);
  await stand(470, 570); await keys(page, 'KeyK'); await go(page, 14); await see(`light-${a}-${b}-blow`); expect(errors).toEqual([]);
});
// The Scala Santa as everybody opens it, no flag of the graphics: one after the other, each at home, all in 3D.
for (const id of ['babbo', 'madonna']) test(`six: ladder, ${id}`, async ({ page }) => {
  test.setTimeout(400_000); await page.setViewportSize({ width: 844, height: 390 }); const { errors } = await boot(page, `p1=${id},cpu=off,seed=1,touch`, { asIs: true }), said = []; await page.waitForFunction(() => window.__sb.artReady); await mapHere(page);
  await press(page, 'TOCCA PER INIZIARE'); await shot(page, `six-ladder-${id}-saints`); await press(page, 'SCALA SANTA', 'AVANTI');
  for (const [n, foe] of ladderOf(id).entries()) {
    await page.waitForFunction(() => window.__sb.solid?.on, null, { timeout: 90_000 }); await press(page, 'BOTTE!'); await page.waitForFunction(() => window.__sb.screen === 'fight' && window.__sb.state.phase === 'fight', null, { timeout: 60_000 });
    await sb(page, () => { const [f, o] = window.__sb.state.fighters; f.x = 400; o.x = 560; }); await page.waitForTimeout(1500); await shot(page, `six-ladder-${id}-${n + 1}-${foe}`);
    said.push(await sb(page, () => [window.__sb.state.fighters[1].charId, window.__sb.solid.on, document.documentElement.dataset.place ?? 'stable'])); await endMatch(page, 0); if (n === 1) { await page.waitForTimeout(1000); await shot(page, `six-ladder-${id}-road`); }
    if (n < ladderOf(id).length - 1) await press(page, 'AVANTI');
  }
  console.log('SIX ladder', id, JSON.stringify(said)); expect(said.map(([foe, on]) => [foe, on])).toEqual(ladderOf(id).map((foe) => [foe, true])); await page.waitForTimeout(1000); await shot(page, `six-ladder-${id}-top`); expect(errors).toEqual([]);
});

// How much of her face the arm covers where the table of model.test.js allows it most, large enough to judge the pose.
test.describe(() => {
  test.use({ deviceScaleFactor: 3 });
  for (const [move, ticks] of [['spire', [30, 32, 34, 36]], ['glory', [10, 12, 14, 16]]]) test(`six: arm, ${move}`, async ({ page }) => {
    const { errors, stand } = await begin(page, 'madonna', 'babbo'), clip = { x: 172, y: 90, width: 500, height: 300 }; await stand(480, 700);
    await sb(page, (id) => Object.assign(window.__sb.state.fighters[0], { action: 'attack', moveId: id, actionTick: 0 }), move);
    for (const t of ticks) { for (let n = 0; n < 60 && (await look(page)).at < t; n++) await go(page, 1); expect((await look(page)).at).toBe(t); // a super holds the clock of the two for a while
      await shot(page, `six-arm-${move}-${t}`, clip); }
    expect(errors).toEqual([]);
  });
});
