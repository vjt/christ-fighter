import test from 'node:test';
import assert from 'node:assert/strict';
import { getChar, ROSTER_ORDER } from '../../src/data/roster.js';
import { GRIP, LIES, LOOK, TOOLS } from '../../src/render/props.js';
import { OWN } from '../../src/render/own/index.js';
import { HELD } from '../../src/render/tools.js';

const DRAWN = [...new Set([...ROSTER_ORDER, ...Object.keys(OWN)])]; // who has his things drawn: whom one can meet, and whoever has a file of his own
test('every projectile of the roster has its own look', () => {
  const thrown = DRAWN.flatMap((id) => Object.entries(getChar(id).moves).filter(([, m]) => m.projectile).map(([id]) => id));
  assert.ok(thrown.length >= 2);
  assert.deepEqual([...new Set(thrown)].sort(), Object.keys(LOOK).sort());
});
test('every trap of the roster has its own look', () => {
  const laid = DRAWN.flatMap((id) => Object.entries(getChar(id).moves).filter(([, m]) => m.hazard).map(([id]) => id));
  assert.ok(laid.length >= 1);
  assert.deepEqual([...new Set(laid)].sort(), Object.keys(LIES).sort());
});
test('every tool of a move is drawn, and held somehow in the pose of the move', () => {
  for (const id of DRAWN) {
    for (const [name, { prop, pose, snaps }] of Object.entries(getChar(id).moves)) {
      if (prop) assert.ok(HELD.includes(prop) && TOOLS[prop] && Number.isFinite(GRIP[pose]), `${id}.${name}: ${prop} in ${pose}`);
      if (snaps) assert.ok(HELD.includes(snaps) && TOOLS[snaps], `${id}.${name}: ${prop} breaks, and leaves ${snaps}`);
    }
  }
});
