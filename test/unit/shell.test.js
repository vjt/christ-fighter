import test from 'node:test';
import assert from 'node:assert/strict';
import { isPortraitPhone } from '../../src/app/shell.js';

test('isPortraitPhone', () => {
  assert.equal(isPortraitPhone(390, 844, true), true);
  assert.equal(isPortraitPhone(844, 390, true), false);
  assert.equal(isPortraitPhone(600, 900, false), false);
});
