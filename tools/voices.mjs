// Puts the voices of the game in their place: copies the files that src/audio/shouts.js and herald.js ask for into assets/voices/, and writes src/data/voices.js.
//   node tools/voices.mjs <folder>...     each has a folder for every voice: babbo/babbo_super.m4a, prete/prete_ko.m4a. What a later one has takes the place of what an earlier one has.
// A line that has no file is not said, and a file that no line asks for is left out: both are only told here. assets/voices may be one of the folders.
//   node tools/voices.mjs --real <folder> <to>     the voices that are not in the repository, for tools/deploy.sh: see lay() below
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PIECES } from '../src/audio/herald.js';
import { CALLS, linesOf } from '../src/audio/shouts.js';
import { getChar, ROSTER, ROSTER_ORDER } from '../src/data/roster.js';
import { lineOf } from './files.mjs';
import { framesOf } from './sounds.mjs';

// Bytes: of the voices of two who fight. `made`: those of the repository. `real`: when the site has voices of its own, which say whole sentences; no match waits for them.
export const MOST = { made: 420e3, real: 640e3 };
const GROUPS = { attackLight: 'atk_light', attackHeavy: 'atk_heavy', painLight: 'hurt_light', painHeavy: 'hurt_heavy', ko: 'ko', super: 'super', strong: 'taunt', hurt: 'ouch', win: 'win' };
const EVERYBODY = Object.keys(ROSTER); // also who cannot be met yet
const SLOTS = { n: 'neutral', f: 'forward', u: 'up', b: 'back' };
const to = new URL('../assets/voices/', import.meta.url);

// The files of `who` in these folders, by name.
const filesIn = (from, who) => new Map(from.flatMap((dir) => { const d = path.join(dir, who); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.m4a')).map((f) => [path.basename(f, '.m4a'), fs.readFileSync(path.join(d, f))]) : []; }));
// The files of a line, with their frames: `<who>_<name>` or, where there are more to choose from, `<who>_<name>_1`, `_2`; null if there is none. The announcer has one for each piece (`many` false): herald.js asks for it by its name.
function line(who, name, all, many = true) {
  const here = [...all.keys()].filter((f) => new RegExp(`^${who}_${name}${many ? '(_\\d)?' : ''}$`).test(f)).sort();
  return here.length ? Object.fromEntries(here.map((f) => { try { return [f, framesOf(all.get(f))]; } catch (e) { throw new Error(`${f}: ${e.message}`); } })) : null;
}
const some = (entries) => Object.fromEntries(entries.filter(([, v]) => v));
// All that a fighter says, by what it is for; `none(name)` is told of each line that has no file.
function saysOf(id, all, none = () => {}) {
  const { commands: { special }, carisma } = getChar(id), one = (name) => { const files = line(id, name, all); if (!files) none(`${id}_${name}`); return files; };
  return { ...some(Object.entries(GROUPS).map(([what, name]) => [what, one(name)])), moves: some([...Object.entries(special).map(([slot, move]) => [move, one(`sp_${SLOTS[slot]}`)]), ...(CALLS[carisma.id] ?? []).map((name) => [name, one(name)])]) };
}

// The voices that are not in the repository, in `from` as the others: <id>/<id>_ko_1.m4a. They go into `into`, which is m/ of the site, each in a folder that has the name of what is in it, and beside them voices.json, which says what
// each line has: { id: { line (linesOf): { <folder>/<name>: frames } } }, and voices.txt, the list of all of them (tools/files.mjs). src/audio/speech.js plays them in the place of the made ones, line by line, for a page that names that table. Only who is in the game is looked at. It gives the
// address under `into` of all that it has put there, the table first; nothing, if there is nothing. If one of them is no file of ours, or two who fight would weigh more than they may, that is an error, and nothing is written.
export function lay(from, into, tell = () => {}) {
  const real = {}, write = [], weighs = ROSTER_ORDER.map((id) => {
    const all = filesIn([from], id), his = linesOf(saysOf(id, all)), used = new Set(Object.values(his).flatMap(Object.keys)), made = filesIn([fileURLToPath(to)], id), lines = linesOf(saysOf(id, made)), stay = Object.keys(lines).filter((what) => !his[what]).flatMap((what) => Object.keys(lines[what]));
    const at = (name) => `${folderOf(all.get(name))}/${name}`, unused = [...all.keys()].filter((f) => !used.has(f)); for (const name of used) write.push([`${at(name)}.m4a`, all.get(name)]);
    if (used.size) { real[id] = Object.fromEntries(Object.entries(his).map(([what, files]) => [what, Object.fromEntries(Object.entries(files).map(([name, frames]) => [at(name), frames]))])); tell(`${id}: ${used.size} files, for ${Object.keys(his).length} lines of ${Object.keys(lines).length}`); }
    if (unused.length) tell(`asked for by nobody, and left out: ${unused.join(', ')}`);
    return [...used].reduce((n, f) => n + all.get(f).length, 0) + stay.reduce((n, f) => n + made.get(f).length, 0);
  });
  const strangers = fs.readdirSync(from, { withFileTypes: true }).filter((d) => d.isDirectory() && !ROSTER_ORDER.includes(d.name)).length; if (strangers) tell(`left out: ${strangers} who cannot be met in the game`); // how many, not who
  const two = weighs.sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0); if (two > MOST.real) throw new Error(`${two} bytes for the two with most to say, more than ${MOST.real}`);
  if (!write.length) return [];
  const table = Buffer.from(JSON.stringify(real)), at = folderOf(table); write.unshift([`${at}/voices.json`, table]);
  write.push([`${at}/voices.txt`, Buffer.from(write.map(([f, data]) => `${lineOf(`m/${f}`, data)}\n`).join(''))]); // for who plays without a network (src/app/offline.js)
  for (const [at, data] of write) { const f = path.join(into, at); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); }
  return write.map(([at]) => at);
}
const folderOf = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16); // as tools/deploy.sh names those of the rest

function make(from) {
  const silent = [], write = new Map(), none = (name) => silent.push(name), keep = (who, all, files) => { for (const f of Object.keys(files ?? {})) write.set(f, [who, all.get(f)]); return files; };
  const voices = some(EVERYBODY.map((id) => {
    const all = filesIn(from, id); if (!all.size) { none(`${id}, all of him`); return [id, null]; }
    const says = saysOf(id, all, none); for (const files of Object.values(linesOf(says))) keep(id, all, files); return [id, says];
  }));
  const priest = filesIn(from, 'prete'), herald = Object.assign({}, ...[...PIECES, ...EVERYBODY.map((id) => `name_${id}`)].map((name) => { const files = line('prete', name, priest, false); if (!files) none(`prete_${name}`); return keep('prete', priest, files); }));
  const unused = [...EVERYBODY, 'prete'].flatMap((who) => [...filesIn(from, who).keys()]).filter((f) => !write.has(f));

  fs.rmSync(to, { recursive: true, force: true });
  for (const [f, [who, data]] of write) { fs.mkdirSync(new URL(`${who}/`, to), { recursive: true }); fs.writeFileSync(new URL(`${who}/${f}.m4a`, to), data); }
  const flat = (o) => (Object.keys(o).length ? `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'number' ? v : flat(v)}`).join(', ')} }` : '{}');
  fs.writeFileSync(new URL('../src/data/voices.js', import.meta.url), `// Written by tools/voices.mjs: do not edit. The voices of each fighter, by what they are for (src/audio/shouts.js): { name of the file in assets/voices/<his id>/: how many frames of AAC it has }.
// \`moves\`: what he shouts when that special starts. What is not here is silence.
export const VOICES = {
${Object.entries(voices).map(([id, v]) => `  ${id}: {\n${Object.entries(v).map(([k, x]) => `    ${k}: ${flat(x)},\n`).join('')}  },\n`).join('')}};
// The pieces of the announcer (src/audio/herald.js), in assets/voices/prete/.
export const HERALD = ${flat(herald)};
`);
  console.log(`${write.size} files, ${[...write.values()].reduce((n, [, data]) => n + data.length, 0)} bytes; silent: ${silent.join(', ') || 'nobody'}; asked for by nobody, and left out: ${unused.join(', ') || 'none'}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , how, ...rest] = process.argv; if (how !== '--real') make([how, ...rest].filter(Boolean)); else for (const at of lay(...rest, (what) => console.error(`voices: ${what}`))) console.log(at);
}
