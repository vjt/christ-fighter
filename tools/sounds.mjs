// Puts the sounds of the game in their place: copies the files that src/audio/cues.js asks for into assets/sfx/, and writes src/data/sounds.js.
//   node tools/sounds.mjs <folder of .m4a>...     assets/sfx may be one of them
// A sound that only one fighter can make is in a folder with his name, there and here (gesu/resurrection.m4a), and comes with him (src/audio/player.js).
// A sound may have variants, one file each, and they are played in turn: hit_light_1.m4a, hit_light_2.m4a. With a letter in place of the number they are proposals, and one is CHOSEN.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { IDS } from '../src/audio/cues.js';

const CHOSEN = { hit_heavy: 'a' };
const RATE = 48000, FRAME = 1024; // samples

// How many frames of AAC a file has. It throws if it is not what the player counts on: 48 kHz, and an edit list that hides the first frame, which is the encoder's own silence.
export function framesOf(b) {
  const at = (name) => { const i = b.indexOf(name); if (i < 0) throw new Error(`no ${name}`); return i; };
  const rate = b.readUInt32BE(at('mdhd') + 16), list = at('elst'), edits = b.readUInt32BE(list + 8), start = b.readInt32BE(list + 16);
  if (rate !== RATE) throw new Error(`${rate} Hz, not ${RATE}`);
  if (edits !== 1 || start !== FRAME) throw new Error(`${edits} edits, from sample ${start}: it should be one, from ${FRAME}`);
  return b.readUInt32BE(at('stsz') + 12);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const to = new URL('../assets/sfx/', import.meta.url), data = new Map(process.argv.slice(2).flatMap((dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.m4a')).map((f) => [f, fs.readFileSync(path.join(dir, f))]))), here = [...data.keys()].sort(), sounds = {};
  for (const id of IDS) {
    const files = here.filter((f) => new RegExp(`^(\\w+/)?${id}(_${CHOSEN[id] ?? '\\d'})?\\.m4a$`).test(f)); if (!files.length) throw new Error(`no file for ${id}`);
    sounds[id] = Object.fromEntries(files.map((f) => [f.slice(0, -'.m4a'.length), framesOf(data.get(f))]));
  }
  fs.rmSync(to, { recursive: true, force: true });
  for (const name of Object.values(sounds).flatMap(Object.keys)) { const file = new URL(`${name}.m4a`, to); fs.mkdirSync(new URL('.', file), { recursive: true }); fs.writeFileSync(file, data.get(`${name}.m4a`)); }
  const line = ([id, files]) => `  ${id}: { ${Object.entries(files).map(([name, n]) => `${name.includes('/') ? `'${name}'` : name}: ${n}`).join(', ')} },\n`;
  fs.writeFileSync(new URL('../src/data/sounds.js', import.meta.url), `// Written by tools/sounds.mjs: do not edit. The files of each sound (assets/sfx/<name>.m4a), and how many frames of AAC each has. Those in a folder are of the fighter with that name, and come with him.\nexport const SOUNDS = {\n${Object.entries(sounds).map(line).join('')}};\n`);
  console.log(`${Object.values(sounds).flatMap(Object.keys).length} files for ${IDS.length} sounds`);
}
