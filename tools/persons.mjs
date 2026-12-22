// For a branch of trials only: hard.mjs (a person of the script against each of the six) and room.mjs (the room the computer leaves) on two trees, before and after.
//   node tools/persons.mjs <before> <after>
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const dirs = process.argv.slice(2).map((d) => path.resolve(d)), levels = ['chierichetto', 'parroco', 'inquisitore'], ids = ['babbo', 'gesu', 'giuseppe', 'asinello', 'bue', 'madonna'], jobs = [], out = [];
for (const level of levels) for (const [i, dir] of dirs.entries()) { jobs.push([`ROOM ${i ? 'after ' : 'before'}`, ['tools/room.mjs', dir, '12', level]]); for (const id of ids) jobs.push([`HARD ${i ? 'after ' : 'before'} ${level.padEnd(12)}`, ['tools/hard.mjs', dir, id, '100', level]]); }
const key = (name, args) => [name, ...args.slice(2)].join(' '), order = jobs.map((j) => key(...j));
await Promise.all(Array.from({ length: os.cpus().length }, async () => {
  while (jobs.length) { const [name, args] = jobs.shift(); await new Promise((done) => { const c = spawn(process.execPath, args); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.on('data', (d) => { s += `FAILED ${d}`; }); c.on('close', () => { out.push([key(name, args), s.trim().split('\n').map((l) => `TRY ${name} ${l}`).join('\n')]); done(); }); }); }
}));
for (const k of order) console.log(out.find((x) => x[0] === k)?.[1] ?? k);
