// What the game must know of the film before it has it: how many bytes, how many seconds. node tools/film.mjs <file.mp4>   prints src/data/film.js (deploy.sh)
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

function* boxes(d, from = 0, to = d.length) { for (let at = from; at < to;) { const size = d.readUInt32BE(at); if (size < 8) throw new Error('a box without a size'); yield { type: d.toString('latin1', at + 4, at + 8), from: at + 8, to: at + size }; at += size; } }
export function filmOf(file) {
  const d = fs.readFileSync(file), all = [...boxes(d)], order = all.map((b) => b.type), moov = all.find((b) => b.type === 'moov');
  if (order.indexOf('moov') > order.indexOf('mdat')) throw new Error(`${file}: its index is not at the front, it cannot start before all of it is here`);
  const { from } = [...boxes(d, moov.from, moov.to)].find((b) => b.type === 'mvhd'), long = d[from] === 1;
  return { bytes: d.length, seconds: long ? Number(d.readBigUInt64BE(from + 24)) / d.readUInt32BE(from + 20) : d.readUInt32BE(from + 16) / d.readUInt32BE(from + 12) };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const { bytes, seconds } = filmOf(process.argv[2]); console.log(`export const FILM = { bytes: ${bytes}, seconds: ${seconds} };`); }
