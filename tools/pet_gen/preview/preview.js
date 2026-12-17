// Plays every (pet, mood) from the same modules build.js renders, at 15 fps.
// Served by `npx http-server tools/pet_gen`, opened at /preview/.
import { MOODS } from '../src/moods.js';

const FPS = 15;
// Known character ids; ids whose module does not exist yet are skipped.
const PET_IDS = ['bloup', 'toitou', 'piquou', 'bip', 'minou', 'glacon', 'flotti', 'picot', 'hulu', 'cumulo'];

const pets = [];
for (const id of PET_IDS) {
  try { pets.push((await import(`../src/pets/${id}.js`)).default); } catch { /* not written yet */ }
}

const $pet = document.getElementById('pet');
const $grid = document.getElementById('grid');
const $big = document.getElementById('big');
const $label = document.getElementById('label');
const $play = document.getElementById('play');

let pet = null;
let current = 'content';
let cells = [];
let playing = true;
let tick = 0;

for (const p of pets) $pet.add(new Option(`${p.name.en} (${p.id})`, p.id));
$pet.onchange = () => select(pets.find((p) => p.id === $pet.value));
$play.onclick = () => { playing = !playing; $play.textContent = playing ? 'Pause' : 'Play'; };

// Same timing as build.js: frame i of round(duration * 15) frames at t = i / 15.
function frameSvg(def, bg, i) {
  const n = Math.round(def.duration * FPS);
  return `<rect width="640" height="640" fill="${bg}"/>${def.frame((i % n) / FPS)}`;
}

function select(p) {
  pet = p;
  $grid.textContent = '';
  cells = MOODS.map((m) => {
    const div = document.createElement('div');
    div.className = 'cell' + (m === current ? ' sel' : '');
    div.innerHTML = `<svg viewBox="0 0 640 640"></svg><div>${MOODS.indexOf(m)} · ${m}</div>`;
    div.onclick = () => {
      current = m;
      for (const c of cells) c.div.classList.toggle('sel', c.mood === m);
    };
    $grid.append(div);
    return { mood: m, div, svg: div.querySelector('svg') };
  });
}

function draw() {
  if (!pet) return;
  const def = pet.moods[current];
  const n = Math.round(def.duration * FPS);
  $big.innerHTML = frameSvg(def, pet.bg, tick);
  $label.textContent = `${pet.id} / ${current} — ${def.duration} s, frame ${(tick % n) + 1}/${n}`;
  for (const c of cells) c.svg.innerHTML = frameSvg(pet.moods[c.mood], pet.bg, tick);
}

if (pets.length === 0) {
  $label.textContent = 'No pet module found in src/pets/.';
} else {
  select(pets[0]);
  draw();
  setInterval(() => { if (playing) { tick++; draw(); } }, 1000 / FPS);
}
