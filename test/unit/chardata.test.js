import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER, ROSTER_ORDER } from '../../src/data/roster.js';
import { RIGS } from '../../src/data/rigs/index.js';
import { T } from '../../src/data/strings.js';
import { CPU_LEVELS } from '../../src/ai/levels.js';
import '../../src/render/own/index.js'; // the poses that are one fighter's own

// The contract of a character file. ROSTER holds every fighter, also the ones not released yet; what only a
// released one needs (poses, words) is asked of ROSTER_ORDER.
const KINDS = ['normal', 'special', 'super', 'throw', 'glory', 'helper'], GUARDS = ['mid', 'low', 'high'];
const TOKENS = ['L', 'H', 'K', 'KH', 'cU', 'n', 'f', 'u', 'b'];
const numbers = (o, at = '') => Object.entries(o).flatMap(([k, v]) => (
  typeof v === 'number' ? [[`${at}${k}`, v]] : v && typeof v === 'object' ? numbers(v, `${at}${k}.`) : []));

for (const [id, c] of Object.entries(ROSTER)) {
  const moves = Object.entries(c.moves);
  test(`${id}: stats and commands`, () => {
    assert.equal(c.id, id);
    assert.ok(RIGS[c.rig], c.rig);
    for (const [k, v] of Object.entries(c.stats)) assert.ok(Number.isInteger(v) && v > 0, `${k} ${v}`);
    const { special, super: sup, ...stances } = c.commands;
    for (const named of [...Object.values(stances).flatMap(Object.values), ...Object.values(special), sup]) assert.ok(c.moves[named], named);
    for (const dir of ['n', 'f', 'u', 'b']) assert.ok(special[dir], `special.${dir}`);
    assert.equal(c.moves[sup].kind, 'super');
    for (const k of ['color', 'accent', 'fx']) assert.match(c.skin[k], /^#[0-9a-f]{6}$/, k);
  });
  test(`${id}: moves`, () => {
    for (const [mid, m] of moves) {
      assert.ok(KINDS.includes(m.kind) && GUARDS.includes(m.guard), `${mid} ${m.kind} ${m.guard}`);
      for (const [k, v] of numbers(m)) assert.ok(Number.isInteger(v), `${mid}.${k} ${v}`);
      if (m.chain) assert.ok(c.moves[m.chain], `${mid} chains into ${m.chain}`);
      // everything that hits gives either a stun or a fall
      for (const hit of [m.hitbox && m, m.projectile, ...Object.values(m.projectile?.forms ?? {}).map((form) => ({ ...m.projectile, ...form })), m.hazard?.damage && m.hazard, m.helper].filter(Boolean)) {
        assert.ok((hit.hitstun !== undefined) !== (hit.knockdown === true), `${mid}: one of hitstun and knockdown`);
        if (hit.launch) assert.ok(hit.knockdown, `${mid}: launch without knockdown`);
        if (hit.status) assert.equal(hit.status.id, 'poison', mid);
      }
      if (m.grab) assert.ok(m.knockdown && m.chip === 0 && m.cancel.length === 0, `${mid}: a grab knocks down, has no chip and no cancel`);
      if (m.hazard) assert.ok(m.hazard.life > 0 && m.hazard.max >= 1, `${mid}: hazard`);
      if (m.projectile?.lands) assert.ok(m.hazard && m.only && m.projectile.g > 0, `${mid}: it comes down, leaves something there, and is one`);
      if (m.open) assert.ok(m.recovery >= 20 && !m.chain, `${mid}: open, and for long`);
      if (m.armor !== undefined) assert.equal(m.armor, 1, `${mid}: armor`);
      if (m.through) assert.ok(m.advance, `${mid}: through without advance`);
      if (m.lunge) assert.ok(!m.air && !m.rise && !m.grab, `${mid}: a stride is made on the ground`);
    }
  });
  if (c.ai) {
    test(`${id}: what the computer is told`, () => {
      const { antiAir, vsProjectile, route = [], far = [], near = [], close = null, nearSpecial = [] } = c.ai;
      for (const token of [antiAir, vsProjectile, ...route, ...far, ...near.map(([n]) => n), ...(close?.near ?? []).map(([n]) => n), ...nearSpecial]) {
        if (token !== undefined) assert.ok(TOKENS.includes(token) || (token === 'go' && token === vsProjectile), token);
      }
      if (near.length) assert.equal(near.reduce((sum, [, weight]) => sum + weight, 0), 100);
      for (const how of ['stays', 'throws']) if (Array.isArray(c.ai[how])) { assert.equal(c.ai[how].length, Object.keys(CPU_LEVELS).length, how); assert.ok(c.ai[how].every((x, i, all) => x >= (all[i - 1] ?? 0)), `${how}: ${c.ai[how]}`); }
    });
  }
}

test('released fighters have their poses and their words', () => {
  for (const id of ROSTER_ORDER) {
    const c = ROSTER[id];
    for (const [mid, m] of Object.entries(c.moves)) assert.ok(RIGS[c.rig].poses[m.pose], `${id}.${mid}: ${m.pose}`);
    assert.ok(T.chars[id], id);
    assert.ok(T.moves[c.commands.super], `${id}: ${c.commands.super}`);
  }
});

test('two who touch stand on whole numbers, and a crouched head is where the tallest COLPO still gets to it', () => {
  for (const [id, { stats: { w, h, crouchH } }] of Object.entries(ROSTER)) { assert.equal(w % 2, 0, `${id}: ${w}`); assert.ok(crouchH > 110 && crouchH < h, `${id}: ${crouchH}`); }
});
