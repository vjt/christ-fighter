import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { GRIP, HAZARDS, PROJECTILES, TOOLS } from '../../src/render/props.js';
import { HELD } from '../../src/render/tools.js';

test('every projectile of the roster has its own look', () => {
  const thrown = ROSTER_ORDER.flatMap((id) => Object.entries(getChar(id).moves).filter(([, m]) => m.projectile).map(([id]) => id));
  assert.ok(thrown.length >= 2);
  assert.deepEqual([...new Set(thrown)].sort(), [...PROJECTILES].sort());
});
test('every trap of the roster has its own look', () => {
  const laid = ROSTER_ORDER.flatMap((id) => Object.entries(getChar(id).moves).filter(([, m]) => m.hazard).map(([id]) => id));
  assert.ok(laid.length >= 1);
  assert.deepEqual([...new Set(laid)].sort(), [...HAZARDS].sort());
});
test('every tool of a move is drawn, and held somehow in the pose of the move', () => {
  for (const id of ROSTER_ORDER) {
    for (const [name, { prop, pose, snaps }] of Object.entries(getChar(id).moves)) {
      if (prop) assert.ok(HELD.includes(prop) && TOOLS[prop] && Number.isFinite(GRIP[pose]), `${id}.${name}: ${prop} in ${pose}`);
      if (snaps) assert.ok(HELD.includes(snaps) && TOOLS[snaps], `${id}.${name}: ${prop} breaks, and leaves ${snaps}`);
    }
  }
});
