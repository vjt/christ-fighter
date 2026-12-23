import fs from 'node:fs';
import { expect } from '@playwright/test';
import { boot, sb, shot } from './helpers.js';
import { MUSIC } from '../../src/data/music.js';
import { RADIO, WORDS } from '../../src/data/radio.js';
import { T } from '../../src/data/strings.js';
import { framesOf } from '../../tools/sounds.mjs';

// The radio in a real browser. In place of the pieces of the game there is a short tune of ours (loop.mjs), so that one is heard to its end; the bonus tracks are read as they are in `theTracks`.
const here = (f) => new URL(f, import.meta.url).pathname, LOOP = [0.4, 5.2], GAME = Object.keys(MUSIC).length, clock = /^\d:\d\d \/ \d:\d\d$/;
const tune = (r) => r.fulfill({ contentType: 'audio/mp4', body: fs.readFileSync(here('loop.m4a')) });
async function short(page) {
  await page.route('**/src/data/music.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const MUSIC = ${JSON.stringify(Object.fromEntries(Object.entries(MUSIC).map(([k, p]) => [k, { ...p, file: `loop-${k}`, loop: LOOP }])))};` }));
  await page.route('**/assets/music/loop-*.m4a', tune);
}
const row = (page, i) => page.locator('.tune').nth(i), says = (page, i) => row(page, i).locator('span').nth(1), button = (page, name) => page.getByRole('button', { name, exact: true });
const lit = (page) => page.locator('.tune').evaluateAll((all) => all.flatMap((b, i) => (b.getAttribute('aria-pressed') === 'true' ? [i] : [])));
export async function open(page) { await button(page, T.radio).click(); await expect(page.locator('.radio')).toBeVisible(); }

// Nothing goes off the screen or on two lines, nothing is small, the page does not move, and the list does, down to its last row.
async function fits(page, name) {
  const seen = await page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); }, list = document.querySelector('.list'), all = [...document.querySelectorAll('.radio > *, .radio .row > *')].filter((e) => e.offsetParent), root = document.scrollingElement, was = list.scrollTop;
    const lines = (e) => { const q = document.createRange(); q.selectNodeContents(e); return new Set([...q.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom / 6))).size; }, words = [...document.querySelectorAll('.radio *')].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
    const out = { boxes: all.map((e) => [e.textContent.slice(0, 30), ...box(e)]), broken: words.filter((e) => e.tagName !== 'H1' && lines(e) > 1).map((e) => e.textContent), small: Math.min(...words.map((e) => parseFloat(getComputedStyle(e).fontSize))), low: Math.min(...[...document.querySelectorAll('.radio button')].map((b) => b.getBoundingClientRect().height)),
      page: [root.scrollWidth, root.scrollHeight, innerWidth, innerHeight], wide: list.scrollWidth - list.clientWidth, over: [...list.children].filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent), rows: list.clientHeight / (list.children[1].offsetTop - list.children[0].offsetTop) };
    list.scrollTop = 1e6; const [, top, , bottom] = box(list), last = box(list.lastElementChild); out.last = last[1] >= top && last[3] <= bottom; list.scrollTop = was; return out;
  }), [w, h, vw, vh] = seen.page;
  console.log('RADIO', name, JSON.stringify(seen)); expect(w <= vw && h <= vh, `${name}: the page does not scroll`).toBe(true);
  for (const [what, x, y, right, bottom] of seen.boxes) expect(x >= 0 && y >= 0 && right <= vw && bottom <= vh, `${name}: ${what} ${[x, y, right, bottom]}`).toBe(true);
  const { broken, over, wide, last } = seen; expect({ 'on two lines': broken, 'wider than their row': over, 'the list wider than itself': wide, 'its last row in sight': last }, name).toEqual({ 'on two lines': [], 'wider than their row': [], 'the list wider than itself': 0, 'its last row in sight': true }); expect(seen.small, name).toBeGreaterThanOrEqual(18); expect(seen.low, name).toBeGreaterThanOrEqual(44); expect(seen.rows, `${name}: rows in sight`).toBeGreaterThan(3);
}

// Each thing that a row may say, at every size, with a picture. The first bonus track never comes, and the second is refused.
export async function thePage(page, name, sizes, flags = 'seed=1') {
  await short(page); await page.route('**/assets/music/bonus-1.m4a', () => {}); await page.route('**/assets/music/bonus-2.m4a', (r) => r.fulfill({ status: 404 }));
  await boot(page, flags); await page.waitForFunction(() => window.__sb.artReady); const music = () => sb(page, () => window.__sb.sound.music?.piece), sound = (i) => button(page, `${T.sound}: ${T.sounds[i]}`);
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h }); const look = async (what) => { await page.waitForTimeout(200); await fits(page, `${what} ${w}x${h}`); await shot(page, `radio-${what}-${w}-${name}`); };
    await open(page); expect(await lit(page)).toEqual([]); await expect.poll(music, 'the music of the menu goes on').toBe('menu'); await look('open');
    await row(page, 2).click(); await expect(says(page, 2)).toHaveText(/^0:0[34] \/ 0:07$/); expect(await lit(page)).toEqual([2]); const full = await row(page, 2).evaluate((b) => parseFloat(getComputedStyle(b).backgroundSize)); expect(full).toBeGreaterThan(40); expect(full).toBeLessThan(70); await look('plays');
    await row(page, GAME).click(); await expect(says(page, GAME)).toHaveText(WORDS.coming); expect(await lit(page)).toEqual([GAME]); await look('comes');
    await row(page, GAME + 1).click(); await expect(says(page, GAME + 1)).toHaveText(WORDS.lost); expect(await lit(page)).toEqual([]); await look('lost');
    const third = GAME + 2; await sound(0).click(); await row(page, third).click(); await expect(says(page, third)).toHaveText(WORDS.off); // the longest name beside the longest word
    await expect(page.getByText(WORDS.hush)).toBeVisible(); expect(await music()).toBe(undefined); await look('off');
    await sound(1).click(); await sound(2).click(); await expect(page.getByText(WORDS.hush)).toBeHidden(); await expect(says(page, third)).toHaveText(clock); await row(page, third).click(); await expect(says(page, third)).toHaveText(''); expect(await lit(page)).toEqual([]);
    await row(page, 3).click(); await expect(says(page, 3)).toHaveText(clock); await button(page, T.back).click(); await expect(page.locator('.radio')).toHaveCount(0); await expect.poll(music).toBe('menu');
  }
}
// One that goes round is heard for its loop and two seconds more, one that does not to the end of its file; each is asked for when the one before it has ended.
export async function theEnd(page, name) {
  await short(page); for (const i of [1, 2]) await page.route(`**/assets/music/bonus-${i}.m4a`, tune); const asked = []; page.on('request', (r) => { const [, file] = r.url().match(/assets\/music\/(.*)\.m4a/) ?? []; if (file) asked.push([file, Date.now()]); });
  const { errors } = await boot(page, 'seed=1'); await page.waitForFunction(() => window.__sb.artReady); await open(page); const last = GAME - 1, on = async (i) => { await expect.poll(() => lit(page), { timeout: 15_000 }).toEqual([i]); await expect(says(page, i)).toHaveText(clock); return Date.now(); };
  await row(page, last).click(); const times = [await on(last), await on(last + 1), await on(last + 2)], lasts = times.slice(1).map((t, i) => t - times[i]); console.log('RADIO', name, 'heard for', JSON.stringify(lasts), 'ms; asked', JSON.stringify(asked.map(([f, t]) => [f, t - times[0]])));
  expect(asked.map(([f]) => f)).toEqual(['loop-menu', `loop-${Object.keys(MUSIC)[last]}`, 'bonus-1', 'bonus-2']); expect(asked[2][1] - times[0]).toBeGreaterThan(6500); expect(lasts[0]).toBeGreaterThan(6500); expect(lasts[1]).toBeGreaterThan(4800); expect(lasts[1]).toBeLessThan(lasts[0]); expect(errors).toEqual([]);
}
// A file of the page that does not come: the title says so, and the next press asks for it again.
export async function theNet(page, file) {
  let n = 0; await page.route(`**/${file}`, (r) => { n += 1; return n === 1 ? r.abort() : r.continue(); }); await boot(page, 'seed=1'); await page.waitForFunction(() => window.__sb.artReady); expect(n, 'nobody asks for it before').toBe(0);
  await button(page, T.radio).click(); await expect(page.getByText(T.notComing)).toBeVisible(); await open(page); await expect(page.locator('.tune')).toHaveCount(RADIO.length); expect(n).toBe(2);
}
export const PARTS = ['src/data/radio.js', 'src/audio/radio.js', 'src/app/radio.js'];
// This browser reads every bonus track, and it is as long as its file says.
export async function theTracks(page, name) {
  await boot(page, 'seed=1'); const files = RADIO.slice(GAME).map((r) => r.piece.file), all = {};
  for (const file of files) all[file] = await page.evaluate(async (f) => { const from = location.href.split('#')[0], b = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await (await fetch(new URL(`assets/music/${f}.m4a`, from))).arrayBuffer()); let peak = 0; for (const v of b.getChannelData(0)) peak = Math.max(peak, Math.abs(v)); return [(b.duration * 48000) / 1024, peak]; }, file);
  console.log('TRACKS', name, JSON.stringify(all)); for (const [file, [frames, peak]] of Object.entries(all)) { const has = framesOf(fs.readFileSync(here(`../../assets/music/${file}.m4a`))); expect(frames > has - 3 && frames <= has, `${file}: ${frames} of ${has}`).toBe(true); expect(peak, file).toBeLessThan(1); expect(peak, file).toBeGreaterThan(0.1); }
}
