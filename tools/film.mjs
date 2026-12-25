// What the game must know of its films before it has them: how many bytes, how many seconds. node tools/film.mjs <file.mp4>   prints src/data/film.js, node tools/film.mjs <directory of the endings>   src/data/finals.js (deploy.sh)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { linesOf } from '../src/app/lines.js';
import { ENDINGS } from '../src/data/finals.js';

function* boxes(d, from = 0, to = d.length) { for (let at = from; at < to;) { const size = d.readUInt32BE(at); if (size < 8) throw new Error('a box without a size'); yield { type: d.toString('latin1', at + 4, at + 8), from: at + 8, to: at + size }; at += size; } }
export function filmOf(file) {
  const d = fs.readFileSync(file), all = [...boxes(d)], order = all.map((b) => b.type), moov = all.find((b) => b.type === 'moov');
  if (order.indexOf('moov') > order.indexOf('mdat')) throw new Error(`${file}: its index is not at the front, it cannot start before all of it is here`);
  const { from } = [...boxes(d, moov.from, moov.to)].find((b) => b.type === 'mvhd'), long = d[from] === 1;
  return { bytes: d.length, seconds: long ? Number(d.readBigUInt64BE(from + 24)) / d.readUInt32BE(from + 20) : d.readUInt32BE(from + 16) / d.readUInt32BE(from + 12) };
}
// Those at the top of the ladder, each by the name of who has won it: all those that src/data/finals.js names here, and no other, or the game would ask for one that is not there. Who has only a sentence there (no `bytes`) has only his <name>.txt here.
// Beside each of them what is said in it (src/app/lines.js): the lines in their order, none on another nor beyond the end, and none that would take more than two rows on the smallest phone. And <name>.txt, what is said
// of him at the top: one sentence, no longer than that of the stand-in, which is the one that was seen to fit. What is wrong is told without the words: they are not known before the game is out.
const HEAVIEST = 3e6; // bytes: on a slow phone it comes while two matches are fought
const LONGEST = 100; // letters
const ROOM = Math.max(...Object.values(ENDINGS).map((one) => one.says.length));
function checkLines(file, seconds) {
  const lines = linesOf(fs.readFileSync(file, 'utf8')), wrong = (what) => { throw new Error(`${file}: ${what}`); }; if (!lines.length) wrong('no line in it');
  let end = 0; for (const { from, to, text } of lines) { if (!(from >= end && to > from && to <= seconds + 0.1)) wrong(`a line from ${from} to ${to}, after ${end}, in ${seconds} seconds`); if (!text || text.length > LONGEST) wrong(`${text.length} letters in the line at ${from}`); end = to; }
}
function sentenceOf(file) {
  if (!fs.existsSync(file)) throw new Error(`${file} is missing`);
  const says = fs.readFileSync(file, 'utf8').trim(); if (!says || says.includes('\n')) throw new Error(`${file}: it is not one sentence`);
  if (says.length > ROOM) throw new Error(`${file}: ${says.length} letters, more than ${ROOM}`); return says;
}
export function endingsOf(dir, names = Object.keys(ENDINGS), silent = names.filter((n) => ENDINGS[n] && !ENDINGS[n].bytes)) {
  const there = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.mp4')).map((f) => f.slice(0, -4)) : [];
  const films = names.filter((n) => !silent.includes(n)), missing = films.filter((n) => !there.includes(n)), more = there.filter((n) => !films.includes(n));
  if (missing.length || more.length) throw new Error(`${dir}: ${[...missing.map((n) => `${n}.mp4 is missing`), ...more.map((n) => `${n}.mp4 is of nobody`)].join(', ')}`);
  return Object.fromEntries(names.map((n) => {
    const says = () => sentenceOf(`${dir}/${n}.txt`); if (silent.includes(n)) return [n, { says: says() }];
    const one = filmOf(`${dir}/${n}.mp4`); if (one.bytes > HEAVIEST) throw new Error(`${dir}/${n}.mp4: ${one.bytes} bytes, more than ${HEAVIEST}`);
    const said = `${dir}/${n}.vtt`; if (!fs.existsSync(said)) throw new Error(`${said} is missing`); checkLines(said, one.seconds);
    return [n, { ...one, says: says() }];
  }));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , what] = process.argv, said = (one) => `{ ${Object.entries(one).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')} }`;
  console.log(what.endsWith('.mp4') ? `export const FILM = ${said(filmOf(what))};` : `export const ENDINGS = { ${Object.entries(endingsOf(what)).map(([n, one]) => `${n}: ${said(one)}`).join(', ')} };`);
}
