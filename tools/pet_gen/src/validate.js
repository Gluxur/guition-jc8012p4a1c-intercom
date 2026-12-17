import { MOODS } from './moods.js';

export const MIN_DURATION = 2;
export const MAX_DURATION = 4;

// Checks a character module against the contract; throws an Error naming the
// pet and the offending mood. Called before anything is written to disk.
export function validatePet(pet) {
  const id = pet?.id ?? '(no id)';
  if (typeof pet?.id !== 'string' || !/^[a-z0-9_]+$/.test(pet.id)) throw new Error(`${id}: invalid pet id`);
  if (!/^#[0-9a-f]{6}$/.test(pet.bg ?? '')) throw new Error(`${id}: bg must be "#rrggbb" (lowercase), got ${pet.bg}`);
  if (typeof pet.name?.fr !== 'string' || typeof pet.name?.en !== 'string') throw new Error(`${id}: name needs fr and en`);
  const moods = pet.moods ?? {};
  for (const m of Object.keys(moods)) {
    if (!MOODS.includes(m)) throw new Error(`${id}: unknown mood "${m}"`);
  }
  for (const m of MOODS) {
    const def = moods[m];
    if (!def) throw new Error(`${id}: missing mood "${m}"`);
    if (typeof def.frame !== 'function') throw new Error(`${id}: mood "${m}" has no frame(t) function`);
    if (!(def.duration >= MIN_DURATION && def.duration <= MAX_DURATION)) {
      throw new Error(`${id}: mood "${m}" duration ${def.duration} s is outside [${MIN_DURATION}, ${MAX_DURATION}]`);
    }
  }
}
