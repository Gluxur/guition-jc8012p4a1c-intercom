import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS } from '../src/moods.js';

test('MOODS has 40 unique well-formed ids in order', () => {
  assert.equal(MOODS.length, 40);
  assert.equal(new Set(MOODS).size, 40);
  assert.equal(MOODS[0], 'shiver');
  assert.equal(MOODS[39], 'content');
  for (const m of MOODS) assert.match(m, /^[a-z_]+$/);
});
