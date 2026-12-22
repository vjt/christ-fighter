// Makes test/browser/loop.m4a: a tune of our own that goes round and round, for the tests of the music. Run by hand, with ffmpeg: node test/browser/loop.mjs
// As the real pieces: 0.4 s of lead-in, which is the end of the loop, then the loop, a whole number of AAC frames, then 0.2 s of tail, which is its beginning.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RATE = 48000, LOOP = 225 * 1024, LEAD = 0.4 * RATE, TAIL = 0.2 * RATE, NOTE = LOOP / 20; // 4.8 s, twenty notes
const TUNE = [0, 7, 3, 10, 12, 5, 8, 3, 15, 2, 7, 11, 0, 14, 3, 9, 5, 12, 1, 8], hz = (n) => Math.round((220 * 2 ** (n / 12) * LOOP) / RATE) * (RATE / LOOP); // whole turns in a loop
const at = (i) => { // the loop, at any sample of it
  const s = ((i % LOOP) + LOOP) % LOOP; let x = 0.25 * Math.sin((2 * Math.PI * hz(-24) * s) / RATE);
  for (const back of [0, 1]) { const k = Math.floor(s / NOTE) - back, t = (s - k * NOTE) / RATE; x += 0.4 * Math.min(1, t / 0.004) * Math.exp(-t / 0.12) * Math.sin(2 * Math.PI * hz(TUNE[(k + 20) % 20]) * t); }
  return x;
};
const n = LEAD + LOOP + TAIL, data = Buffer.alloc(44 + n * 4);
data.write('RIFF', 0); data.writeUInt32LE(36 + n * 4, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) for (const c of [0, 1]) data.writeInt16LE(Math.round(32767 * 0.6 * at(i - LEAD)), 44 + i * 4 + c * 2);
const wav = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'loop-')), 'loop.wav'); fs.writeFileSync(wav, data);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '64k', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-map_metadata', '-1', new URL('./loop.m4a', import.meta.url).pathname]);
fs.rmSync(path.dirname(wav), { recursive: true });
