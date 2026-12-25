import fs from 'node:fs';
import path from 'node:path';
import { test } from '@playwright/test';
import { ROSTER_ORDER } from '../../src/data/roster.js';

// Boots the page, collects page errors, waits for the debug hook.
// The path is relative so the same specs run against a deployed base URL ending in '/'.
// `film`: as on a device that has not seen the film before the game yet. `until`: 'commit' if a picture of the title is held back, which the `load` of the page waits for.
// The fight is painted, which needs no graphics chip and no model, unless the test names how it wants it: `figures=3d`, which the game does not read, or `asIs`, the page as everybody opens it.
export async function boot(page, hash, { film = false, until = 'load', asIs = false } = {}) {
  const errors = [];
  await ownLetters(page);
  if (!film) await page.addInitScript(() => localStorage.setItem('sb-film', 'seen'));
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const flags = hash ?? 'autostart,cpu=off,seed=1';
  await page.goto(`./#${flags}${asIs || flags.includes('figures=') ? '' : `${flags && ','}figures=painted`}`, { waitUntil: until });
  await page.waitForFunction(() => window.__sb);
  if (flags.includes('autostart')) {
    await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  }
  return { errors };
}

// With WIDE our letters never come to the pages: what is seen are those of the device, in their stead.
export const NO_OURS = [/--font: Game, /, '--font: '];
export async function ownLetters(page) {
  if (process.env.WIDE) await page.route('**/css/style.css', async (route) => { const r = await route.fetch(), css = await r.text(); await route.fulfill({ response: r, body: css.replace(...NO_OURS) }); });
}

export const sb = (page, fn, arg) => page.evaluate(fn, arg);

// So many saints to choose from: those who can be met, and as many more as it takes, who are not in the game. Each of these has a name of his own, and the face, the clothes and all the rest of one of the others. Before `boot`.
export async function crowd(page, n) {
  const all = ROSTER_ORDER.slice(0, n), more = Array.from({ length: n - all.length }, (_, i) => [`other${i + 1}`, all[i % all.length]]);
  const put = (file, by) => page.route(`**/src/${file}.js`, async (route) => { const r = await route.fetch(), was = await r.text(), body = by(was); if (body === was) throw new Error(file); await route.fulfill({ response: r, body }); }), adds = (file, line) => put(file, (js) => `${js}\n${more.map(line).join('\n')}\n`);
  if (n !== ROSTER_ORDER.length) await put('data/roster', (js) => js.replace(/Object\.entries\(\{ /, (m) => `${m}${more.map(([id, as]) => `${id}: ${as}, `).join('')}`).replace(/(ROSTER_ORDER = )\[.*?\]/, `$1${JSON.stringify([...all, ...more.map(([id]) => id)])}`));
  if (!more.length) return;
  await adds('data/strings', ([id, as], i) => `T.chars.${id} = { ...T.chars.${as}, name: 'SANTO ${all.length + i + 1}' };`); await adds('data/atlas/index', ([id, as]) => `ATLAS.${id} = ATLAS.${as};`); await adds('app/wardrobe', ([id, as]) => `NAMES.${id} = NAMES.${as}; TUNICS.${id} = TUNICS.${as};`);
  await page.route('**/assets/clothes/other*', (route) => route.continue({ url: route.request().url().replace(/other\d+/, (id) => Object.fromEntries(more)[id]) }));
}

// By the buttons that have these names, one after the other. The last before a fight is that of the commands: they come before every one of them.
export const press = async (page, ...names) => { for (const name of names) await page.getByRole('button', { name }).click(); };

// The Scala Santa from the page of the saints, over the map of its road, which comes late and goes on by itself after four seconds.
export const mapHere = (page) => page.waitForFunction(() => window.__sb.map === 'here');
export const climb = async (page) => { await mapHere(page); await press(page, 'SCALA SANTA', 'AVANTI', 'BOTTE!'); };

// The match ends now, for `winner` (null: a draw): the banner has a tick left.
export const endMatch = (page, winner) => sb(page, (w) => {
  const s = window.__sb.state;
  s.phase = 'matchEnd'; s.phaseTicks = 119; s.result = { winner: w, fatality: null, forgiven: false };
}, winner);

export async function shot(page, name, clip) {
  const dir = path.resolve('test-results/screens');
  fs.mkdirSync(dir, { recursive: true });
  const plain = name.normalize('NFD').replace(/[^A-Za-z0-9._-]/g, ''); // GESÙ is GESU: tools/ci-shots.sh takes no other letters
  await page.screenshot({ path: path.join(dir, `${test.info().project.name}-${plain}.png`), clip });
}

// Real multi-touch through the DevTools protocol (Chromium only). Keeps its own map of live
// points: every touchStart/touchMove carries all of them; lifting one of several sends a
// touchMove with the rest, lifting the last sends touchEnd with none.
// Every send waits for the page, a frame or more. A finger does not: `t` (ms, epoch) says when it was there, or
// on a slow machine a swipe lasts as long as its frames do and is no swipe any more.
export function touchDriver(page) {
  const live = new Map();
  let nextId = 1000;
  let cdpP = null;
  const cdp = () => (cdpP ??= page.context().newCDPSession(page));
  const points = () => [...live].map(([id, p]) => ({ x: p.x, y: p.y, id }));
  const send = async (type, t = Date.now()) => (await cdp()).send('Input.dispatchTouchEvent', { type, touchPoints: points(), timestamp: t / 1000 });
  const d = {
    async down(id, x, y, t) { live.set(id, { x, y }); await send('touchStart', t); },
    async move(id, x, y, t) { live.set(id, { x, y }); await send('touchMove', t); },
    async up(id, t) {
      live.delete(id);
      await send(live.size ? 'touchMove' : 'touchEnd', t);
    },
    async tap(x, y) { const id = nextId++; await d.down(id, x, y); await d.up(id); },
    async swipe(x1, y1, x2, y2, ms = 120) {
      const id = nextId++, steps = 6, t0 = Date.now();
      await d.down(id, x1, y1, t0);
      for (let i = 1; i <= steps; i++) {
        await page.waitForTimeout(ms / steps);
        await d.move(id, x1 + ((x2 - x1) * i) / steps, y1 + ((y2 - y1) * i) / steps, t0 + (ms * i) / steps);
      }
      await d.up(id, t0 + ms);
      return Date.now() - t0; // how long the page took for it
    },
  };
  return d;
}

// Synthetic PointerEvent with pointerType 'touch' on the element under the point (WebKit).
export function synthPointer(page, type, id, x, y) {
  return page.evaluate(([type, id, x, y]) => {
    const target = type === 'pointerdown' ? document.elementFromPoint(x, y) || document.body : document.elementFromPoint(x, y) || window;
    target.dispatchEvent(new PointerEvent(type, {
      pointerId: id, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
      clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1,
    }));
  }, [type, id, x, y]);
}

// After the last rung: past his film, to the top.
export async function toTop(page) {
  await page.waitForFunction(() => ['ending', 'summit'].includes(window.__sb.screen)); if (await sb(page, () => window.__sb.screen === 'ending')) await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__sb.screen === 'summit');
}
