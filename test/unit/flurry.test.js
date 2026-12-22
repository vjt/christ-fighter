import test from 'node:test';
import assert from 'node:assert/strict';
import { cpuInput } from '../../src/ai/cpu.js';
import { rowsOf } from '../../src/app/card.js';
import { createHands } from '../../src/input/hands.js';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { T } from '../../src/data/strings.js';
import { IN } from '../../src/sim/constants.js';
import { step } from '../../src/sim/step.js';
import { newFight, place, run, HP } from '../helpers/sim.js';

// Le Raffiche: who goes on pressing the quick button goes on striking. They are links of a chain and nothing else.
const WHO = { gesu: { button: IN.LIGHT, first: 'L1', least: 7 }, asinello: { button: IN.LOW_LIGHT, first: 'K1', least: 8 } };
const linksOf = (id) => { const { moves } = getChar(id), all = []; for (let m = WHO[id].first; m; m = moves[m].chain) all.push(m); return all; };
const near = (a, b, more = 0) => run(place(newFight({ chars: [a, b] }), 400, 400 + Math.ceil((getChar(a).stats.w + getChar(b).stats.w) / 2) + more), 1);
// He presses every `every` ticks, `times` times, while the other one holds `held`; the hits, and what is left at the end of it all.
function mash(s, id, { every = 8, times = 12, held = 0, ticks = 220 } = {}) { const hits = []; for (let i = 0; i < ticks; i++) { step(s, [i % every === 0 && i < every * times ? WHO[id].button : 0, held]); for (const e of s.events) if (e.type === 'hit') hits.push(e); } return hits; }

for (const id of Object.keys(WHO)) {
  const links = linksOf(id), { moves } = getChar(id), last = moves[links.at(-1)];
  test(`${id}: whoever it is on, from near and from a step away, pressed quickly or slowly, all of it lands; the last one throws him`, () => {
    assert.ok(links.length >= WHO[id].least, links.join()); assert.equal(new Set(links).size, links.length);
    for (const other of ROSTER_ORDER) for (const more of [0, 50]) for (const every of [4, 8, 13]) {
      const s = near(id, other, more), hits = mash(s, id, { every, times: Math.ceil(100 / every) }), why = `${other} ${more} ${every}`; assert.deepEqual(hits.slice(0, links.length).map((e) => [e.move, e.combo]), links.map((m, i) => [m, i + 1]), why);
    }
  });
  test(`${id}: who stops pressing stops striking, and none of them but the last throws him`, () => {
    for (let times = 1; times < links.length; times++) { const s = near(id, 'babbo'), hits = mash(s, id, { times }); assert.equal(hits.length, times); assert.ok(!moves[hits.at(-1).move].knockdown); assert.equal(s.fighters[1].action, 'idle'); }
    assert.ok(last.knockdown);
  });
  test(`${id}: all of it costs less than a strong blow in the same string would, and every link after the first two less than those`, () => {
    const s = near(id, 'babbo'), cost = mash(s, id).reduce((sum, e) => sum + e.damage, 0); assert.ok(cost > 100 && cost < 150, String(cost)); for (const m of links.slice(2, -1)) assert.ok(moves[m].damage <= moves[links[0]].damage, m);
  });
  test(`${id}: a guard holds all of it, nothing is lost by it, and who guarded strikes first at the end`, () => {
    const s = near(id, 'babbo'), hits = mash(s, id, { held: IN.RIGHT, ticks: 60 + 20 * links.length }); assert.equal(hits.length, links.length); assert.ok(hits.every((e) => e.blocked)); assert.equal(s.fighters[1].hp, HP(s, 1));
    const t = near(id, 'babbo'), [f, o] = t.fighters; for (let i = 0; !(f.moveId === links.at(-1) && f.moveConnect); i++) step(t, [i % 8 === 0 ? WHO[id].button : 0, IN.RIGHT]);
    while (o.action === 'blockstun') run(t, 1); assert.equal(f.moveId, links.at(-1)); const left = last.startup + last.active + last.recovery - f.actionTick; assert.ok(left >= getChar('babbo').moves.L1.startup + 4, `${left} ticks`);
  });
}
test('nobody has a link that somebody else is thrown by twice: each has a name of its own, and is one limb\'s', () => {
  for (const id of ROSTER_ORDER) for (const [name, m] of Object.entries(getChar(id).moves)) if (m.chain) { assert.equal(getChar(id).moves[m.chain].height, m.height, name); assert.notEqual(m.chain, name); }
});
test('the card of who has one says how many times the button is pressed, and the others have no such row', () => {
  for (const id of ROSTER_ORDER) { const row = rowsOf(id, createHands('keys')).find(([name]) => name === T.flurry); if (WHO[id]) assert.deepEqual(row[1], [{ cap: id === 'gesu' ? 'J' : 'N' }, `×${linksOf(id).length}`]); else assert.equal(row, undefined, id); }
});
// In front of who does nothing, or guards: how often it goes to the end, and what the other one does when it has.
test('the computer does it, the better it plays the more often; and strikes who is at the end of his', () => {
  const ends = (id, level) => { let n = 0; for (let seed = 1; seed <= 12; seed++) { const s = place(newFight({ chars: [id, 'babbo'], cpu: [level, null], seed }), 400, 500), last = linksOf(id).at(-1); for (let i = 0; i < 1200 && s.phase === 'fight'; i++) { s.fighters[1].hp = HP(s, 1); step(s, [cpuInput(s, 0), 0]); n += s.events.some((e) => e.type === 'hit' && e.move === last); } } return n; };
  for (const id of Object.keys(WHO)) { const [a, b, c] = ['chierichetto', 'parroco', 'inquisitore'].map((level) => ends(id, level)); assert.ok(a < b && b <= c, `${id}: ${a} ${b} ${c}`); }
  const paid = (level) => { let n = 0; for (let seed = 1; seed <= 40; seed++) { const s = place(newFight({ chars: ['gesu', 'babbo'], cpu: [null, level], seed }), 400, 480), [f, o] = s.fighters; Object.assign(f, { action: 'attack', moveId: 'L7', actionTick: 11, moveConnect: 'block' }); Object.assign(o, { action: 'blockstun', stun: 8 }); for (let i = 0; i < 22; i++) step(s, [0, cpuInput(s, 1)]); n += f.hp < HP(s, 0); } return n; };
  const [a, b, c] = ['chierichetto', 'parroco', 'inquisitore'].map(paid); assert.ok(a < b && b <= c && c >= 12, `${a} ${b} ${c}`);
});
