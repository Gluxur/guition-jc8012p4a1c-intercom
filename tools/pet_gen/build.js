// Usage: node build.js --out <dir> [--pet <id>] [--mood <id>] [--test-pack]
import { readdir, mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MOODS } from './src/moods.js';
import { writeAnim, ANIM_HEADER_SIZE } from './src/anim_format.js';
import { renderFrame, renderPng, encodeJpeg, wrapSvg, SIZE, QUALITY } from './src/render.js';
import { validatePet } from './src/validate.js';

const FPS = 15;
const MAX_ANIM_BYTES = 2 * 1024 * 1024; // one .anim is loaded whole into PSRAM on the tablet
// Busy moods (many shapes, gradients) go over the budget at QUALITY: they step
// down until they fit. Flat-colour art stays clean down to ~60.
const FALLBACK_QUALITIES = [78, 70, 62];
const sizes = [];
const here = dirname(fileURLToPath(import.meta.url));

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const a = { out: 'out', pet: null, mood: null, testPack: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') a.out = argv[++i];
    else if (argv[i] === '--pet') a.pet = argv[++i];
    else if (argv[i] === '--mood') a.mood = argv[++i];
    else if (argv[i] === '--test-pack') a.testPack = true;
    else fail(`unknown argument ${argv[i]}`);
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

async function writeMood(dir, pet, mood, frames, quality = QUALITY) {
  const buf = writeAnim(frames, { width: SIZE, height: SIZE, fps: FPS });
  const file = join(dir, `${mood}.anim`);
  await writeFile(file, buf);
  sizes.push({ file, bytes: buf.length });
  const q = quality === QUALITY ? '' : `  quality ${quality}`;
  console.log(`${file}  ${frames.length} frames  ${(buf.length / 1024).toFixed(1)} KiB${q}`);
}

function animBytes(frames) {
  return ANIM_HEADER_SIZE + frames.length * 8 + frames.reduce((a, f) => a + f.length, 0);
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
    const n = Math.round(def.duration * FPS);
    const pngs = [];
    for (let i = 0; i < n; i++) pngs.push(renderPng(wrapSvg(def.frame(i / FPS), pet.bg)));
    let quality = QUALITY;
    let frames = await Promise.all(pngs.map((p) => encodeJpeg(p, quality)));
    for (const q of FALLBACK_QUALITIES) {
      if (animBytes(frames) <= MAX_ANIM_BYTES) break;
      quality = q;
      frames = await Promise.all(pngs.map((p) => encodeJpeg(p, quality)));
    }
    await writeMood(dir, pet, mood, frames, quality);
  }
}

const args = parseArgs(process.argv.slice(2));
if (args.mood && !MOODS.includes(args.mood)) fail(`unknown mood "${args.mood}" (expected one of: ${MOODS.join(', ')})`);
if (args.testPack) {
  await buildTestPack(args.out);
} else {
  const all = await loadPets();
  if (all.length === 0) fail('no pets in src/pets/');
  const pets = all.filter((p) => !args.pet || p.id === args.pet);
  if (pets.length === 0) fail(`unknown pet "${args.pet}" (available: ${all.map((p) => p.id).join(', ')})`);
  // Validate every selected pet before writing anything.
  for (const pet of pets) {
    try { validatePet(pet); } catch (e) { fail(e.message); }
  }
  for (const pet of pets) await buildPet(args.out, pet, args.mood);
}

if (sizes.length) {
  const total = sizes.reduce((a, s) => a + s.bytes, 0);
  const kib = (b) => `${(b / 1024).toFixed(1)} KiB`;
  const min = Math.min(...sizes.map((s) => s.bytes));
  const max = Math.max(...sizes.map((s) => s.bytes));
  console.log(`${sizes.length} files  min ${kib(min)}  max ${kib(max)}  total ${(total / 1048576).toFixed(2)} MiB`);
  const big = sizes.filter((s) => s.bytes > MAX_ANIM_BYTES);
  if (big.length) fail(`over 2 MiB (lower the quality or the duration of these moods):\n  ${big.map((s) => s.file).join('\n  ')}`);
}
