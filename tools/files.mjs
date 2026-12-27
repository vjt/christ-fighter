// All the files of a published build, for who plays without a network (src/app/offline.js): a line each, `<the start of its hash> <bytes> <its address from the page>`.
//   node tools/files.mjs <folder of the page> <build>     prints them: deploy.sh and release/pack.sh write b/<build>/files.txt with it
// They are those of b/<build>/ that a page may ask for, and those that src/data/stored.js in there says to be under m/. The voices that only the site has are not here: their list is beside their table (tools/voices.mjs), because they come and go without a build.
//   node tools/files.mjs --alone <sw.js>     prints what they tell sed, so that the page has the button for it: nothing, if ON is false in that file
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const lineOf = (at, data) => `${createHash('sha256').update(data).digest('hex').slice(0, 16)} ${data.length} ${at}`;
export async function filesOf(root, build) {
  const its = path.join(root, 'b', build), { STORED, KEPT } = await import(pathToFileURL(path.resolve(its, 'src/data/stored.js')).href), inside = (dir) => (fs.existsSync(path.join(its, dir)) ? fs.readdirSync(path.join(its, dir), { recursive: true }).map((f) => path.join(dir, f)) : []);
  const own = ['css', 'src', 'assets'].flatMap(inside).filter((f) => f !== 'src/package.json' && fs.statSync(path.join(its, f)).isFile()).map((f) => `b/${build}/${f}`); // package.json is for the server of the board
  return [...own.sort(), ...new Set([...Object.values(STORED).map(({ at }) => at), ...Object.values(KEPT)].map((at) => `m/${at}`))];
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [, , root, build] = process.argv;
  if (root !== '--alone') for (const at of await filesOf(root, build)) console.log(lineOf(at, fs.readFileSync(path.join(root, at))));
  else if (/^const ON = true;/m.test(fs.readFileSync(build, 'utf8'))) console.log('/name="sb-build"/a <meta name="sb-offline" content="yes">');
}
