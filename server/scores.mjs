#!/usr/bin/env node
// The game's board: who has climbed the Scala Santa and who has beaten whom, a ranking for each difficulty. Node alone, no packages.
//
//     SCORES_FILE     where the lines are kept (required). It is written anew beside itself and moved there, so its directory must be writable
//     SCORES_BUILDS   the directory of the published builds, `b` of the site: the rules are those of the build that was played, <build>/src/sim/judge.js (required)
//     SCORES_BIND     host:port (default 127.0.0.1:8097)
//
//     GET  /scores           the board: ten lines a ranking, and the points of the hundredth
//     GET  /scores/<build>   204 if what is played with that build can be taken, 410 if not: tools/deploy.sh asks before it shows a build to anybody
//     POST /scores           { build, name, mode, saint, level, from or rival, matches }, application/json, as src/app/board.js sends it
//                            200 { name, place, points, board }, 400 bad input, 403 a name that cannot be, or a name or a line that was taken off, 410 a build that is gone,
//                            413 too long, 422 it does not play out, 429 too many are waiting, 503 it cannot be done now
//
//     node scores.mjs list [words]          every line with its id, or those that have these words in them; the last that came are the last
//     node scores.mjs off name <name>       takes a name off, however it is written, and lets it in no more
//     node scores.mjs off line <id> [...]   takes a line off, or many, and none comes back if the same matches are sent again, all or some of them
//     node scores.mjs on name|line <...>    lets it in again (what was taken off is gone)
// These need no restart: the server reads what is off again when it changes.
//
// Anybody can write here, so nothing of what comes in is believed. Points are not sent: the match is, and it is played again, in a thread of its own with little time and memory, one at a time.
// A name is somebody else's words: it is cleaned, and never an order. No address and no device is stored. The limit per person is nginx's.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

export const LIMITS = { body: 256 * 1024, name: 16, kept: 100, shown: 10, waiting: 8, time: 10_000, memory: 128 }; // bytes, letters, lines, lines, matches, milliseconds, megabytes
const LEVELS = ['chierichetto', 'parroco', 'inquisitore'], FIELDS = ['build', 'name', 'mode', 'saint', 'level', 'from', 'rival', 'matches'];

class No extends Error { constructor(status, why) { super(why); this.status = status; } }

// What a name is made of: an emoji, whole, or a letter, a figure, a sign, with no more than two marks on it; no control, no direction of writing, nothing that takes no room or cannot be seen. What this Node does
// not know yet stays: this year's emoji.
const VISIBLE = /\p{RGI_Emoji}|[[\p{L}\p{N}\p{P}\p{S}\p{Cn} ]--\p{Default_Ignorable_Code_Point}--\p{Noncharacter_Code_Point}--[\u2800\u{1D159}\u{13441}\u{13442}]]\p{M}{0,2}/gv; // the last four are signs that are empty
const cutter = new Intl.Segmenter('it', { granularity: 'grapheme' });
export function cleanName(value) {
  if (typeof value !== 'string' || value.length > 500) throw new No(403, 'no name');
  const all = value.normalize('NFC').replace(/[\p{Cc}\p{Z}]+/gu, ' ').match(VISIBLE) ?? [], name = all.join('').replace(/ +/g, ' ').trim();
  if (!name || all.length > 2 * LIMITS.name || [...cutter.segment(name)].length > LIMITS.name) throw new No(403, 'no name, or too long'); // some writings make one letter of two, none of a hundred
  return name;
}
const whose = (name) => name.normalize('NFKC').toLowerCase(); // one name, for the best of it
// And however it is written, for those that are off: without signs and accents, and with our letters for those of others that look the same.
const OURS = Object.fromEntries('аaвbеeкkмmнhоoрpсcтtуyхxіiјjѕsԁdһhӏlαaβbεeιiκkμmνvοoρpτtυuχxζzγyıiłløođd'.match(/../gu).map(([his, our]) => [his, our])), LOOKS = new RegExp(`[${Object.keys(OURS).join('')}]`, 'gu');
const bare = (name) => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(LOOKS, (c) => OURS[c]) || whose(name);

const isWord = (v) => typeof v === 'string' && /^[a-z]{1,24}$/.test(v);
function parse(body) {
  let data; try { data = JSON.parse(body); } catch { throw new No(400, 'no JSON'); }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).every((k) => FIELDS.includes(k))) throw new No(400, 'nothing that was played');
  const { build, mode, saint, level, from, rival, matches } = data;
  if (typeof build !== 'string' || !/^[0-9a-f]{12}$/.test(build) || !isWord(saint) || !LEVELS.includes(level) || !(mode === 'ladder' ? rival === undefined && Number.isInteger(from) : mode === 'duel' && isWord(rival) && from === undefined)) throw new No(400, 'nothing that was played');
  if (!Array.isArray(matches) || !matches.length || matches.length > 100 || !matches.every((m) => Array.isArray(m) && m.length === 2 && Number.isInteger(m[0]) && typeof m[1] === 'string')) throw new No(400, 'no matches');
  return { name: cleanName(data.name), build, played: { mode, saint, level, ...(mode === 'ladder' ? { from } : { rival }), matches } };
}
// By what a match is known again: its seed; and what was pressed, if it was won, for against an easy computer the same may win with other seeds too. Two that have one of these in common are the same thing, or a piece of it.
// Of a climb the last match may be lost: who has touched nothing in it has pressed what others have.
const hash = (...what) => createHash('sha256').update(JSON.stringify(what)).digest('hex').slice(0, 16);
const keysOf = ({ mode, saint, level, matches }) => matches.flatMap(([seed, words], i) => [hash(saint, level, seed), ...(mode === 'duel' || i < matches.length - 1 ? [hash(saint, level, words)] : [])]);

const offOf = (file) => `${file}.off`;
// One that cannot be read stops the server when it begins: nothing is written over it.
function linesOf(file) {
  const lines = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).lines : []; if (!Array.isArray(lines)) throw new Error(`${file}: no lines in it`);
  return lines;
}
// The lines, in the file and here, the best first. Of a name there is one in each ranking, its best; the one that came first stands before those that are worth the same.
export class Board {
  constructor(file) {
    this.file = file; this.offFile = offOf(file); this.read = null;
    this.lines = linesOf(file); this.look();
  }
  // What is off, if that has changed, and those lines go.
  look() {
    let now = ''; try { const { mtimeMs, size, ino } = fs.statSync(this.offFile); now = `${mtimeMs} ${size} ${ino}`; } catch { /* nothing is off */ }
    if (now === this.read) return;
    this.off = readOff(this.offFile); this.read = now; const stay = this.lines.filter((l) => !this.isOff(l)); this.text = null;
    if (stay.length < this.lines.length) { this.lines = stay; this.save(); }
  }
  isOff({ name, keys }) { return this.off.names.has(bare(name)) || keys.some((k) => this.off.keys.has(k)); }
  save() {
    const next = `${this.file}.new`, fd = fs.openSync(next, 'w', 0o640);
    try { fs.writeFileSync(fd, `{"lines":[\n${this.lines.map((l) => JSON.stringify(l)).join(',\n')}\n]}\n`); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(next, this.file); this.text = null;
  }
  ranking({ mode, level, rival }) { return this.lines.filter((l) => l.mode === mode && l.level === level && l.rival === rival); }
  // The line that these matches have already, or some of them, and its place.
  has(line) { const all = this.ranking(line), at = all.findIndex((l) => l.keys.some((k) => line.keys.includes(k))); return at < 0 ? null : { ...all[at], place: at + 1 }; }
  // Puts a line there if it is worth it. The line that these matches, or this name, have now, and its place.
  put(line) {
    this.look(); if (this.isOff(line)) throw new No(403, 'off');
    const known = this.has(line); if (known) return known;
    const all = this.ranking(line), mine = all.find((l) => whose(l.name) === whose(line.name)); if (mine?.points >= line.points) return { ...mine, place: all.indexOf(mine) + 1 };
    const next = all.filter((l) => l !== mine), at = next.findIndex((l) => l.points < line.points), place = at < 0 ? next.length : at; if (place >= LIMITS.kept) return { ...line, place: null };
    next.splice(place, 0, { ...line, n: 1 + this.lines.reduce((n, l) => Math.max(n, l.n), 0) }); next.length = Math.min(next.length, LIMITS.kept);
    const before = this.lines; this.lines = [...before.filter((l) => !all.includes(l)), ...next];
    try { this.save(); } catch (e) { this.lines = before; throw e; }
    return { ...line, place: place + 1 };
  }
  // What everybody sees, as text.
  get json() {
    this.look(); if (this.text) return this.text;
    const seen = (of) => { const all = this.ranking(of); return { lines: all.slice(0, LIMITS.shown).map((l) => [l.name, l.saint, l.points]), from: all.length < LIMITS.kept ? 0 : all.at(-1).points }; }, each = (make) => Object.fromEntries(LEVELS.map((level) => [level, make(level)]));
    const rivals = [...new Set(this.lines.filter((l) => l.mode === 'duel').map((l) => l.rival))].sort();
    return (this.text = JSON.stringify({ ladder: each((level) => seen({ mode: 'ladder', level })), duel: each((level) => Object.fromEntries(rivals.map((rival) => [rival, seen({ mode: 'duel', level, rival })]).filter(([, { lines }]) => lines.length))) }));
  }
}
// What is off, a row each: `name <bare name>`, and `line <id> <keys>`.
function readOff(file) {
  const rows = (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').filter(Boolean), of = (what) => rows.filter((r) => r.startsWith(`${what} `)).map((r) => r.slice(what.length + 1));
  return { rows, names: new Set(of('name')), keys: new Set(of('line').flatMap((r) => r.split(' '))) };
}

// Plays it again: the points, or a No.
export function play(judge, played, { time = LIMITS.time, memory = LIMITS.memory } = {}) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { judge, played }, env: {}, resourceLimits: { maxOldGenerationSizeMb: memory } });
    const end = (what, value) => { clearTimeout(late); worker.terminate(); what(value); }, late = setTimeout(() => end(reject, new No(422, 'it took too long')), time); // nor does it go better the next time
    worker.once('message', ({ points, refused }) => end(...(Number.isSafeInteger(points) && points > 0 ? [resolve, points] : [reject, new No(422, refused ?? 'nothing was earned')])));
    worker.once('error', (e) => { console.error(`scores: ${judge}: ${e.message}`); end(reject, new No(422, 'it broke')); });
  });
}
// One at a time, and few of them wait.
function createLine(most) {
  let last = Promise.resolve(), waiting = 0;
  return (work) => { if (waiting >= most) throw new No(429, 'too many'); waiting += 1; const mine = last.then(work); last = mine.catch(() => {}).then(() => { waiting -= 1; }); return mine; };
}

function bodyOf(req) {
  const length = Number(req.headers['content-length'] ?? NaN);
  if (!/^application\/json *(;|$)/i.test(req.headers['content-type'] ?? '') || !Number.isInteger(length)) throw new No(400, 'no JSON'); // the page of another site cannot send this type without asking first, and nobody answers it
  if (length > LIMITS.body) throw new No(413, 'too long');
  return new Promise((resolve, reject) => { const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', () => resolve(Buffer.concat(parts).toString('utf8'))); req.on('error', () => {}); req.on('close', () => reject(new No(400, 'broken off'))); });
}
export function createServer({ file, builds, limits = {} }) {
  const board = new Board(file), line = createLine(limits.waiting ?? LIMITS.waiting), judgeOf = (build) => { const at = path.join(builds, build, 'src/sim/judge.js'); return fs.existsSync(at) ? at : null; };
  // What is known already, or was sent by somebody who has gone, is not played.
  async function take(req) {
    const { name, build, played } = parse(await bodyOf(req)), judge = judgeOf(build); if (!judge) throw new No(410, 'no such build');
    const { mode, saint, level, rival } = played, keys = keysOf(played), one = { id: keys[0], mode, level, ...(rival && { rival }), name, saint, keys }; board.look(); if (board.isOff(one)) throw new No(403, 'off');
    const { place, ...kept } = board.has(one) ?? board.put({ ...one, points: await line(() => { if (req.socket.destroyed) throw new No(503, 'he has gone'); return play(judge, played, limits); }) });
    return `{"name":${JSON.stringify(kept.name)},"place":${place},"points":${kept.points},"board":${board.json}}`;
  }
  const server = http.createServer(async (req, res) => {
    const answer = (status, text = '', head = {}) => { res.writeHead(status, { 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(text), ...(text && { 'Content-Type': 'application/json; charset=utf-8' }), ...head }); res.end(req.method === 'HEAD' ? '' : text); };
    try {
      const { pathname } = new URL(req.url, 'http://x'), reads = ['GET', 'HEAD'].includes(req.method), [, build] = /^\/scores\/([0-9a-f]{12})$/.exec(pathname) ?? [];
      if (reads && build) answer(judgeOf(build) ? 204 : 410);
      else if (pathname !== '/scores') answer(404);
      else if (reads) answer(200, board.json, { 'Cache-Control': 'public, max-age=5' });
      else if (req.method !== 'POST') answer(405, '', { Allow: 'GET, HEAD, POST' });
      else answer(200, await take(req));
    } catch (e) {
      if (!(e instanceof No)) console.error(`scores: ${e.stack}`); // without the address
      req.resume(); if (!res.headersSent) answer(e instanceof No ? e.status : 503); // what is still coming is read and thrown away, or he would not hear the answer
    }
  });
  server.headersTimeout = 10_000; server.requestTimeout = 20_000; return Object.assign(server, { board });
}

// The commands. What they change is the list of what is off, never the lines: those are the server's, which reads the list again and lets them go.
export function command([what, kind, ...rest], file) {
  const lines = linesOf(file), offFile = offOf(file), words = rest.join(' '), show = (l) => `${l.id}  ${l.mode === 'duel' ? `duel ${l.rival}` : 'ladder'}  ${l.level}  ${l.points}  ${l.saint}  ${l.name}`;
  if (what === 'list') { const look = [kind, ...rest].filter(Boolean).join(' ').toLowerCase(); return lines.sort((a, b) => a.n - b.n).map(show).filter((t) => t.toLowerCase().includes(look)).join('\n'); }
  if (!['off', 'on'].includes(what) || !['name', 'line'].includes(kind) || !words || (kind === 'line' && !rest.every((id) => /^[0-9a-f]{16}$/.test(id)))) throw new Error('list [words] | off name <name> | off line <id> [...] | on name <name> | on line <id> [...]');
  const those = kind === 'name' ? [bare(words)] : rest, had = lines.filter((l) => those.includes(kind === 'name' ? bare(l.name) : l.id)), next = `${offFile}.new`;
  const stay = readOff(offFile).rows.filter((r) => !those.some((one) => (kind === 'name' ? r === `name ${one}` : `${r} `.startsWith(`line ${one} `)))), more = what === 'on' ? [] : those.map((one) => [kind, one, ...(kind === 'line' ? had.find((l) => l.id === one)?.keys.slice(1) ?? [] : [])].join(' '));
  fs.writeFileSync(next, [...stay, ...more].map((r) => `${r}\n`).join('')); fs.chmodSync(next, 0o644); fs.renameSync(next, offFile); // the server reads it, whoever writes it
  return what === 'off' ? [...those.map((one) => `off: ${kind} ${one}`), ...had.map(show)].join('\n') : those.map((one) => `on again: ${kind} ${one}`).join('\n');
}

if (!isMainThread) {
  const { judge, Refused } = await import(pathToFileURL(workerData.judge));
  try { parentPort.postMessage({ points: judge(workerData.played) }); } catch (e) { if (!(e instanceof Refused)) throw e; parentPort.postMessage({ refused: e.message }); }
} else if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { SCORES_FILE: file, SCORES_BUILDS: builds, SCORES_BIND: bind = '127.0.0.1:8097' } = process.env, args = process.argv.slice(2), stop = (why) => { console.error(`scores: ${why}`); process.exit(2); };
  if (!file) stop('SCORES_FILE is not set');
  if (args.length) { try { console.log(command(args, file)); } catch (e) { stop(e.message); } } else {
    if (!builds || !fs.existsSync(builds)) stop('SCORES_BUILDS is not there');
    const at = bind.lastIndexOf(':'), server = createServer({ file, builds }); server.listen(Number(bind.slice(at + 1)), bind.slice(0, at)); process.on('SIGTERM', () => server.close(() => process.exit(0)));
  }
}
