// Puts the voices of the game in their place: copies the files that src/audio/shouts.js and herald.js ask for into assets/voices/, and writes src/data/voices.js.
//   node tools/voices.mjs <folder>...     each has a folder for every voice: babbo/babbo_super.m4a, prete/prete_ko.m4a. What a later one has takes the place of what an earlier one has.
// A line that has no file is not said, and a file that no line asks for is left out: both are only told here. assets/voices may be one of the folders.
import fs from 'node:fs';
import path from 'node:path';
import { PIECES } from '../src/audio/herald.js';
import { CALLS } from '../src/audio/shouts.js';
import { getChar, ROSTER } from '../src/data/roster.js';
import { framesOf } from './sounds.mjs';

const GROUPS = { attackLight: 'atk_light', attackHeavy: 'atk_heavy', painLight: 'hurt_light', painHeavy: 'hurt_heavy', ko: 'ko', super: 'super', strong: 'taunt', hurt: 'ouch', win: 'win' };
const EVERYBODY = Object.keys(ROSTER); // also who cannot be met yet
const SLOTS = { n: 'neutral', f: 'forward', u: 'up', b: 'back' };

const from = process.argv.slice(2), files = (who) => new Map(from.flatMap((dir) => { const d = path.join(dir, who); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.m4a')).map((f) => [path.basename(f, '.m4a'), fs.readFileSync(path.join(d, f))]) : []; }));
const to = new URL('../assets/voices/', import.meta.url), silent = [], write = []; let bytes = 0;
// The files of a line, with their frames: `<who>_<name>` or, where there are more to choose from, `<who>_<name>_1`, `_2`. The announcer has one for each piece (`many` false): herald.js asks for it by its name.
function line(who, name, all, many = true) {
  const here = [...all.keys()].filter((f) => new RegExp(`^${who}_${name}${many ? '(_\\d)?' : ''}$`).test(f)).sort(); if (!here.length) { silent.push(`${who}_${name}`); return null; }
  for (const f of here) { write.push([who, f, all.get(f)]); bytes += all.get(f).length; }
  return Object.fromEntries(here.map((f) => [f, framesOf(all.get(f))]));
}
const some = (entries) => Object.fromEntries(entries.filter(([, v]) => v));
const voices = some(EVERYBODY.map((id) => {
  const all = files(id), { commands: { special }, carisma } = getChar(id); if (!all.size) { silent.push(`${id}, all of him`); return [id, null]; }
  return [id, { ...some(Object.entries(GROUPS).map(([what, name]) => [what, line(id, name, all)])), moves: some([...Object.entries(special).map(([slot, move]) => [move, line(id, `sp_${SLOTS[slot]}`, all)]), ...(CALLS[carisma.id] ?? []).map((name) => [name, line(id, name, all)])]) }];
}));
const priest = files('prete'), herald = Object.assign({}, ...[...PIECES, ...EVERYBODY.map((id) => `name_${id}`)].map((name) => line('prete', name, priest, false)));

fs.rmSync(to, { recursive: true, force: true });
for (const [who, f, data] of write) { fs.mkdirSync(new URL(`${who}/`, to), { recursive: true }); fs.writeFileSync(new URL(`${who}/${f}.m4a`, to), data); }
const flat = (o) => (Object.keys(o).length ? `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'number' ? v : flat(v)}`).join(', ')} }` : '{}');
fs.writeFileSync(new URL('../src/data/voices.js', import.meta.url), `// Written by tools/voices.mjs: do not edit. The voices of each fighter, by what they are for (src/audio/shouts.js): { name of the file in assets/voices/<his id>/: how many frames of AAC it has }.
// \`moves\`: what he shouts when that special starts. What is not here is silence.
export const VOICES = {
${Object.entries(voices).map(([id, v]) => `  ${id}: {\n${Object.entries(v).map(([k, x]) => `    ${k}: ${flat(x)},\n`).join('')}  },\n`).join('')}};
// The pieces of the announcer (src/audio/herald.js), in assets/voices/prete/.
export const HERALD = ${flat(herald)};
`);
const used = new Set(write.map(([, f]) => f)), unused = [...EVERYBODY, 'prete'].flatMap((who) => [...files(who).keys()]).filter((f) => !used.has(f));
console.log(`${write.length} files, ${bytes} bytes; silent: ${silent.join(', ') || 'nobody'}; asked for by nobody, and left out: ${unused.join(', ') || 'none'}`);
