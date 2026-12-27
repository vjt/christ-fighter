import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { FAMILY, FONT, WEIGHTS } from '../../src/data/font.js';
import { LESSONS, WORDS as LESSON_WORDS } from '../../src/data/lessons.js';
import { RADIO, WORDS as RADIO_WORDS } from '../../src/data/radio.js';
import { T } from '../../src/data/strings.js';
import { NAMES } from '../../src/app/wardrobe.js';
import { WORDS as BOARD_WORDS } from '../../src/app/board.js';
import { WORDS } from '../../src/app/feedback.js';
import { WORDS as OFFLINE_WORDS } from '../../src/app/offline.js';
import { boot } from '../helpers/dom.js';

const css = fs.readFileSync('css/style.css', 'utf8'), near = [...css.matchAll(/@font-face \{ font-family: (Near\w*); font-weight: (\d+ \d+); src: local\([^;]+; size-adjust: (\d+)%; ascent-override: (\d+)%; descent-override: (\d+)%; line-gap-override: 0%; \}/g)], faces = [...css.matchAll(/@font-face \{ font-family: (\w+); font-weight: (\d+) (\d+); font-display: (\w+); src: url\(\.\.\/([^)]+)\)/g)].map(([, family, from, to, display, file]) => ({ family, from: +from, to: +to, display, file }));

// The letters that a woff2 file has: its tables come one after the other, packed together.
function lettersOf(file) {
  const d = fs.readFileSync(file), tables = []; let at = 48;
  const number = () => { let n = 0; for (;;) { const b = d[at++]; n = n * 128 + (b & 127); if (b < 128) return n; } };
  for (let i = 0; i < d.readUInt16BE(12); i++) { const flags = d[at++], id = flags & 63; if (id === 63) at += 4; const length = number(), own = (id === 10 || id === 11) === (flags >> 6 === 0); tables.push({ id, length: own ? number() : length }); } // of glyf and loca what counts is how long they are as they are packed
  const all = zlib.brotliDecompressSync(d.subarray(at, at + d.readUInt32BE(20))); let from = 0; for (const t of tables) { if (t.id === 0) break; from += t.length; } // 0: cmap
  const map = all.subarray(from), got = new Set();
  for (let i = 0; i < map.readUInt16BE(2); i++) {
    const sub = map.readUInt32BE(8 + 8 * i); if (map.readUInt16BE(sub) !== 4) continue; const n = map.readUInt16BE(sub + 6);
    for (let k = 0; k < n; k += 2) for (let c = map.readUInt16BE(sub + 16 + n + k); c <= map.readUInt16BE(sub + 14 + k) && c < 0xffff; c++) got.add(String.fromCharCode(c));
  }
  return got;
}
const words = (o) => (typeof o === 'string' ? o : o && typeof o === 'object' ? Object.values(o).map(words).join('') : '');

test('every letter that the game writes is in our files, but for the arrows', () => {
  assert.equal(faces.length, WEIGHTS.length); const page = fs.readFileSync('index.html', 'utf8').split('<body>')[1].replace(/<!--.*?-->|<[^>]+>/gs, '');
  for (const { file } of faces) { const has = lettersOf(file); assert.ok(has.size > 100, file); assert.deepEqual([...new Set(words([T, NAMES]) + words(LESSONS) + words(LESSON_WORDS) + words(BOARD_WORDS) + words(OFFLINE_WORDS) + words(WORDS) + words(RADIO_WORDS) + RADIO.map((p) => p.name).join('') + page + '0123456789')].filter((c) => c.trim() && !has.has(c) && !'←→↑↓'.includes(c)), [], file); assert.ok(fs.statSync(file).size < 12_000, file); }
});
test('the pages and the canvas have the same letters, for every weight, and nobody waits for them', () => {
  for (const [i, w] of WEIGHTS.entries()) { const { family, from, to, display } = faces[i]; assert.equal(family, FAMILY); assert.ok(from <= w && w <= to); assert.equal(display, 'swap'); }
  assert.equal(faces[0].to + 1, faces[1].from); assert.equal(css.match(/--font: ([^;]+);/)[1], FONT); assert.ok(!css.replace(/--font: [^;]+;/, '').includes('sans-serif'));
  assert.deepEqual(near.map(([, name]) => name), FONT.match(/Near\w*/g).flatMap((name) => [name, name])); for (const [, name, , size, up, down] of near) assert.ok(Math.abs((size * up) / 100 - 100) < 1 && Math.abs((size * down) / 100 - 20) < 1, `${name}: as high as ours`);
  const html = fs.readFileSync('index.html', 'utf8'); for (const { file } of faces) assert.ok(html.includes(`<link rel="preload" as="font" type="font/woff2" href="${file}" crossorigin>`), file); assert.match(fs.readFileSync('assets/fonts/OFL.txt', 'utf8'), /SIL OPEN FONT LICENSE/);
});
test('when they come the words on the canvas are written again; if they never do, the game goes on', async () => {
  const drawn = (e) => { const n = e.log.length; e.frame(3); return e.log.length > n; };
  let come; const e = await boot({ hash: 'seed=1', fonts: () => new Promise((r) => { come = r; }) }); e.frame(5); assert.equal(drawn(e), false); come([]); await e.settle();
  const f = await boot({ hash: 'seed=1', fonts: async () => { throw new Error('no network'); } }); f.frame(5); await f.settle(); assert.equal(drawn(f), false); assert.equal(f.sb.screen, 'title');
});
