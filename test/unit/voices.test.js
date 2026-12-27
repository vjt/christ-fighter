import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { linesOf } from '../../src/audio/shouts.js';
import { ROSTER } from '../../src/data/roster.js';
import { VOICES } from '../../src/data/voices.js';
import { lineOf } from '../../tools/files.mjs';
import { lay, MOST } from '../../tools/voices.mjs';

// The voices that only the site has, with files of the repository that have changed their names.
const other = (name) => fs.readFileSync(`assets/voices/babbo/babbo_${name}.m4a`);
function folder(files) { // { 'germano/germano_ko': what is in it }
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'voices-')), from = path.join(at, 'from'), into = path.join(at, 'm'); fs.mkdirSync(from);
  for (const [f, data] of Object.entries(files)) { fs.mkdirSync(path.join(from, path.dirname(f)), { recursive: true }); fs.writeFileSync(path.join(from, `${f}.m4a`), data); }
  const told = [], all = () => (fs.existsSync(into) ? fs.readdirSync(into, { recursive: true }).filter((f) => /\.\w+$/.test(f)).sort() : []);
  return { told, all, lay: () => lay(from, into, (what) => told.push(what)), read: (f) => fs.readFileSync(path.join(into, f)), end: () => fs.rmSync(at, { recursive: true }) };
}

test('the voices that only the site has: each is kept by what is in it, and their table says what each line has, and nothing of the lines that have none', () => {
  const box = folder({ 'germano/germano_ko': other('ko'), 'germano/germano_hurt_light_1': other('hurt_light_1'), 'germano/germano_hurt_light_2': other('hurt_light_2'), 'germano/germano_sbrocco': other('sp_up') });
  try {
    const out = box.lay(), table = JSON.parse(box.read(out[0])); assert.match(out[0], /^[0-9a-f]{16}\/voices\.json$/); assert.deepEqual([...out].sort(), box.all(), 'it says all that it has put there'); assert.equal(out.length, 6);
    const list = out.at(-1); assert.equal(list, out[0].replace('.json', '.txt'), 'beside the table'); assert.equal(box.read(list).toString(), out.slice(0, -1).map((f) => `${lineOf(`m/${f}`, box.read(f))}\n`).join(''), 'and the list of all of them, for who plays without a network');
    const named = Object.fromEntries(Object.entries(table.germano).map(([line, files]) => [line, Object.entries(files).map(([f, frames]) => [f.replace(/^[0-9a-f]{16}\//, ''), frames])]));
    assert.deepEqual(Object.keys(table), ['germano']); assert.deepEqual(named, { painLight: [['germano_hurt_light_1', 23], ['germano_hurt_light_2', 23]], ko: [['germano_ko', 68]], 'moves sbrocco': [['germano_sbrocco', 66]] });
    for (const line of Object.keys(named)) assert.ok(linesOf(VOICES.germano)[line], `${line}: speech.js has it by this name`);
    assert.deepEqual(box.read(`${Object.keys(table.germano.ko)[0]}.m4a`), other('ko')); assert.deepEqual(box.lay(), out, 'the same files have the same addresses'); assert.equal(box.told[0], 'germano: 4 files, for 3 lines of 14');
  } finally { box.end(); }
});

test('without a file there is nothing, not even a table; what no line asks for is left out and told; who is not in the game is left out, and not by name', () => {
  const none = folder({}), odd = folder({ 'germano/germano_ko': other('ko'), 'germano/germano_yawn': other('ko'), 'nobody_yet/nobody_yet_ko': other('win') });
  try {
    assert.deepEqual([none.lay(), none.all(), none.told], [[], [], []]);
    const out = odd.lay(); assert.equal(out.length, 3); assert.ok(!('nobody_yet' in ROSTER)); assert.deepEqual(odd.told, ['germano: 1 files, for 1 lines of 14', 'asked for by nobody, and left out: germano_yawn', 'left out: 1 who cannot be met in the game']);
    for (const f of odd.all()) assert.ok(!/nobody|yawn/.test(f + (/\.(json|txt)$/.test(f) ? odd.read(f) : '')), f);
  } finally { none.end(); odd.end(); }
});

test('one that is no file of ours, or more than two who fight may weigh: an error, and nothing is written', () => {
  const wrong = folder({ 'germano/germano_ko': other('ko'), 'germano/germano_win': Buffer.from('ID3 no such thing') }), heavy = folder({ 'germano/germano_ko': Buffer.concat([other('ko'), Buffer.alloc(MOST.real)]) }), whole = folder({ 'germano/germano_ko': Buffer.concat([other('ko'), Buffer.alloc(200e3)]) });
  try {
    assert.throws(wrong.lay, /germano_win: no mdhd/); assert.deepEqual(wrong.all(), []);
    assert.throws(heavy.lay, new RegExp(`bytes for the two with most to say, more than ${MOST.real}`)); assert.deepEqual(heavy.all(), []); assert.equal(whole.lay().length, 3, 'whole sentences have more room than what is in the repository');
  } finally { wrong.end(); heavy.end(); whole.end(); }
});
