import test from 'node:test';
import assert from 'node:assert/strict';
import { linesOf, periodOf, rowsOf, tally, textOf } from '../../trial/bench-read.js';

// Ten frames of a screen that shows sixty a second; one of them stayed for three periods.
const STAMPS = [0, 17, 33, 50, 100, 117, 133, 150, 167, 183, 200];

test('the period of a screen is the middle of the times between its frames: one that was late does not move it', () => {
  assert.equal(periodOf(STAMPS), 17); assert.equal(periodOf([0, 8, 17, 25, 33]), 8); assert.equal(periodOf([5]), null);
});

test('a fight as it ran: its frames, how many of 100 stayed for more than one period, the longest, and the work that the game says', () => {
  assert.deepEqual(tally(STAMPS, 16.7, [2, 3, 9, 4]), { frames: 10, seconds: 0.2, aSecond: 50, late: 10, longest: 50, middle: 4, worst: 9 });
  const at = (gap) => tally([0, gap], 16.7, []).late; // a period and a half is where one becomes two
  assert.equal(at(16), 0); assert.equal(at(24), 0); assert.equal(at(26), 100); assert.equal(at(33), 100);
  assert.deepEqual(tally([7], 16.7, []), { frames: 0, seconds: 0, aSecond: null, late: null, longest: null, middle: null, worst: null });
});

const OUT = {
  screen: { period: 16.7, size: [844, 390], dpr: 3 }, model: { read: 241.3, stand: 83, chip: 'Apple GPU' },
  painted: { first: 16.7, firstWork: 12, middle: 2.04, worst: 7.3, late: 0, longest: 17, aSecond: 59.96, canvas: [2532, 1170] },
  solid: { first: 420, firstWork: 395.2, middle: 6.3, worst: 14, late: 0.42, longest: 50, aSecond: 58.7, sheet: [1266, 585], cut: true, seconds: 3.2 },
};

test('the numbers as they are said: a comma, one place under ten ms, and nothing after the comma that is nought', () => {
  assert.deepEqual(rowsOf(OUT), [
    ['primo fotogramma', '17 ms', '420 ms'], ['lavoro, il primo', '12 ms', '395 ms'], ['lavoro, medio', '2 ms', '6,3 ms'], ['lavoro, peggiore', '7,3 ms', '14 ms'],
    ['in ritardo su 100', '0', '0,4'], ['il più lungo', '17 ms', '50 ms'], ['al secondo', '60', '59'],
  ]);
  assert.deepEqual(linesOf(OUT), ['leggere il modello: 241 ms', 'due in piedi: 83 ms', 'chip: Apple GPU', 'schermo: 844×390 ×3, 60 al secondo', 'immagine: 2532×1170, 3D 1266×585', 'il primo fotogramma si fa sotto la pagina che aspetta, non nel combattimento', '3D: misurati solo 3,2 s']);
});

test('what was not measured is a dash, and what went wrong is said by its step', () => {
  const out = { screen: { error: 'nothing came' }, painted: { ...OUT.painted }, solid: { error: 'il 3D non è partito' }, model: { read: 200, error: 'no WebGL' } };
  assert.ok(rowsOf(out).every(([, painted, solid]) => painted !== '—' && solid === '—'));
  assert.deepEqual(linesOf(out).slice(-3), ['gioco: nothing came', 'modello: no WebGL', '3D: il 3D non è partito']); assert.equal(linesOf(out)[1], 'due in piedi: —');
});

test('the text to send: the columns of the table stand under each other', () => {
  const lines = textOf(OUT, ['first line']).split('\n'), table = lines.slice(1, 9);
  assert.equal(lines[0], 'first line'); assert.equal(lines.length, 1 + 8 + 7); assert.ok(table.every((l) => l.length === table[1].length), table.join('\n'));
  assert.match(table[0], /^ +disegno +3D$/); assert.match(table[1], /^primo fotogramma +17 ms +420 ms$/);
});
