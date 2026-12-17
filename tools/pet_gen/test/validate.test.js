import test from 'node:test';
import assert from 'node:assert/strict';
import { MOODS } from '../src/moods.js';
import { validatePet } from '../src/validate.js';

const ok = () => ({ duration: 3, frame: () => '<g/>' });
const pet = (patch = {}) => {
  const moods = Object.fromEntries(MOODS.map((m) => [m, ok()]));
  return { id: 'demo', name: { fr: 'D', en: 'D' }, bg: '#102030', moods, ...patch };
};

test('validatePet accepts a complete pet', () => {
  assert.doesNotThrow(() => validatePet(pet()));
});

test('validatePet names the pet and the missing mood', () => {
  const p = pet();
  delete p.moods.sad;
  assert.throws(() => validatePet(p), /demo.*sad/);
});

test('validatePet rejects an unknown mood id', () => {
  const p = pet();
  p.moods.grumpy = ok();
  assert.throws(() => validatePet(p), /demo.*grumpy/);
});

test('validatePet rejects a duration outside [2, 4]', () => {
  const p = pet();
  p.moods.dance = { duration: 5, frame: () => '' };
  assert.throws(() => validatePet(p), /demo.*dance.*duration/);
  p.moods.dance = { duration: 1.5, frame: () => '' };
  assert.throws(() => validatePet(p), /demo.*dance.*duration/);
});

test('validatePet rejects a bad background colour', () => {
  assert.throws(() => validatePet(pet({ bg: 'red' })), /demo.*bg/);
});
