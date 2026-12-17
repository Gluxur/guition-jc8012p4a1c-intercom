// Contact sheets for reviewing a pet without a browser: for each mood, 5 frames
// spread over the loop plus the last frame (it must flow back into the first).
// Usage: node sheet.js --pet <id> [--out out] [--per 4] [--mood <id>]
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { MOODS } from './src/moods.js';
import { wrapSvg } from './src/render.js';

const FPS = 15;
const CELL = 240;
const COLS = 6;
const here = dirname(fileURLToPath(import.meta.url));

const a = { out: 'out', pet: null, per: 4, mood: null };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--out') a.out = argv[++i];
  else if (argv[i] === '--pet') a.pet = argv[++i];
  else if (argv[i] === '--per') a.per = Number(argv[++i]);
  else if (argv[i] === '--mood') a.mood = argv[++i];
  else { console.error(`unknown argument ${argv[i]}`); process.exit(1); }
}
if (!a.pet) { console.error('--pet <id> is required'); process.exit(1); }

const pet = (await import(pathToFileURL(join(here, 'src', 'pets', `${a.pet}.js`)).href)).default;
const moods = a.mood ? [a.mood] : MOODS;
const dir = join(a.out, 'sheets', pet.id);
await mkdir(dir, { recursive: true });

async function cell(svg) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: CELL } }).render().asPng();
  return png;
}

for (let s = 0; s < moods.length; s += a.per) {
  const group = moods.slice(s, s + a.per);
  const comps = [];
  for (let r = 0; r < group.length; r++) {
    const def = pet.moods[group[r]];
    const n = Math.round(def.duration * FPS);
    const idx = [0, 1, 2, 3, 4].map((k) => Math.round((k * n) / 5)).concat([n - 1]);
    for (let c = 0; c < COLS; c++) {
      comps.push({ input: await cell(wrapSvg(def.frame(idx[c] / FPS), pet.bg, CELL)), left: c * CELL, top: r * CELL });
    }
  }
  const file = join(dir, `${String(s / a.per).padStart(2, '0')}_${group.join('-')}.png`);
  await sharp({ create: { width: COLS * CELL, height: group.length * CELL, channels: 3, background: '#000000' } })
    .composite(comps).png().toFile(file);
  console.log(file);
}
