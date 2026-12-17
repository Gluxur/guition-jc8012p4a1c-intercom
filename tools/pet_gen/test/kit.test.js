import test from 'node:test';
import assert from 'node:assert/strict';
import { tidy, loop, rnd } from '../src/kit.js';

test('tidy rounds every number to 2 places, keeps colours, removes -0', () => {
  assert.equal(
    tidy('<path d="M12.3456 -0.0001L1e-17 3" fill="#1b2130" transform="rotate(-25.556 7 8)"/>'),
    '<path d="M12.35 0L0 3" fill="#1b2130" transform="rotate(-25.56 7 8)"/>',
  );
});

test('loop gives a phase in [0, 1) that wraps at the period', () => {
  assert.equal(loop(0, 3), 0);
  assert.equal(loop(3, 3), 0);
  assert.equal(loop(1.5, 3), 0.5);
});

test('rnd is deterministic and in [0, 1)', () => {
  assert.equal(rnd(5, 2), rnd(5, 2));
  for (let i = 0; i < 100; i++) { const r = rnd(i, 7); assert.ok(r >= 0 && r < 1); }
});
