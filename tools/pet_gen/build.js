// Usage: node build.js --out <dir> [--pet <id>] [--mood <id>] [--test-pack]
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MOODS } from './src/moods.js';
import { writeAnim } from './src/anim_format.js';
import { renderFrame, wrapSvg, SIZE } from './src/render.js';

const FPS = 15;
const here = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const a = { out: 'out', pet: null, mood: null, testPack: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--pet') a.pet = argv[++i];
    else if (argv[i] === '--mood') a.mood = argv[++i];
    else if (argv[i] === '--test-pack') a.testPack = true;
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  return a;
}

async function loadPets() {
  const dir = join(here, 'src', 'pets');
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.js')).sort(); } catch { /* no pets yet */ }
  const pets = [];
  for (const f of files) pets.push((await import(pathToFileURL(join(dir, f)).href)).default);
  return pets;
}

async function writePetJson(dir, pet) {
  const meta = { id: pet.id, name: pet.name, version: 1, size: SIZE, fps: FPS, bg: pet.bg };
  await writeFile(join(dir, 'pet.json'), JSON.stringify(meta, null, 2) + '\n');
}

async function writeMood(dir, pet, mood, frames) {
  const buf = writeAnim(frames, { width: SIZE, height: SIZE, fps: FPS });
  const file = join(dir, `${mood}.anim`);
  await writeFile(file, buf);
  console.log(`${file}  ${frames.length} frames  ${(buf.length / 1024).toFixed(1)} KiB`);
}

async function buildTestPack(out) {
  const pet = { id: 'test', name: { fr: 'Test', en: 'Test' }, bg: '#ff0000' };
  const dir = join(out, 'pets', pet.id);
  await mkdir(dir, { recursive: true });
  await writePetJson(dir, pet);
  const jpeg = await renderFrame(wrapSvg('', pet.bg));
  for (const mood of MOODS) await writeMood(dir, pet, mood, Array(30).fill(jpeg));
}

async function buildPet(out, pet, only) {
  const dir = join(out, 'pets', pet.id);
  await mkdir(dir, { recursive: true });
  await writePetJson(dir, pet);
  for (const mood of MOODS) {
    if (only && mood !== only) continue;
    const def = pet.moods[mood];
    if (!def) throw new Error(`${pet.id}: missing mood ${mood}`);
    const n = Math.round(def.duration * FPS);
    const frames = [];
    for (let i = 0; i < n; i++) frames.push(await renderFrame(wrapSvg(def.frame(i / FPS), pet.bg)));
    await writeMood(dir, pet, mood, frames);
  }
}

const args = parseArgs(process.argv.slice(2));
if (args.testPack) {
  await buildTestPack(args.out);
} else {
  const pets = (await loadPets()).filter((p) => !args.pet || p.id === args.pet);
  if (pets.length === 0) console.log('nothing to build (no pets in src/pets/)');
  for (const pet of pets) await buildPet(args.out, pet, args.mood);
}
