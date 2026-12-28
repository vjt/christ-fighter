import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect } from '@playwright/test';
import { boot, endMatch, mapHere, press, sb, shot } from './helpers.js';
import { PIECES } from '../../src/audio/herald.js';
import { MUSIC } from '../../src/data/music.js';
import { HERALD, VOICES } from '../../src/data/voices.js';
import { HOME } from '../../src/render/late.js';
import { framesOf } from '../../tools/sounds.mjs';
import { lay } from '../../tools/voices.mjs';

// The music and the voices in a real browser. In most of these the voices are effects of the game under other names, and with them goes a short tune of ours (loop.mjs).
const here = (f) => new URL(f, import.meta.url).pathname, LOOP = [0.4, 5.2];
const VOICE = { attackLight: { hit_light_1: 14 }, attackHeavy: { hit_light_1: 14 }, painLight: { hit_light_2: 15 }, painHeavy: { hit_light_2: 15 }, ko: { ko: 76 }, super: { fatality: 119 }, strong: { breaker: 39 }, hurt: { breaker: 39 }, win: { match_end: 55 }, moves: { regalo: { superflash: 48 }, pesce: { superflash: 48 } } };
async function give(page) {
  const say = (name, all) => page.route(`**/src/data/${name}.js*`, (r) => r.fulfill({ contentType: 'text/javascript', body: Object.entries(all).map(([k, what]) => `export const ${k} = ${JSON.stringify(what)};`).join('\n') }));
  await say('music', { MUSIC: Object.fromEntries(Object.values(HOME).map((place) => [place, { file: 'loop', loop: LOOP, gain: 0.355 }])) }); await say('voices', { VOICES: { babbo: VOICE, gesu: VOICE }, HERALD: {} });
  await page.route('**/assets/music/loop.m4a', (r) => r.fulfill({ contentType: 'audio/mp4', body: fs.readFileSync(here('loop.m4a')) }));
  await page.route('**/assets/voices/**', (r) => r.fulfill({ contentType: 'audio/mp4', body: fs.readFileSync(here(`../../assets/sfx/${r.request().url().split('/').pop()}`)) }));
}

// The joint, on what this browser makes of the file, at the two rates that a device may have. Where the end of the loop is most like its beginning (`best`, in samples: nought, or the two points are wrong),
// how much of a difference is left there (`noise`, dB: the coding) and a frame farther (`beside`); then what is heard: `same`, the greatest difference between the second round and the first,
// `corner` how sharp the wave is where it is joined, and `sharpest` in the rest of it. `head`: samples of silence before the first sound.
const joint = (page, piece) => page.evaluate(async ({ file, loop: [from, to] }) => {
  const { begin } = await import(new URL('src/audio/player.js', location.href.split('#')[0]).href), data = await (await fetch(new URL(`assets/music/${file}.m4a`, location.href.split('#')[0]))).arrayBuffer(), all = {};
  for (const rate of [48000, 44100]) { // `a` and `z`, the samples nearest to the two points, are as far from each other as the points are: each rounded by itself, two that end in half a sample may go two ways
    const more = Math.min(4, to - from) * rate, ctx = new OfflineAudioContext(2, Math.ceil(to * rate + more), rate); let buffer; try { buffer = await ctx.decodeAudioData(data.slice(0)); } catch { all[rate] = null; continue; }
    const b = buffer.getChannelData(0), a = Math.round(from * rate), z = a + Math.round((to - from) * rate), N = 2048, db = (x) => +(20 * Math.log10(x)).toFixed(1);
    const off = (late) => { let d = 0, s = 0; for (let i = -N; i < N; i++) { d += (b[z + late + i] - b[a + i]) ** 2; s += b[a + i] ** 2; } return Math.sqrt(d / s); };
    let best = 0, least = off(0); for (let late = -1100; late <= 1100; late++) { const d = off(late); if (d < least) { best = late; least = d; } }
    begin(ctx, ctx.destination, buffer, { loop: [from, to], gain: 1 }); const x = (await ctx.startRendering()).getChannelData(0), off0 = off(0); let same = 0;
    // the second round is the first again; where the loop is not a whole number of samples, the browser goes from one sample to the next in a straight line
    const round = (to - from) * rate, near = (p) => { const k = Math.floor(p + 1e-6), t = Math.max(0, p - k); return b[k] + (b[k + 1] - b[k]) * t; }; for (let i = 2; i < more - 1; i++) same = Math.max(same, Math.abs(x[z + i] - near(z + i - round))); for (let i = 0; i < z; i++) same = Math.max(same, Math.abs(x[i] - b[i]));
    const bend = (i) => Math.abs(x[i + 1] - 3 * x[i] + 3 * x[i - 1] - x[i - 2]); let corner = 0, sharpest = 0;
    for (let i = a; i < z - 24; i++) sharpest = Math.max(sharpest, bend(i)); for (let i = z - 24; i < z + 24; i++) corner = Math.max(corner, bend(i));
    all[rate] = { length: b.length, frames: +((buffer.duration * 48000) / 1024).toFixed(2), head: b.findIndex((v) => Math.abs(v) > 1e-3), best, noise: db(off0), beside: db(off(1024)), same: +same.toFixed(6), corner: +corner.toFixed(4), sharpest: +sharpest.toFixed(4) };
  }
  return all;
}, piece);

// `piece`: as in data/music.js. Without one, the tune of the tests, whose coding is good enough to measure how near the two ends are.
export async function theJoint(page, name, piece) {
  if (!piece) await give(page); await boot(page, 'seed=1,touch'); const { file, loop } = piece ?? { file: 'loop', loop: LOOP }, all = await joint(page, { file, loop });
  console.log('JOINT', name, file, framesOf(fs.readFileSync(here(piece ? `../../assets/music/${file}.m4a` : 'loop.m4a'))), 'frames in the file', JSON.stringify(all));
  for (const [rate, x] of Object.entries(all)) if (x) { expect(x.length / rate, `${rate}: the second point is in the file`).toBeGreaterThan(loop[1]); expect(x.best, `${rate}`).toBe(0); if (!piece) expect(x.noise).toBeLessThan(x.beside - 20); expect(x.same).toBeLessThan(1e-3); expect(x.corner).toBeLessThan(x.sharpest); }
  return all;
}

// Reading a piece is work for somebody else than the page: how long it takes, how many turns the page has meanwhile, and the longest it waits for one (ms), against the same time with nothing to read.
export async function theReading(page, name, pieces) {
  await boot(page, 'seed=1');
  const all = await page.evaluate(async (files) => {
    const from = location.href.split('#')[0], out = {}, turn = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    const watch = async (until) => { let turns = 0, longest = 0, last = performance.now(), over = false; until.then(() => { over = true; }, () => { over = true; }); while (!over) { await turn(); const t = performance.now(); longest = Math.max(longest, t - last); last = t; turns += 1; } return { turns, longest: Math.round(longest) }; };
    for (const file of files) {
      const data = await (await fetch(new URL(`assets/music/${file}.m4a`, from))).arrayBuffer(), t = performance.now(); let read = true;
      const seen = await watch(new OfflineAudioContext(2, 1, 48000).decodeAudioData(data).catch(() => { read = false; })), ms = Math.round(performance.now() - t);
      out[file] = read ? { ms, ...seen, idle: await watch(new Promise((r) => { setTimeout(r, ms); })) } : null;
    }
    return out;
  }, pieces.map((p) => p.file));
  console.log('READING', name, JSON.stringify(all)); for (const [file, r] of Object.entries(all)) if (r) expect(r.turns, `${file}: the page goes on`).toBeGreaterThan(10);
}

// A fight with everything on, on the smallest phone.
export async function theFight(page, name, { tap }) {
  await page.setViewportSize({ width: 568, height: 320 }); await give(page); const asked = []; page.on('request', (r) => { const m = r.url().match(/assets\/(music|voices)\/.*/); if (m) asked.push(m[0]); });
  const { errors } = await boot(page, 'touch,seed=3,cpu=off'), button = (n) => page.getByRole('button', { name: n, exact: true });
  const inside = async () => { for (const b of await page.locator('#ui button').all()) { const r = await b.boundingBox(); expect(r.x >= 0 && r.y >= 0 && r.x + r.width <= 568 && r.y + r.height <= 320, `${await b.textContent()}: ${JSON.stringify(r)}`).toBe(true); } };
  for (const [now, next] of [['TUTTO', 'SOLO EFFETTI'], ['SOLO EFFETTI', 'MUTO'], ['MUTO', 'TUTTO']]) { await inside(); if (now === 'SOLO EFFETTI') await shot(page, `music-568-title-${name}`); await button(`SUONO: ${now}`)[tap](); await expect(button(`SUONO: ${next}`)).toBeVisible(); }
  await mapHere(page); for (const name of ['TOCCA PER INIZIARE', 'SCALA SANTA', 'AVANTI']) { expect(asked).toEqual([]); await page.getByRole('button', { name })[tap](); } // the second has a line of its own under the name
  await button('BOTTE!')[tap]();
  const music = () => sb(page, () => window.__sb.sound.music), state = () => sb(page, () => window.__sb.sound.state); await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  await page.waitForTimeout(1500); const sound = await sb(page, () => ({ ...window.__sb.sound, state: window.__sb.sound.state })); console.log('MUSIC', name, JSON.stringify({ state: sound.state, voices: sound.voices.length, music: sound.music, asked })); expect(asked.at(-1)).toBe('assets/music/loop.m4a');
  const reads = sound.ready.length > 0; if (reads) { await expect.poll(music).not.toBeNull(); const { at } = await music(); await expect.poll(async () => (await music()).at).toBeGreaterThan(at); }
  await page.keyboard.press('Escape'); await expect(button('SUONO: TUTTO')).toBeVisible(); await inside(); await button('SUONO: TUTTO')[tap](); await inside(); await shot(page, `music-568-pause-${name}`); await button('SUONO: SOLO EFFETTI')[tap](); await button('SUONO: MUTO')[tap]();
  if (reads) { await expect.poll(state).toBe('suspended'); const { at } = await music(); await page.waitForTimeout(400); expect((await music()).at, 'time stands still').toBe(at); }
  await button('RIPRENDI')[tap](); if (reads) { const { at } = await music(); await expect.poll(state).toBe('running'); await expect.poll(async () => (await music()).at).toBeGreaterThan(at); }
  await page.keyboard.press('Escape'); await button('ESCI')[tap](); expect(await music()).toBeNull(); expect(asked.length).toBe(new Set(asked).size); expect(errors).toEqual([]);
}

// The files of the music, those that the game has. That of the place is asked for on the page before the fight, after the voices of the two, while the piece of the pages goes on;
// and they stay: the fight, and the pages after it, ask the net for nothing.
export async function theFiles(page) {
  const asked = [], file = (place) => `assets/music/${MUSIC[place].file}.m4a`, pieces = () => asked.filter((a) => a.startsWith('assets/music/')); page.on('request', (r) => { const m = r.url().match(/assets\/(music|voices)\/.*/); if (m) asked.push(m[0]); });
  const { errors } = await boot(page, 'p1=babbo,p2=gesu,cpu=off,seed=1,touch'), music = () => sb(page, () => window.__sb.sound.music), heard = { timeout: 20_000 };
  await page.waitForFunction(() => window.__sb.artReady); await press(page, 'TOCCA PER INIZIARE', 'SFIDA', 'BOTTE!'); await expect(page.locator('.guide')).toBeVisible();
  await expect.poll(pieces).toEqual([file('menu'), file(HOME.gesu)]); expect(asked.indexOf(file(HOME.gesu)), 'after their voices').toBeGreaterThan(asked.findLastIndex((a) => /voices\/(babbo|gesu)\//.test(a))); expect(asked.some((a) => a.includes('voices/babbo/'))).toBe(true);
  await expect.poll(async () => (await music())?.piece, heard).toBe('menu'); const { at } = await music(); await expect.poll(async () => (await music())?.at).toBeGreaterThan(at); // it goes on while the other file comes
  await press(page, 'BOTTE!'); await expect.poll(async () => (await music())?.piece, heard).toBe(HOME.gesu);
  await endMatch(page, 0); await page.waitForFunction(() => window.__sb.screen === 'result'); await press(page, 'CAMBIA SANTO'); await expect.poll(async () => (await music())?.piece, heard).toBe('menu');
  expect(pieces()).toEqual([file('menu'), file(HOME.gesu)]); expect(errors).toEqual([]);
}

// The voices that the game has: this browser reads every one of them, and none is longer than its file says; those of two fighters come on the page before the fight. Both browsers of CI read AAC: one that did not would prove nothing here.
const MS = 48 / 1024; // in frames: a file says how long it is in whole milliseconds, so that one of 114.03 frames says 114
export async function theVoices(page, name) {
  const ids = Object.keys(VOICES), many = (id) => { const { moves, ...rest } = VOICES[id]; return new Set([...Object.values(rest), ...Object.values(moves)].flatMap(Object.keys)).size; };
  const { errors } = await boot(page, `seed=1,cpu=off,p1=${ids[0]},p2=${ids[1]}`), key = () => page.keyboard.press('Enter'), all = await page.evaluate(async (files) => {
    const from = location.href.split('#')[0], ctx = new OfflineAudioContext(1, 1, 48000), out = {};
    for (const [path, frames] of files) { try { const b = await ctx.decodeAudioData(await (await fetch(new URL(`assets/voices/${path}.m4a`, from))).arrayBuffer()); out[path] = [+(b.duration * 48000 / 1024).toFixed(2), frames]; } catch (e) { out[path] = String(e); } }
    return out;
  }, [...ids.flatMap((id) => { const { moves, ...rest } = VOICES[id]; return [...Object.values(rest), ...Object.values(moves)].flatMap(Object.entries).map(([f, n]) => [`${id}/${f}`, n]); }), ...Object.entries(HERALD).map(([f, n]) => [`prete/${f}`, n])]);
  const bad = Object.entries(all).filter(([, x]) => typeof x === 'string'); console.log('VOICES', name, Object.keys(all).length, 'files, not read:', bad.length);
  expect(bad).toEqual([]); for (const [f, [has, frames]] of Object.entries(all)) expect((has > frames - 2 - MS && has <= frames - 1 + MS) || Math.round(has) === frames, `${f}: ${has} of ${frames}`).toBe(true); // who obeys the file leaves out the frame of silence before the sound, and what fills the last one; who does not gives all of them
  await key(); await key(); await key(); await expect(page.locator('.guide')).toBeVisible();
  await expect.poll(() => sb(page, () => window.__sb.sound.voices.length)).toBe(many(ids[0]) + many(ids[1]) + PIECES.length + 2); await key(); await page.waitForFunction(() => window.__sb.state.phase === 'fight');
  await page.keyboard.press('KeyL'); await expect.poll(() => sb(page, () => window.__sb.sound.said.length)).toBeGreaterThan(0); expect(errors).toEqual([]);
}

// The voices that only the site has, laid as a deploy does, and named by the page: three lines of Germano, in the voice of Babbo. One does not come: of that line the made one is here, of the other two only these.
export async function theSite(page) {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'site-')), him = path.join(at, 'from/germano'), made = Object.values(VOICES.germano).flatMap((x) => Object.entries(x).flatMap(([f, n]) => (typeof n === 'number' ? [f] : Object.keys(n)))); fs.mkdirSync(him, { recursive: true });
  for (const n of ['ko', 'super', 'win']) fs.cpSync(here(`../../assets/voices/babbo/babbo_${n}.m4a`), path.join(him, `germano_${n}.m4a`));
  try {
    const [table, ...files] = lay(path.join(at, 'from'), path.join(at, 'm')).filter((f) => !f.endsWith('/voices.txt')), asked = []; /* their list is for who plays without a network */ expect(files.length).toBe(3);
    await page.route((u) => u.pathname === '/', async (r) => { const got = await r.fetch(), html = await got.text(); await r.fulfill({ response: got, body: html.replace(/<meta name="sb-build".*\n/, (m) => `${m}<meta name="sb-voices" content="m/${table}">\n`) }); });
    await page.route((u) => u.pathname.startsWith('/m/'), (r) => { const f = new URL(r.request().url()).pathname.slice(3); asked.push(f); return f.endsWith('germano_win.m4a') ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: f.endsWith('.json') ? 'application/json' : 'audio/mp4', body: fs.readFileSync(path.join(at, 'm', f)) }); });
    await boot(page, 'seed=1,cpu=off,p1=germano,p2=babbo'); for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible();
    const his = ['prete_name_germano', ...made.filter((f) => !['germano_ko', 'germano_super'].includes(f)), ...files.filter((f) => !f.endsWith('win.m4a')).map((f) => f.replace('.m4a', ''))].sort();
    await expect.poll(() => sb(page, () => window.__sb.sound.voices.filter((v) => v.startsWith('germano ')).map((v) => v.split(' ')[1]).sort())).toEqual(his); expect([asked[0], [...asked].sort()]).toEqual([table, [table, ...files].sort()]);
  } finally { fs.rmSync(at, { recursive: true }); }
}

// The net is away for a moment while the voices are asked for: `file` does not come once. At the beginning of the fight it is asked for again.
export async function theNet(page, file) {
  const ids = Object.keys(VOICES).slice(0, 2); let n = 0, open; const fight = new Promise((r) => { open = r; }); await page.route(`**/${file}`, async (r) => { n += 1; if (n === 1) return r.abort(); await fight; return r.continue(); }); // it is asked for again by itself after a second, and that may be before the fight: until then it does not come
  await boot(page, `seed=1,cpu=off,p1=${ids[0]},p2=${ids[1]}`);
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter'); await expect(page.locator('.guide')).toBeVisible(); await expect.poll(() => n, file).toBeGreaterThan(0); expect(await sb(page, () => window.__sb.sound.voices)).toEqual([]);
  open(); await page.keyboard.press('Enter'); await expect.poll(() => sb(page, () => window.__sb.sound.voices.length), file).toBeGreaterThan(20); expect(n, file).toBe(2);
}
export const PARTS = ['src/audio/speech.js', 'src/audio/herald.js'];
