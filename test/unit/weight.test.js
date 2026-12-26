import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browser, settle } from '../helpers/audio.js';
import { HOME } from '../../src/render/late.js';
import { boot } from '../helpers/dom.js';

// What a page asks for before anybody has touched it, in the order in which it does: thousands of bytes at most, as the files are. A server sends the code packed, a third of this.
// A number here goes up only in a commit that says why. The film has its own place, it is not in the repository.
// What is published weighs 27 kB more than what is counted here: docs/weight.md.
// 465 and not 460: how a special is done is drawn in the commands and in the first fight, by the owner's order, and the end of the ladder has its film.
const MOST = { poster: 250, code: 465, pictures: 280, map: 60, sounds: 165, music: 1000 };

const size = (files) => files.reduce((n, f) => n + fs.statSync(f).size, 0), here = (url) => decodeURIComponent(new URL(url, 'file:///').pathname).replace(/^.*\/(?=assets\/)/, '');
// A module and all that it cannot start without: what is imported on the way, when it is needed, is not in it.
function modules(file, all = new Set()) {
  if (all.has(file)) return all;
  all.add(file); for (const [, to] of fs.readFileSync(file, 'utf8').matchAll(/^(?:import|export)\b[^;'"]*['"](\.[^'"]+)['"]/gm)) modules(path.join(path.dirname(file), to), all);
  return all;
}
test('the first page is not heavier than it is said to be, and has nothing of the 3D in it', async () => {
  const env = browser(), asked = [], e = await boot({ hash: 'seed=1', audio: env.Audio, fetch: async (url) => { asked.push(here(url)); return { ok: true, text: async () => '', arrayBuffer: async () => new ArrayBuffer(8) }; } });
  for (let i = 0; i < 3; i++) { await e.settle(); await settle(); e.frame(3); }
  await e.map(); // it comes late, and its pictures are counted by themselves: the parchment and the small drawings. The large ones are asked for by the page that shows them
  const code = [...modules('src/main.js')], sounds = asked.filter((f) => f.startsWith('assets/sfx/')), music = asked.filter((f) => f.startsWith('assets/music/')), all = e.images.map((i) => here(i.src)), map = all.filter((f) => f.startsWith('assets/map/')), pictures = all.filter((f) => !map.includes(f)); assert.ok(map.includes('assets/map/sheet.webp') && map.length === 1 + new Set(Object.values(HOME)).size && map.every((f) => /(sheet|-small)\.webp$/.test(f)), `${map}`);
  assert.deepEqual(code.filter((f) => /vendor|figures\/solid/.test(f)), []); assert.deepEqual(code.filter((f) => /data\/rigs|render\/(poses|motion|body|crown)\.js$|figures\/cast/.test(f)), [], 'nor of the bodies: the title has a picture of the two'); assert.deepEqual(code.filter((f) => /render\/(look|impact|loaves|director|words|supers|comic)\.js$/.test(f)), [], 'nor of the look of a fight'); assert.ok(code.length > 50 && pictures.length > 5 && sounds.length > 10 && music.length === 1, `${[code, pictures, sounds, music].map((l) => l.length)}`);
  assert.deepEqual(asked.filter((f) => f.startsWith('assets/') && !sounds.includes(f) && !music.includes(f)), []); assert.deepEqual(sounds.filter((f) => /sfx\/.*\//.test(f)), [], 'what only one fighter can be heard doing comes with him');
  const weighs = { poster: size([fs.readFileSync('index.html', 'utf8').match(/rel="preload" as="image" href="([^"]+)"/)[1]]), code: size(['index.html', 'css/style.css', ...code]), pictures: size(pictures), map: size(map), sounds: size(sounds), music: size(music) };
  for (const [what, most] of Object.entries(MOST)) assert.ok(weighs[what] <= most * 1000, `${what}: ${weighs[what]} bytes, more than ${most}000`);
  console.log(JSON.stringify(weighs));
});
