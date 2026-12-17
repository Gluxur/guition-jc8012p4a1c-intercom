import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { MOODS } from '../src/moods.js';
import { wrapSvg } from '../src/render.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'pets');
let files = [];
try { files = readdirSync(dir).filter((f) => f.endsWith('.js')).sort(); } catch { /* checked below */ }

test('at least one pet module exists', () => {
  assert.ok(files.length > 0, `no pet module in ${dir}`);
});

for (const f of files) {
  test(`pet ${f} follows the character contract`, async () => {
    const pet = (await import(pathToFileURL(join(dir, f)).href)).default;
    assert.equal(pet.id, basename(f, '.js'));
    assert.match(pet.bg, /^#[0-9a-f]{6}$/);
    assert.equal(typeof pet.name?.fr, 'string');
    assert.equal(typeof pet.name?.en, 'string');
    assert.deepEqual(Object.keys(pet.moods).sort(), [...MOODS].sort());
    for (const id of MOODS) {
      const m = pet.moods[id];
      assert.ok(m.duration >= 2 && m.duration <= 4, `${pet.id}/${id}: duration ${m.duration} not in [2, 4]`);
      for (const t of [0, m.duration / 2, m.duration - 1 / 15]) {
        const s = m.frame(t);
        assert.equal(typeof s, 'string', `${pet.id}/${id}: frame(${t}) is not a string`);
        assert.ok(s.length > 0, `${pet.id}/${id}: frame(${t}) is empty`);
        assert.doesNotThrow(() => new Resvg(wrapSvg(s, pet.bg)), `${pet.id}/${id}: frame(${t}) is not valid SVG`);
      }
      assert.equal(m.frame(0.5), m.frame(0.5), `${pet.id}/${id}: not deterministic`);
      assert.equal(m.frame(0), m.frame(m.duration), `${pet.id}/${id}: the loop does not close`);
    }
  });
}
