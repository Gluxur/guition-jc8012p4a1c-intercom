// Bip: a small floating home robot with a screen face (2026-12-17 mock-up).
// Its eyes and mouth are pixels on the screen, the antenna LED blinks, the
// arms swing on their shoulder joints and a thruster keeps it hovering.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, lerp, ease, wave, cwave, seg, bump, fract, rnd, tri, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphQuestion, note, heart, sparkle, drop, bolt, puff, cloud,
  snow, rain, confetti, twinkles, burst,
  santaHat, scarf, partyHat, mug, steam, popcornBucket, kernel,
  pumpkin, bat, gift, swimRing, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#161b26';
const BODY = '#a0aec0';
const EDGE = '#718096';
const FACE = '#63f3ff';
const LED = '#48ff9a';

const rad = (d) => (d * Math.PI) / 180;
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));
// Discrete step of the loop (robotic, jerky moves): 0..n-1.
const step = (p, n) => Math.floor(p * n) % n;

function shadow(cx = 100, rx = 40, o = 0.4, y = 184) {
  return ellipse(cx, y, rx, 6, '#000000', `opacity="${o}"`);
}

// ---------- pixels ----------

// Draws a pixel pattern (rows of '#' and '.') centred on (x, y), pixel size s.
function px(rows, x, y, s, col, mirror = false) {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const q = s * 0.84;
  let d = '';
  rows.forEach((r, j) => {
    const rr = r.padEnd(w, '.');
    for (let i = 0; i < w; i++) {
      if ((mirror ? rr[w - 1 - i] : rr[i]) === '#') d += `M${x + (i - w / 2) * s} ${y + (j - h / 2) * s}h${q}v${q}h${-q}Z`;
    }
  });
  return d ? path(d, col) : '';
}

const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'], L: ['#..', '#..', '#..', '#..', '###'],
  O: ['###', '#.#', '#.#', '#.#', '###'], P: ['##.', '#.#', '##.', '#..', '#..'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'], ' ': ['...', '...', '...', '...', '...'],
};

function txt(str, x, y, s, col) {
  const rows = ['', '', '', '', ''];
  [...str].forEach((c, i) => {
    const f = FONT[c] ?? FONT[' '];
    for (let j = 0; j < 5; j++) rows[j] += (i ? '.' : '') + f[j];
  });
  return px(rows, x, y, s, col);
}

const EYE = {
  open: ['.###.', '#####', '#####', '#####', '.###.'],
  closed: ['.....', '.....', '#####', '.....', '.....'],
  happy: ['.....', '..#..', '.#.#.', '#...#', '.....'],
  sad: ['...##', '..###', '#####', '#####', '.###.'],
  angry: ['##...', '###..', '#####', '#####', '.###.'],
  half: ['.....', '.....', '#####', '#####', '.###.'],
  wide: ['#####', '#...#', '#.#.#', '#...#', '#####'],
  x: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
  star: ['..#..', '.###.', '#####', '.###.', '.#.#.'],
  squint: ['#....', '.##..', '...##', '.##..', '#....'],
  spiral: ['#####', '#...#', '#.#.#', '#.###', '#....'],
  dot: ['##', '##'],
  q: ['.###.', '#...#', '..##.', '.....', '..#..'],
  bang: ['..#..', '..#..', '..#..', '.....', '..#..'],
  tri: ['..#..', '.###.', '#####'],
  dollar: ['.###.', '#.#..', '.###.', '..#.#', '.###.'],
};

const MOUTH = {
  smile: ['#.......#', '.#.....#.', '..#####..'],
  grin: ['#########', '#########', '.#######.', '..#####..'],
  frown: ['..#####..', '.#.....#.', '#.......#'],
  flat: ['.#######.'],
  o: ['.###.', '#...#', '#...#', '.###.'],
  oo: ['.#.', '#.#', '.#.'],
  scream: ['.#####.', '#######', '#######', '#######', '.#####.'],
  smirk: ['.......#', '......#.', '######..'],
  cat: ['#...#...#', '.#.#.#.#.'],
  jack: ['#.......#', '##.#.#.##', '#########', '.#.#.#.#.'],
};

function eyePix(t, x, y, eo, col, mirror) {
  if (!t) return '';
  const tt = (eo.blink ?? 0) > 0.5 ? 'closed' : t;
  const s = eo.s ?? 3;
  const [lx, ly] = eo.look ?? [0, 0];
  return px(EYE[tt], x + lx * s, y + ly * s, s, eo.col ?? col, mirror);
}

function mouthPix(t, x, y, mo, col) {
  const s = mo.s ?? 3;
  const c = mo.col ?? col;
  let rows;
  switch (t) {
    case 'wavy': {
      rows = ['', '', ''];
      for (let i = 0; i < 9; i++) {
        const r = Math.round(1 + Math.sin(i * 0.9 + (mo.k ?? 0)));
        for (let j = 0; j < 3; j++) rows[j] += j === r ? '#' : '.';
      }
      break;
    }
    case 'zig': rows = (mo.ph ?? 0) ? ['.#.#.#.#.', '#.#.#.#.#'] : ['#.#.#.#.#', '.#.#.#.#.']; break;
    case 'open': {
      const h = Math.max(1, Math.round(mo.h ?? 2));
      rows = [];
      for (let j = 0; j < h; j++) rows.push(h > 2 && (j === 0 || j === h - 1) ? '.#####.' : '#######');
      break;
    }
    case 'bars': { // equalizer: mo.lv heights 0..4
      const lv = mo.lv ?? [1, 2, 3, 2, 1];
      rows = [];
      for (let j = 0; j < 4; j++) rows.push(lv.map((v) => (4 - j <= v ? '#' : '.')).join('.'));
      break;
    }
    case 'dots': {
      const n = mo.n ?? 3;
      rows = [['#', '.', '#', '.', '#'].map((ch, i) => (ch === '#' && i / 2 < n ? '#' : '.')).join('')];
      break;
    }
    case 'tongue': return px(MOUTH.smile, x, y, s, c) + px(['##'], x + s, y + s * 2, s, '#f687b3');
    default: rows = MOUTH[t];
  }
  return rows ? px(rows, x, y, s, c) : '';
}

// The screen face: o.eyes = [type, opts], o.eyeR overrides the right eye, o.mouth = [type, opts] (null: none).
function face(o) {
  const fc = o.faceCol ?? FACE;
  const [et, eo = {}] = o.eyes ?? ['open'];
  const [etR, eoR = eo] = o.eyeR ?? [et, eo];
  const [mt, mo = {}] = o.mouth === null ? [null] : (o.mouth ?? ['smile']);
  const fx = o.fx ?? 0;
  const fy = o.fy ?? 0;
  return eyePix(et, 84 + fx, 96 + fy, eo, fc, false) + eyePix(etR, 116 + fx, 96 + fy, eoR, fc, true) +
    (mt ? mouthPix(mt, 100 + fx, 116 + fy, mo, fc) : '');
}

// Antenna tip in body coordinates.
function antTip(o = {}) {
  const al = o.antLen ?? 24;
  const a = rad(o.ant ?? 0);
  return [100 + Math.sin(a) * al, 60 - Math.cos(a) * al];
}

// Arm on its shoulder joint. a: degrees raised outward (0 down, 90 sideways, 180 up,
// negative = across the body). hand: SVG in arm coordinates, the claw at (0, 30).
function arm(x, side, a, hand, col, edge) {
  return g(rect(-6, 0, 12, 27, edge, 6) + rect(-3, 3, 6, 19, col, 3, 'opacity="0.45"') +
    line('M-4 26 l-2.5 5 M4 26 l2.5 5', edge, 3) + circle(0, 0, 6, col, `stroke="${edge}" stroke-width="2"`) + (hand ?? ''),
  `translate(${x} 96) rotate(${side * a})`);
}

// Full Bip. o: x, y, rot, sq (squash), col, ant, antLen, antBend, led, ledOn, armL, armR, handL, handR,
// armsFront, eyes, eyeR, mouth, face (false: no face), faceCol, fx, fy, screen, scr (under the face),
// scrTop (over the face), chest, chestO, thrust, flame, hat, back, over, noAnt.
function bip(o = {}) {
  const col = o.col ?? BODY;
  const edge = o.edge ?? EDGE;
  const [tx, ty] = antTip(o);
  const lo = o.ledOn ?? 1;
  const led = o.led ?? LED;
  const ant = o.noAnt ? '' : line(`M100 60 Q${100 + (o.antBend ?? 0)} ${60 - (o.antLen ?? 24) * 0.55} ${tx} ${ty}`, edge, 4) +
    circle(tx, ty, 7, '#2d3748') + op(circle(tx, ty, 7, led), lo) + op(circle(tx, ty, 13, led, 'opacity="0.25"'), lo) +
    op(circle(tx - 2, ty - 2, 2, '#ffffff', 'opacity="0.7"'), lo);
  const th = o.thrust ?? 0.6;
  const fl = o.flame ?? 0;
  const thrust = op(ellipse(100, 176, 16 + 4 * th, 3 + 5 * th, FACE, 'opacity="0.35"') + ellipse(100, 174, 9, 2 + 3 * th, '#e6fffa', 'opacity="0.6"'), Math.min(1, th)) +
    (fl > 0.01 ? path(`M88 170 Q100 ${172 + 34 * fl} 112 170 Z`, '#f6ad55') + path(`M94 170 Q100 ${172 + 20 * fl} 106 170 Z`, '#fefcbf') : '');
  const arms = arm(44, 1, o.armL ?? 0, o.handL, col, edge) + arm(156, -1, o.armR ?? 0, o.handR, col, edge);
  const clip = '<clipPath id="bipscr"><rect x="60" y="70" width="80" height="60" rx="12"/></clipPath>';
  const screen = rect(60, 70, 80, 60, o.screen ?? DARK, 12) +
    g((o.scr ?? '') + (o.face === false ? '' : face(o)) + (o.scrTop ?? ''), '', 'clip-path="url(#bipscr)"') +
    path('M64 74 h26 l-9 9 h-17 Z', '#ffffff', 'opacity="0.07"');
  const bolts = circle(55, 65, 1.8, edge) + circle(145, 65, 1.8, edge) + circle(55, 135, 1.8, edge) + circle(145, 135, 1.8, edge);
  const body = rect(92, 140, 16, 8, edge, 2) + rect(74, 146, 52, 24, col, 8, `stroke="${edge}" stroke-width="3"`) +
    circle(100, 158, 5, o.chest ?? FACE, `opacity="${o.chestO ?? 0.7}"`) +
    rect(48, 58, 104, 84, col, 20, `stroke="${edge}" stroke-width="3"`) + clip + screen + bolts;
  const s = (o.back ?? '') + thrust + ant + (o.armsFront ? '' : arms) + body + (o.hat ?? '') + (o.armsFront ? arms : '') + (o.over ?? '');
  const sq = o.sq ?? 0;
  let tf = `translate(${o.x ?? 0} ${o.y ?? 0})`;
  if (o.rot) tf += ` rotate(${o.rot} 100 ${o.pivot ?? 150})`;
  if (sq) tf += ` translate(100 170) scale(${1 + sq} ${1 - sq}) translate(-100 -170)`;
  return g(s, tf);
}

// ---------- props only Bip uses ----------

function washer(x, y, on) { // bottom-left corner
  return rect(x, y - 56, 46, 56, '#e2e8f0', 4) + rect(x, y - 56, 46, 11, '#cbd5e0', 4) + circle(x + 37, y - 50, 2.5, on ? '#48bb78' : '#22543d') +
    circle(x + 23, y - 24, 16, '#a0aec0') + circle(x + 23, y - 24, 12.5, '#2c5282') + ellipse(x + 23, y - 18, 9, 4, '#90cdf4', 'opacity="0.5"');
}

function tvSet(x, y, p) { // bottom-left corner, screen flickering
  const sc = ['#63b3ed', '#9f7aea', '#f6ad55', '#4fd1c5'][step(p, 4)];
  return rect(x, y - 70, 58, 44, '#2d3748', 4) + rect(x + 4, y - 66, 50, 36, sc, 2) + rect(x + 25, y - 26, 8, 14, '#2d3748') + rect(x + 12, y - 13, 34, 4, '#2d3748', 2) +
    op(rect(x + 4, y - 66 + fract(p * 3) * 32, 50, 4, '#ffffff'), 0.15);
}

function suitcase(x, y) { // bottom centre, stickers
  return rect(x - 26, y - 44, 52, 44, '#2b6cb0', 6) + rect(x - 9, y - 53, 18, 10, 'none', 3, 'stroke="#1a365d" stroke-width="3"') +
    line(`M${x - 14} ${y - 44} V${y} M${x + 14} ${y - 44} V${y}`, '#1a365d', 3) + circle(x - 6, y - 30, 6, '#f6e05e') + rect(x + 2, y - 20, 14, 9, '#fc8181', 2) +
    star(x - 16, y - 12, 5, '#f7fafc');
}

function star(x, y, r, col) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr} `;
  }
  return path(d + 'Z', col);
}

function phoneBadge(x, y, p) { // smartphone lying on its side, bottom centre, red badge pulsing
  return rect(x - 16, y - 52, 32, 52, '#2d3748', 5) + rect(x - 13, y - 47, 26, 40, '#1a202c', 2) +
    txt('1', x, y - 27, 3, '#fc8181') + op(circle(x + 15, y - 51, 7, '#e53e3e'), 0.6 + 0.4 * wave(p, 2)) + circle(x, y - 4, 1.8, '#4a5568');
}

function wrench(rot) { // in arm coordinates, held at (0, 30)
  return g(rect(-2.5, -18, 5, 26, '#cbd5e0', 2) + path('M-7 -26 a7 7 0 1 0 14 0 l-3 0 l0 5 l-8 0 l0 -5 Z', '#cbd5e0'), `translate(0 30) rotate(${rot})`);
}

function jar(x, y) { // bottom centre: jar of nuts and bolts
  let nuts = '';
  for (let i = 0; i < 6; i++) nuts += circle(x - 10 + (i % 3) * 10, y - 8 - Math.floor(i / 3) * 8, 3.5, i % 2 ? '#a0aec0' : '#cbd5e0');
  return rect(x - 16, y - 28, 32, 28, '#bee3f8', 6, 'opacity="0.5"') + nuts + rect(x - 17, y - 33, 34, 7, '#e53e3e', 2);
}

function nut(x, y, s, rot = 0) {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = rad(rot) + (i * TAU) / 6;
    d += `${i ? 'L' : 'M'}${x + Math.cos(a) * s} ${y + Math.sin(a) * s} `;
  }
  return path(d + 'Z', '#cbd5e0') + circle(x, y, s * 0.4, '#4a5568');
}

function leaf(x, y, s, rot, col) {
  return g(path('M0 -6 Q6 0 0 6 Q-6 0 0 -6 Z', col) + line('M0 -6 V6', '#2f855a', 0.8), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}

function box(x, y) { // cardboard box, bottom centre
  return rect(x - 52, y - 58, 104, 58, '#c48a4b', 3) + rect(x - 52, y - 58, 104, 10, '#a86f35', 3) + rect(x - 6, y - 58, 12, 26, '#e2c290', 1) +
    line(`M${x + 26} ${y - 30} v-14 m-5 5 l5 -5 l5 5 M${x + 36} ${y - 30} v-14 m-5 5 l5 -5 l5 5`, '#5c3a17', 2);
}

function bird(x, y, s, f) {
  return line(`M${x - 7 * s} ${y - 2 * s * f} Q${x - 3 * s} ${y - 3 * s * f} ${x} ${y} Q${x + 3 * s} ${y - 3 * s * f} ${x + 7 * s} ${y - 2 * s * f}`, '#2d3748', 1.6);
}

function deckChair(sw) {
  let st = '';
  for (let i = 0; i < 4; i++) st += path(`M${44 + i * 8} ${104 + i * 14} l${8} ${14} l${60} -8 l${-8} -14 Z`, i % 2 ? '#f6e05e' : '#f56565');
  return line('M40 186 L96 104 M150 186 L120 132 M60 160 H150', '#975a16', 5) + g(st, `rotate(${sw} 100 140)`);
}

function socket(x, y) {
  return rect(x - 10, y - 12, 20, 24, '#e2e8f0', 4) + circle(x - 3.5, y, 1.8, '#4a5568') + circle(x + 3.5, y, 1.8, '#4a5568');
}

function rocket(x, y, rot) {
  return g(path('M0 -9 L3 -3 V5 H-3 V-3 Z', '#e2e8f0') + path('M-3 5 l-2 3 h10 l-2 -3 Z', '#f56565') + circle(0, -2, 1.2, '#63b3ed'), `translate(${x} ${y}) rotate(${rot})`);
}

function boxingGlove(x, y, s) {
  return g(ellipse(0, 0, 11, 9, '#e53e3e') + ellipse(-7, 3, 5, 4, '#c53030') + rect(-8, 7, 16, 5, '#f7fafc', 2), `translate(${x} ${y}) scale(${s})`);
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open. Bip rattles like a loose machine, frost on its head, icicles on its claws,
  // arms hugging itself, a snowflake blinking on its screen, teeth-pixels chattering.
  shiver: mood(3, (p) => {
    const jx = 2.2 * wave(p, 30);
    const jy = 1.2 * wave(p, 22, 0.25);
    const frost = path('M54 64 Q70 54 100 55 Q130 54 146 64 l-4 6 l-4 -4 l-5 7 l-4 -6 l-5 8 l-4 -7 l-5 6 l-4 -6 l-4 7 l-4 -6 l-5 8 l-4 -7 l-5 6 l-4 -5 l-4 6 l-4 -5 Z', '#ebf8ff');
    const ice = path('M-4 31 l2 7 l2 -7 Z M2 31 l1.5 5 l1.5 -5 Z', '#ebf8ff');
    let wind = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      wind += op(line(`M${4 + u * 30} ${60 + i * 28} q8 -4 16 0 t16 0`, '#bee3f8', 2), Math.sin(Math.PI * u) * 0.7);
    }
    return wind + shadow(100, 38) + bip({ x: jx, y: jy, col: '#b4c6d8', led: '#90cdf4', ledOn: wave(p, 6) > 0 ? 1 : 0.3, ant: 6 * wave(p, 15), armL: -28, armR: -28, armsFront: true,
      handL: ice, handR: ice, thrust: 0.3 + 0.15 * wave(p, 10), eyes: ['open', { s: 2.6 }], mouth: ['zig', { ph: step(p, 30) % 2 }], faceCol: '#bee3f8',
      scrTop: op(g(px(['..#..', '#.#.#', '.###.', '#.#.#', '..#..'], 0, 0, 2, '#90cdf4'), 'translate(129 80)'), wave(p, 3) > 0 ? 1 : 0.3),
      hat: frost }) + snow(p, { n: 14, seed: 21, area: { x0: 20, x1: 195 } });
  }),

  // Sick: a bug in the system. Green screen with scrolling glitch bars, sagging low, a tiny bug crawls
  // on its base, then a "sneeze": the screen bursts into static, the body jolts and sparks fly.
  sick: mood(3, (p) => {
    const sn = bump(p, 0.6, 0.74);
    const pre = bump(p, 0.45, 0.6);
    let bars = '';
    for (let i = 0; i < 3; i++) bars += rect(60, 70 + fract(p * 2 + i / 3) * 60, 80, 3, '#9ae6b4', 0, 'opacity="0.3"');
    let noise = '';
    const sd = step(p, 45);
    for (let i = 0; i < 40; i++) noise += rect(60 + rnd(i, sd) * 78, 70 + rnd(i + 50, sd) * 58, 3, 3, rnd(i + 99, sd) > 0.5 ? '#9ae6b4' : '#f7fafc');
    const bx = 82 + 36 * tri(p);
    const leg = wave(p, 20) * 1.2;
    const bug = g(ellipse(0, 0, 4, 3, '#2f855a') + line(`M-2 -2 l-2 ${-2 + leg} M2 -2 l2 ${-2 - leg} M-2 2 l-2 ${2 - leg} M2 2 l2 ${2 + leg}`, '#22543d', 1) + circle(4, 0, 1.6, '#22543d'), `translate(${bx} 152)`);
    const [ax, ay] = antTip({ ant: 28 + 6 * wave(p, 1) });
    return shadow(100, 42, 0.45) + bip({ y: 10 + 2 * wave(p, 1), rot: 5 * pre - 12 * sn, col: '#a9b8a9', led: '#f6ad55', ledOn: wave(p, 3) > 0 ? 1 : 0.2, ant: 28 + 6 * wave(p, 1), antBend: 8,
      thrust: 0.2 + 0.15 * wave(p, 10), armL: 8, armR: 8 + 20 * sn, screen: '#13221a', faceCol: '#9ae6b4', scr: bars, face: sn < 0.5,
      eyes: pre > 0.3 ? ['squint'] : ['half'], mouth: pre > 0.3 ? ['oo'] : ['wavy', { k: p * TAU }], scrTop: op(noise, sn > 0.15 ? 1 : 0),
      over: bug + op(burst(ax, ay, 9, 18, 8, '#f6e05e', 2) + burst(100, 100, 56, 64, 12, '#f6e05e', 2), sn) });
  }),

  // Panic: smoke! A siren on its antenna sweeps red beams, Bip zigzags left and right, arms flailing,
  // "!" eyes alternating with wide eyes, red alarm flashes.
  panic: mood(2, (p) => {
    const x = 26 * wave(p, 1);
    const y = -8 * hop(p, 4);
    const a = p * TAU * 2;
    const [tx, ty] = antTip();
    let beams = '';
    for (let i = 0; i < 2; i++) {
      const b = a + i * Math.PI;
      beams += path(`M${tx} ${ty} L${tx + Math.cos(b - 0.25) * 140} ${ty + Math.sin(b - 0.25) * 60} L${tx + Math.cos(b + 0.25) * 140} ${ty + Math.sin(b + 0.25) * 60} Z`, '#f56565', 'opacity="0.22"');
    }
    let smoke = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p + i / 6);
      smoke += op(puff(10 + i * 36 + u * 14, 12 + 6 * Math.sin(TAU * u), 12, '#718096'), 0.5);
    }
    const flash = wave(p, 4) > 0;
    return veil('#e53e3e', flash ? 0.12 : 0) + smoke + shadow(100 + x, 40 + y * 0.6) +
      bip({ x, y, rot: 10 * wave(p, 2), led: '#f56565', ledOn: flash ? 1 : 0.4, armL: 140 + 35 * wave(p, 8), armR: 140 + 35 * wave(p, 8, 0.5), thrust: 1,
        eyes: step(p, 4) % 2 ? ['bang'] : ['wide', { look: [wave(p, 8) > 0 ? 1 : -1, 0] }], mouth: ['scream'], faceCol: flash ? '#fc8181' : FACE,
        over: g(beams, '') });
  }),

  // Tired: battery running out. The battery icon drains on the screen, the face dims, the thruster
  // sputters and Bip sinks to the floor, antenna drooping; then a reboot flash lifts it back up.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0.05, 0.6)) - ease(seg(p, 0.68, 0.85));
    const level = 1 - seg(p, 0, 0.62) + seg(p, 0.68, 0.98);
    const lc = level > 0.35 ? '#68d391' : wave(p, 8) > 0 ? '#f56565' : '#742a2a';
    const batt = rect(118, 74, 16, 8, 'none', 1.5, 'stroke="#cbd5e0" stroke-width="1.4"') + rect(134, 76.5, 2, 3, '#cbd5e0') + rect(119.5, 75.5, Math.max(0.5, 13 * Math.min(1, level)), 5, lc);
    const reboot = bump(p, 0.62, 0.7);
    return shadow(100, 40 + 6 * d, 0.4 + 0.2 * d) + bip({ y: 22 * d, rot: 5 * d, ant: 55 * d, antBend: 12 * d, ledOn: 1 - 0.8 * d, led: d > 0.5 ? '#f56565' : LED,
      thrust: (1 - d) * (0.5 + 0.2 * wave(p, 12)), armL: -6 * d, armR: -6 * d, eyes: d > 0.8 ? ['closed'] : ['half'], mouth: ['flat'],
      scrTop: batt + op(rect(60, 70, 80, 60, DARK), 0.6 * d) + op(rect(60, 70, 80, 60, '#ffffff'), reboot) });
  }),

  // Impatient: the washing machine is done and nobody empties it. Arms crossed, one claw drumming,
  // "..." typing dots, eyes glaring at the washer, orange LED blinking fast, a huff of steam.
  impatient: mood(3, (p) => {
    const tap = hop(p, 6);
    const huff = seg(p, 0.45, 0.85);
    return washer(6, 182, wave(p, 3) > 0) + shadow(124, 38) + bip({ x: 24, y: 2 * wave(p, 1), led: '#f6ad55', ledOn: wave(p, 6) > 0 ? 1 : 0.2,
      armL: -38, armR: -22 - 18 * tap, armsFront: true, eyes: ['half', { look: [-2, 0] }], eyeR: ['angry', { look: [-2, 0] }],
      mouth: ['dots', { n: step(p, 6) % 4 }] }) + hourglassClock(170, 30, 13, fract(p * 2)) +
      op(puff(178 + huff * 8, 74 - huff * 18, 5 + huff * 4, '#e2e8f0'), Math.sin(Math.PI * huff) * 0.8);
  }),

  // Dance: the robot dance. Jerky poses snapping every beat, arms at right angles, disco LED,
  // the mouth turned into an equalizer, a flashing dance floor and notes.
  dance: mood(2, (p) => {
    const k = step(p, 8);
    const poses = [[90, -10], [-10, 90], [180, 0], [0, 180], [90, 90], [180, 180], [45, 135], [135, 45]];
    const snap = ease(seg(fract(p * 8), 0, 0.3));
    const prev = poses[(k + 7) % 8];
    const cur = poses[k];
    const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#ed64a6', '#9f7aea', '#4fd1c5', '#f6ad55'];
    let floor = '';
    for (let i = 0; i < 5; i++) floor += rect(10 + i * 36, 182, 34, 14, cols[(i + k) % 8], 2, 'opacity="0.5"');
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(30 + i * 60 + Math.sin(TAU * u) * 6, 80 - u * 60, 11, cols[i * 2]), Math.sin(Math.PI * u));
    }
    const lv = [0, 1, 2, 3, 4].map((i) => 1 + Math.floor(rnd(i, k) * 4));
    return floor + notes + shadow(100 + [-10, 10][k % 2], 40) + bip({ x: lerp([-10, 10][(k + 1) % 2], [-10, 10][k % 2], snap), y: -6 * (k % 2), rot: lerp(k % 2 ? -6 : 6, k % 2 ? 6 : -6, snap),
      armL: lerp(prev[0], cur[0], snap), armR: lerp(prev[1], cur[1], snap), led: cols[k], ant: k % 2 ? 15 : -15,
      eyes: k % 4 < 2 ? ['happy'] : ['open', { look: [k % 2 ? 1 : -1, 0] }], mouth: ['bars', { lv }] });
  }),

  // Soaked: hot-water anomaly, a shower pours over Bip. A wiper sweeps its screen, drops run down the
  // glass, steam rises, its joints short-circuit with little sparks, a puddle grows below.
  soaked: mood(3, (p) => {
    let water = '';
    for (let i = 0; i < 20; i++) {
      const u = fract(p * 4 + rnd(i, 31));
      water += line(`M${62 + rnd(i, 32) * 76} ${22 + u * 150} v7`, '#90cdf4', 1.8);
    }
    let runs = '';
    for (let i = 0; i < 4; i++) runs += drop(68 + i * 20, 70 + fract(p * 2 + i / 4) * 64, 5, '#90cdf4');
    const wa = 70 * wave(p, 2);
    const wiper = g(line('M0 0 V-52', '#cbd5e0', 2.5) + line('M0 -14 V-52', '#2d3748', 4), `translate(100 130) rotate(${wa})`);
    const spark = (a, b, x, y) => op(burst(x, y, 4, 10, 6, '#f6e05e', 1.8), bump(p, a, b));
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      rings += op(ellipse(100, 186, 20 + 30 * u, 3 + 4 * u, 'none', 'stroke="#90cdf4" stroke-width="1.5"'), 1 - u);
    }
    return rect(70, 6, 60, 8, '#a0aec0', 4) + rect(96, 0, 8, 8, '#a0aec0') + water + ellipse(100, 186, 52, 7, '#4299e1', 'opacity="0.4"') + rings +
      bip({ y: 2 * wave(p, 2), col: '#93a7bd', led: LED, ledOn: wave(p, 9) > 0.2 ? 1 : 0.3, armL: 25, armR: 25, thrust: 0.4,
        eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 3 }], scr: runs, scrTop: wiper,
        over: spark(0.3, 0.38, 44, 96) + spark(0.78, 0.86, 156, 96) }) +
      steam(p, 40, 140, { n: 2, k: 1 }) + steam(p, 165, 130, { n: 2, k: 1 });
  }),

  // Sweaty: upstairs is too hot. Bip overheats: body tinted red, a thermometer bar climbs on the screen,
  // it fans its face with a little propeller fan in its claw, panting, steam escaping from its head.
  sweaty: mood(3, (p) => {
    const heat = 0.5 + 0.5 * wave(p, 2);
    const blades = g(ellipse(0, -9, 4, 9, '#e2e8f0') + ellipse(0, 9, 4, 9, '#e2e8f0') + circle(0, 0, 3, '#4a5568'), `rotate(${p * 360 * 6})`);
    const fan = g(rect(-2, -4, 4, 18, '#4a5568', 2) + g(blades, 'translate(0 -10)'), 'translate(0 30) rotate(180)');
    let waves = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      waves += op(line(`M${70 + i * 30} ${50 - u * 40} q4 -5 0 -10 q-4 -5 0 -10`, '#fc8181', 2), Math.sin(Math.PI * u) * 0.7);
    }
    const gauge = rect(64, 124 - 50 * (0.6 + 0.3 * heat), 4, 50 * (0.6 + 0.3 * heat), '#f56565');
    return waves + shadow(100, 40) + bip({ y: 2 * wave(p, 2), col: '#c3a6a6', led: '#f56565', ledOn: 0.5 + 0.5 * heat, armR: -60 + 10 * wave(p, 6), handR: fan, armsFront: true, armL: 15,
      eyes: ['half'], mouth: ['open', { h: 1 + 2 * hop(p, 4) }], scr: gauge, chest: '#f56565', chestO: 0.5 + 0.4 * heat,
      over: op(rect(48, 58, 104, 84, '#f56565', 20), 0.12 * heat) }) +
      steam(p, 60, 56, { n: 2, k: 2, col: '#fed7d7' }) + steam(p, 140, 56, { n: 2, k: 2, col: '#fed7d7' }) +
      drop(152, 70 + fract(p * 2) * 30, 6, '#90cdf4');
  }),

  // Snack: the kitchen light at night. Bip munches nuts and bolts from a jar, one claw feeding the
  // screen mouth, glancing left and right guiltily, crumbs of metal falling.
  snack: mood(3, (p) => {
    const reach = ease(seg(p, 0.05, 0.3)) - ease(seg(p, 0.55, 0.8));
    const hasNut = p < 0.3 || p > 0.8;
    const chew = p > 0.3 && p < 0.65;
    const look = p > 0.62 && p < 0.9 ? [step(p, 12) % 2 ? 2 : -2, 0] : [0, 0];
    let crumbs = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      crumbs += op(nut(96 + i * 6, 132 + u * 50, 1.6, u * 400), 1 - u);
    }
    const light = path('M70 0 H130 L190 190 H10 Z', '#fefcbf', 'opacity="0.1"');
    return veil('#000000', 0.35) + light + circle(100, 4, 8, '#fefcbf') + shadow(100, 40) +
      bip({ y: 2 * wave(p, 1), armL: -40, handL: g(jar(0, 44), ''), armR: -10 - 60 * reach, handR: hasNut ? nut(0, 32, 4, p * 200) : '', armsFront: true,
        eyes: ['open', { look }], mouth: chew ? (step(p, 16) % 2 ? ['o'] : ['flat']) : (reach > 0.8 ? ['o'] : ['smile']) }) + crumbs;
  }),

  // Out of breath: one stair climb too many. Hunched forward, vents puffing in rhythm, the thruster
  // sputtering, ">  <" eyes and a panting mouth, LED flashing red.
  out_of_breath: mood(3, (p) => {
    const heave = 0.5 + 0.5 * wave(p, 3);
    let stairs = '';
    for (let i = 0; i < 5; i++) stairs += rect(0, 186 - (i + 1) * 18, (5 - i) * 14, 18, i % 2 ? '#4a5568' : '#55606f');
    const pf = (x, dir) => {
      const u = fract(p * 3);
      return op(puff(x + dir * u * 14, 100 - u * 10, 4 + u * 5, '#e2e8f0'), (1 - u) * 0.8);
    };
    return stairs + shadow(110, 40) + bip({ x: 10, y: 8 + 3 * heave, rot: 14 + 3 * heave, ant: 30 + 8 * heave, antBend: 6, led: '#f56565', ledOn: wave(p, 6) > 0 ? 1 : 0.3,
      thrust: 0.2 + 0.4 * hop(p, 6), armL: 12, armR: -30, sq: 0.03 * heave, eyes: ['squint'], mouth: ['open', { h: 2 + 2 * heave }],
      over: pf(46, -1) + pf(154, 1) }) + op(drop(160, 66 + 16 * fract(p * 3), 6, '#90cdf4'), 1 - fract(p * 3));
  }),

  // Popcorn: TV scene. Eyes glued to the TV and tinted by its light, one claw holding the bucket,
  // the other flicking kernels up into the screen mouth.
  popcorn: mood(3, (p) => {
    const tvc = ['#63b3ed', '#9f7aea', '#f6ad55', '#4fd1c5'][step(p, 4)];
    const flick = bump(p, 0.1, 0.25) + bump(p, 0.6, 0.75);
    let kern = '';
    for (let i = 0; i < 2; i++) {
      const u = seg(fract(p + i / 2), 0.2, 0.5);
      if (u > 0 && u < 1) kern += kernel(lerp(160, 124, u), lerp(120, 114, u) - 46 * Math.sin(Math.PI * u), 1.1);
    }
    const munch = fract(p * 2) > 0.5 && fract(p * 2) < 0.8;
    return tvSet(2, 168, p) + shadow(124, 38) + bip({ x: 24, y: 2 * wave(p, 1), armL: -42, handL: popcornBucket(0, 48, 0.6), armR: 40 * flick, armsFront: true,
      faceCol: tvc, eyes: ['open', { look: [-2, 0] }], mouth: munch ? (step(p, 20) % 2 ? ['o'] : ['flat']) : ['oo'] }) + kern;
  }),

  // Homesick: holiday mode. Next to its suitcase, the screen shows the house with a heart, then
  // switches to sad eyes with a pixel tear; antenna drooping, slow sway.
  homesick: mood(4, (p) => {
    const house = p < 0.5;
    const tear = fract(p * 2);
    const icon = px(['....#....', '...###...', '..#####..', '.#######.', '..#####..', '..##.##..', '..##.##..'], 92, 100, 3.4, '#f6e05e') + heart(122, 84, 9, '#f56565');
    return suitcase(160, 184) + shadow(84, 38) + bip({ x: -16, y: 8 + 2 * wave(p, 1), rot: 4 * wave(p, 1), ant: 35, antBend: 10, led: '#90cdf4', ledOn: 0.4 + 0.3 * wave(p, 1),
      armL: 10, armR: 20, face: !house, scr: house ? icon : '', eyes: ['sad'], mouth: ['frown'],
      scrTop: house ? '' : px(['#'], 86, 104 + tear * 22, 3, '#90cdf4') });
  }),

  // Swimsuit: the pool is warm. Floating in a swim ring, arms behind the head, bobbing on the
  // waves, bubbles from the thruster under the water.
  swimsuit: mood(3, (p) => {
    const bob = 4 * wave(p, 1);
    const wv = (y, ph, col, o) => path(`M0 ${y} ${[...Array(9)].map((_, i) => `Q${i * 25 + 12.5} ${y + 5 * wave(p, 1, ph + i / 4)} ${(i + 1) * 25} ${y}`).join(' ')} V200 H0 Z`, col, `opacity="${o}"`);
    let bubbles = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      bubbles += op(circle(96 + 10 * Math.sin(TAU * u + i), 196 - u * 24, 2 + i % 2, '#bee3f8'), 1 - u);
    }
    return sun(170, 30, 12, p * TAU / 10) + wv(158, 0, '#2b6cb0', 0.9) +
      bip({ y: 8 + bob, rot: 5 * wave(p, 1, 0.25), armL: 160, armR: 160, led: FACE, thrust: 0, eyes: ['happy'], mouth: ['smile'] }) +
      bubbles + swimRing(100, 166 + bob, 1.15) + wv(170, 0.3, '#3182ce', 0.55);
  }),

  // Penguin: pool frost protection on. Bip puts on a bow tie and ice-skates on the frozen pool,
  // gliding left and right, arms out like flippers, skate marks on the ice.
  penguin: mood(3, (p) => {
    const x = 40 * wave(p, 1);
    const lean = -12 * cwave(p, 1);
    const tie = path('M100 145 l-9 -5 v10 Z M100 145 l9 -5 v10 Z', '#2d3748') + circle(100, 145, 2.5, '#2d3748');
    const blades = line('M78 176 H96 M104 176 H122', '#e2e8f0', 2.5) + line('M84 170 v6 M90 170 v6 M110 170 v6 M116 170 v6', '#4a5568', 2);
    return ellipse(100, 186, 96, 14, '#bee3f8') + line(`M30 186 q70 -6 140 0`, '#ebf8ff', 1.2, 'opacity="0.8"') +
      shadow(100 + x, 36, 0.25, 186) + bip({ x, y: 4, rot: lean, led: '#90cdf4', thrust: 0, armL: 70 + 15 * wave(p, 2), armR: 70 + 15 * wave(p, 2, 0.5),
        eyes: ['happy'], mouth: ['cat'], over: tie + blades }) + snow(p, { n: 8, seed: 41 });
  }),

  // Nauseous: pool pH out of range. Swaying like at sea, the face sloshing around inside the screen,
  // spiral pixel eyes, a green tint, bubbles rising, the antenna wobbling.
  nauseous: mood(3, (p) => {
    let bubbles = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + rnd(i, 51));
      bubbles += op(circle(30 + rnd(i, 52) * 140 + 4 * Math.sin(TAU * u * 2), 190 - u * 160, 3 + rnd(i, 53) * 4, 'none', 'stroke="#9ae6b4" stroke-width="1.5"'), Math.sin(Math.PI * u));
    }
    return bubbles + shadow(100 + 8 * wave(p, 1, 0.25), 38) + bip({ x: 8 * wave(p, 1, 0.25), y: 3 * wave(p, 2), rot: 10 * wave(p, 1), ant: 20 * wave(p, 2), antBend: 10 * wave(p, 2, 0.25),
      col: '#a7bba7', led: '#d6f86b', ledOn: 0.5 + 0.5 * wave(p, 2), screen: '#162a1e', faceCol: '#9ae6b4', armL: 15 + 10 * wave(p, 1), armR: 15 - 10 * wave(p, 1),
      fx: 6 * wave(p, 1, 0.1), fy: 3 * wave(p, 2), eyes: ['spiral'], mouth: ['wavy', { k: p * TAU * 2 }] });
  }),

  // Worried: pool pump error. An "E4" error code blinks on the screen, eyes scanning left and right,
  // claws wringing in front, a stuck gear jittering, the warning sign flashing.
  worried: mood(3, (p) => {
    const blink = wave(p, 3) > 0;
    return op(warning(170, 36, 1), blink ? 1 : 0.35) + gear(28, 160, 16, '#718096', 0.2 * wave(p, 12)) + gear(48, 178, 10, '#4a5568', -0.3 * wave(p, 12)) +
      shadow(104, 38) + bip({ x: 4, y: 2 * wave(p, 2), led: '#f6ad55', ledOn: blink ? 1 : 0.3, armL: -40 + 8 * wave(p, 8), armR: -40 - 8 * wave(p, 8), armsFront: true,
        eyes: ['sad', { look: [2 * wave(p, 2), 0] }], mouth: ['wavy', { k: p * TAU * 2 }],
        scrTop: op(txt('E4', 126, 78, 1.6, '#fc8181'), blink ? 1 : 0.2) }) + drop(150, 66 + 22 * fract(p * 2), 6, '#90cdf4');
  }),

  // Curious: someone in the street. The antenna telescopes out like a periscope with a camera LED,
  // Bip leans in, one pixel eye zooms bigger, a focus frame snaps on the screen, a "?" pops.
  curious: mood(3, (p) => {
    const e = ease(seg(p, 0.1, 0.35)) - ease(seg(p, 0.78, 0.96));
    const corners = line('M64 82 v-8 h8 M136 82 v-8 h-8 M64 118 v8 h8 M136 118 v8 h-8', '#f6e05e', 2);
    return shadow(108, 38) + bip({ x: 8 * e, rot: 10 * e, antLen: 24 + 28 * e, ant: 25 * e, led: e > 0.5 ? '#63b3ed' : LED,
      eyes: ['half'], eyeR: ['wide', { s: 3 + 1.3 * e }], mouth: ['oo'], scrTop: op(corners, e > 0.6 ? 1 : 0), armL: 20 * e, armR: 0 }) +
      op(glyphQuestion(170, 40, 26, '#f6e05e'), bump(p, 0.4, 0.75));
  }),

  // Excited: the doorbell rings! Rocket hops on a flame, both arms up, star eyes, rainbow LED,
  // the bell swinging and ringing.
  excited: mood(2, (p) => {
    const h = hop(p, 2);
    const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#9f7aea', '#ed64a6'];
    const sw = 25 * wave(p, 4);
    const bellG = g(path('M-12 6 Q-12 -14 0 -14 Q12 -14 12 6 L16 10 H-16 Z', '#f6c945') + circle(0, 12, 3.5, '#d69e2e'), `translate(34 40) rotate(${sw} 0 -14)`);
    return bellG + burst(34, 40, 20, 28, 6, '#fefcbf', 2, p * TAU) + shadow(100, 40 - 14 * h, 0.4 - 0.2 * h) +
      bip({ y: -30 * h, armL: 155 + 15 * wave(p, 8), armR: 155 + 15 * wave(p, 8, 0.5), led: cols[step(p, 6)], flame: h, thrust: 1,
        eyes: ['star'], mouth: ['grin'] }) + twinkles(p, { n: 4, seed: 61, k: 2, col: '#f6e05e', size: 6, area: { x0: 130, x1: 190, y0: 30, y1: 120 } });
  }),

  // Sad: a missed call not seen yet. Drooping low, antenna bent down, dim blue LED, pixel tears
  // streaming down the screen, the phone with its red badge on the floor.
  sad: mood(4, (p) => {
    let tears = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      tears += px(['#', '#'], i % 2 ? 116 : 84, 104 + u * 30, 2.5, '#63b3ed');
    }
    return phoneBadge(166, 184, p) + shadow(86, 38) + bip({ x: -14, y: 10 + 3 * wave(p, 1), rot: -4, ant: -55, antBend: -14, led: '#4299e1', ledOn: 0.3 + 0.2 * wave(p, 1),
      armL: -8, armR: -8, thrust: 0.25, eyes: ['sad', { look: [1, 1] }], mouth: ['frown'], scrTop: tears });
  }),

  // Shush: do-not-disturb. A pixel finger crosses the mouth on screen, the speaker icon loses its
  // waves until it is muted, eyes closed, LED in a slow purple breathing; one claw on the mute button.
  shush: mood(3, (p) => {
    const n = 3 - Math.min(3, Math.floor(seg(p, 0.1, 0.7) * 4));
    const spk = px(['..#', '.##', '###', '.##', '..#'], 128, 80, 1.6, '#e9d8fd');
    let wv = '';
    for (let i = 0; i < n; i++) wv += line(`M${133 + i * 3} 76 q2 4 0 8`, '#e9d8fd', 1);
    const mute = n === 0 ? line('M132 77 l5 6 M137 77 l-5 6', '#fc8181', 1.4) : '';
    const finger = px(['#', '#', '#', '#', '#', '#'], 100, 116, 3, '#fbb6ce');
    return shadow(100, 40) + bip({ y: 2 * wave(p, 1), led: '#b794f4', ledOn: 0.35 + 0.65 * (0.5 + 0.5 * wave(p, 1)), armR: -48, armL: 0, armsFront: true,
      eyes: ['closed'], mouth: ['flat'], scrTop: spk + wv + mute + finger, chest: '#b794f4', chestO: 0.9 });
  }),

  // Building: firmware update. The head hatch is open with gears turning inside, a progress bar fills
  // on the screen, one claw tightens a bolt with a wrench, sparks, the LED blinking like a beacon.
  building: mood(4, (p) => {
    const prog = seg(p, 0.02, 0.92);
    const bar = rect(70, 112, 60, 9, 'none', 2, `stroke="${FACE}" stroke-width="1.5"`) + rect(72, 114, Math.max(0.5, 56 * prog), 5, FACE);
    const hatch = g(rect(48, 50, 104, 12, BODY, 6, `stroke="${EDGE}" stroke-width="3"`), 'rotate(-28 50 60)');
    const gears = gear(86, 54, 12, '#f6c945', p * TAU) + gear(110, 50, 9, '#ed8936', -p * TAU * 1.4, 7);
    return shadow(100, 40) + bip({ y: 2 * wave(p, 2), noAnt: true, back: gears, hat: hatch, led: '#f6c945',
      armR: -50 + 18 * wave(p, 4), handR: wrench(-30 * wave(p, 4)), armsFront: true, armL: 10,
      eyes: ['open', { look: [0, 1], s: 2.6 }], fy: -6, mouth: null, scrTop: bar,
      over: op(burst(132, 132, 3, 9, 6, '#f6e05e', 1.6), bump(fract(p * 4), 0.4, 0.6)) }) +
      op(circle(150, 40, 6, '#f6c945'), wave(p, 8) > 0 ? 1 : 0.2) + line('M150 46 V60', '#718096', 3);
  }),

  // Lost: weak Wi-Fi. The antenna sweeps like a radar, signal arcs fading out, signal bars flickering
  // on the screen, glitched "?" eyes, Bip drifting off course.
  lost: mood(3, (p) => {
    const a = 55 * wave(p, 1);
    const [tx, ty] = antTip({ ant: a });
    const dir = rad(a - 90);
    let arcs = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      const r = 10 + u * 30;
      arcs += op(line(`M${tx + Math.cos(dir - 0.5) * r} ${ty + Math.sin(dir - 0.5) * r} A${r} ${r} 0 0 1 ${tx + Math.cos(dir + 0.5) * r} ${ty + Math.sin(dir + 0.5) * r}`, '#f6e05e', 1.8), 1 - u);
    }
    const lit = step(p, 15) % 3 === 0 ? 2 : 1;
    let sig = '';
    for (let i = 0; i < 4; i++) sig += rect(124 + i * 3.5, 82 - i * 2.5, 2.5, 3 + i * 2.5, i < lit ? '#f7fafc' : '#4a5568');
    const glitch = step(p, 15) % 5 === 0 ? (rnd(step(p, 15), 71) - 0.5) * 8 : 0;
    return shadow(100 + 15 * wave(p, 1, 0.5), 38) + bip({ x: 15 * wave(p, 1, 0.5), y: 3 * wave(p, 2), rot: -6 * wave(p, 1), ant: a, led: '#f6ad55', ledOn: wave(p, 5) > 0 ? 1 : 0.3,
      armL: 30 + 10 * wave(p, 2), armR: 30 - 10 * wave(p, 2), eyes: ['q'], mouth: ['flat'], fx: glitch, scrTop: sig, over: arcs });
  }),

  // Umbrella: it is raining. An umbrella unfolds from the antenna and spins like a rotor, flinging
  // drops off its edge; Bip happy underneath, puddle rings on the floor.
  umbrella: mood(3, (p) => {
    const spin = step(p, 12) % 2;
    const canopy = path('M-46 0 Q-44 -34 0 -36 Q44 -34 46 0 Q35 -7 23 0 Q12 -7 0 0 Q-12 -7 -23 0 Q-35 -7 -46 0 Z', '#e53e3e') +
      path(`M${spin ? -23 : 0} 0 Q${spin ? -16 : 8} -30 ${spin ? -6 : 18} -34 Q${spin ? 6 : 28} -30 ${spin ? 0 : 23} 0 Q${spin ? -12 : 12} -7 ${spin ? -23 : 0} 0 Z`, '#f6c945');
    let fling = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      const sd = i % 2 ? 1 : -1;
      fling += op(drop(100 + sd * (48 + u * 30), 34 + u * 40 - Math.sin(Math.PI * u) * 10, 5, '#90cdf4'), 1 - u);
    }
    let rings = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 1.5 * 2 + i / 3);
      const x = 30 + rnd(i, 81) * 140;
      rings += op(ellipse(x, 188, 4 + u * 12, 1 + u * 3, 'none', 'stroke="#90cdf4" stroke-width="1.4"'), 1 - u);
    }
    return rain(p, { n: 26, seed: 82, k: 3 }) + rings + shadow(100, 40) + bip({ y: 2 * wave(p, 1), rot: 3 * wave(p, 1), antLen: 30, led: LED,
      hat: g(canopy, 'translate(100 32)'), armL: 20, armR: 20, eyes: ['happy'], mouth: ['smile'] }) + fling;
  }),

  // Beanie: frosty outside. A knitted beanie with the antenna LED poking out as the pompom, a scarf,
  // claws warming in front of the chest light glowing like a little heater, pink pixel cheeks.
  beanie: mood(3, (p) => {
    const glow = 0.6 + 0.4 * wave(p, 2);
    const hat = path('M50 72 Q50 34 100 32 Q150 34 150 72 Z', '#3182ce') + rect(46, 62, 108, 14, '#f7fafc', 6) + line('M52 69 H148', '#3182ce', 2, 'stroke-dasharray="4 4"');
    const cheeks = px(['##'], 74, 108, 3, '#f687b3') + px(['##'], 126, 108, 3, '#f687b3');
    return shadow(100, 40) + bip({ y: 2 * wave(p, 1), antLen: 34, ant: 4 * wave(p, 1), led: '#f7fafc', ledOn: 1, hat: hat + scarf(100, 146, 34, 1, wave(p, 1), '#3182ce'),
      armL: -55 + 5 * wave(p, 4), armR: -55 + 5 * wave(p, 4, 0.5), armsFront: true, chest: '#f6ad55', chestO: glow,
      eyes: ['happy', { blink: bump(p, 0.6, 0.66) }], mouth: ['smile'], scr: cheeks,
      over: op(circle(100, 158, 14, '#f6ad55'), 0.25 * glow) }) +
      snow(p, { n: 10, seed: 91 }) + op(puff(158 + 10 * fract(p * 1.5), 108 - 10 * fract(p * 1.5), 4, '#ebf8ff'), 0.6 * (1 - fract(p * 1.5)));
  }),

  // Sunglasses: sunny and hot. Pixel shades slide down on the screen ("deal with it"), solar panels
  // unfold from its shoulders to charge, a cool slow nod, a charging bolt on the chest.
  sunglasses: mood(3, (p) => {
    const down = ease(seg(p, 0.05, 0.25)) - ease(seg(p, 0.85, 1));
    const shades = px(['#########.#########', '#########.#########', '###.#############.#', '.#######...#######.', '..#####.....#####..'], 100, 70 + 26 * down, 3, '#f7fafc');
    const pan = (side) => g(rect(-14, -36, 28, 32, '#2c5282', 2, 'stroke="#cbd5e0" stroke-width="1.5"') + line('M0 -36 V-4 M-14 -20 H14', '#63b3ed', 1), `translate(${side > 0 ? 40 : 160} 70) rotate(${side * (-35 * down)})`);
    return sun(170, 28, 12, p * TAU / 6) + shadow(100, 40) + bip({ y: 2 * wave(p, 2), rot: 3 * wave(p, 2), back: pan(1) + pan(-1), led: '#f6e05e',
      armL: 10, armR: 10, eyes: ['open'], mouth: ['smirk'], scrTop: shades, chest: '#f6e05e', chestO: 0.4 + 0.5 * down,
      over: op(bolt(97, 152, 10, '#f6e05e'), down) });
  }),

  // Windswept: strong wind from the left. Bip tilts into it, the antenna bent flat, its thruster
  // fighting, a loose screw flying away, leaves and wind lines streaming by.
  windswept: mood(3, (p) => {
    let wind = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p * 3 + rnd(i, 101));
      wind += op(line(`M${-30 + u * 260} ${30 + i * 26} h22`, '#e2e8f0', 2), 0.6 * Math.sin(Math.PI * u));
    }
    let leaves = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + rnd(i, 102));
      leaves += leaf(-10 + u * 220, 40 + rnd(i, 103) * 120 + 10 * Math.sin(TAU * u * 2), 1.4, u * 720, ['#ecc94b', '#ed8936', '#68d391'][i % 3]);
    }
    const u = fract(p);
    const screw = nut(140 + u * 70, 90 - Math.sin(Math.PI * u) * 30, 3, u * 900);
    return wind + shadow(112, 36) + bip({ x: 12 + 4 * wave(p, 3), rot: 14 + 4 * wave(p, 6), ant: 65 + 8 * wave(p, 6), antBend: 14, armL: 60 + 15 * wave(p, 6), armR: 95 + 10 * wave(p, 6, 0.3),
      thrust: 1, eyes: ['squint'], mouth: ['zig', { ph: step(p, 12) % 2 }] }) + op(screw, u < 0.9 ? 1 : 0) + leaves;
  }),

  // Hiding: thunderstorm. Bip hides behind a cardboard box, peeking out with wide pixel eyes, ducking
  // at the lightning; its blinking antenna LED still sticks out and gives it away.
  hiding: mood(3, (p) => {
    const flash = bump(p, 0.55, 0.62);
    const duck = ease(seg(p, 0.55, 0.6)) - ease(seg(p, 0.8, 0.98));
    const peek = ease(seg(p, 0.05, 0.2)) * (1 - duck);
    const shake = duck * 1.5 * wave(p, 30);
    return veil('#0b0f18', 0.5) + cloud(50, 24, 16, '#4a5568') + cloud(150, 18, 14, '#4a5568') + rain(p, { n: 18, seed: 111, k: 3, col: '#4a5568' }) +
      op(bolt(140, 20, 40, '#fefcbf'), flash > 0.2 ? 1 : 0) +
      bip({ x: shake, y: 56 - 22 * peek + 14 * duck, led: '#f56565', ledOn: wave(p, 4) > 0 ? 1 : 0.3, ant: 10 * wave(p, 2),
        eyes: ['wide', { look: [2 * wave(p, 1), 0] }], mouth: ['oo'], thrust: 0 }) + box(100, 196) + veil('#ffffff', 0.55 * flash);
  }),

  // Sunset: by the sea at dusk. Bip watches the sun, its screen mirroring the sunset, then it snaps a
  // photo (shutter flash and frame); birds glide by, warm light on the water.
  sunset: mood(4, (p) => {
    const sy = 120 + 4 * wave(p, 1);
    let bands = '';
    ['#2d1b4e', '#5a2a5e', '#a33f5f', '#e0684b', '#f6ad55'].forEach((c, i) => { bands += rect(0, i * 26, 200, 27, c); });
    let shimmer = '';
    for (let i = 0; i < 5; i++) shimmer += rect(150 - 10 + 6 * wave(p, 2, i / 5), 140 + i * 8, 20 - i * 2, 2, '#fefcbf', 0, `opacity="${0.6 - i * 0.1}"`);
    const birds = bird(fract(p) * 240 - 20, 40 + 4 * wave(p, 2), 1.2, wave(p, 6)) + bird(fract(p + 0.4) * 240 - 20, 55, 1, wave(p, 6, 0.3));
    const shot = bump(p, 0.7, 0.76);
    const mini = rect(60, 70, 80, 60, '#e0684b') + rect(60, 70, 80, 20, '#a33f5f') + circle(110, 112, 12, '#fefcbf') + rect(60, 114, 80, 16, '#2c5282');
    return bands + circle(150, sy, 22, '#fefcbf', 'opacity="0.95"') + rect(0, 136, 200, 64, '#2c5282') + shimmer + birds +
      shadow(70, 34, 0.3) + bip({ x: -30, y: 6 + 2 * wave(p, 1), rot: 3 * wave(p, 1), col: '#b9a3a6', led: '#f6ad55', armL: 10, armR: 20 + 20 * bump(p, 0.62, 0.82),
        scr: mini, eyes: ['happy', { col: DARK }], mouth: null, scrTop: op(rect(60, 70, 80, 60, '#ffffff'), shot) + op(line('M64 82 v-8 h8 M136 82 v-8 h-8 M64 118 v8 h8 M136 118 v8 h-8', '#ffffff', 2), shot > 0.01 || (p > 0.76 && p < 0.86) ? 1 : 0) }) +
      veil('#f6ad55', 0.08);
  }),

  // Asleep: night, standby mode. Resting on the floor plugged into the wall socket, the chest bolt
  // pulsing while charging, the LED breathing slowly, pixel Z's floating across the dimmed screen.
  asleep: mood(4, (p) => {
    let zs = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      zs += op(txt('Z', 84 + u * 40, 120 - u * 40, 2 + u * 1.5, '#4fd1c5'), Math.sin(Math.PI * u));
    }
    const breath = 0.5 + 0.5 * wave(p, 1);
    return veil('#05070d', 0.45) + moon(36, 32, 14, '#fefcbf', '#0f131c') + twinkles(p, { n: 5, seed: 121, area: { x0: 70, x1: 190, y0: 10, y1: 60 } }) +
      socket(186, 150) + line('M120 168 Q160 190 184 156', '#2d3748', 3) +
      shadow(100, 46, 0.5) + bip({ y: 12, sq: 0.02 * breath, ant: -35, antBend: -6, ledOn: 0.15 + 0.6 * breath, thrust: 0, armL: -4, armR: -4,
        face: false, scrTop: zs, over: op(bolt(97, 151, 12, '#f6e05e'), 0.3 + 0.7 * breath) });
  }),

  // Yawn: morning boot. The screen shows the "BIP" boot logo and a loading bar, then a big stretch:
  // arms up, antenna extending, a huge pixel yawn, and two blinks to wake up.
  yawn: mood(4, (p) => {
    const boot = p < 0.25;
    const st = ease(seg(p, 0.25, 0.4)) - ease(seg(p, 0.6, 0.72));
    const yawnH = 1 + 4 * (ease(seg(p, 0.28, 0.42)) - ease(seg(p, 0.55, 0.65)));
    const logo = txt('BIP', 100, 92, 3, FACE) + rect(74, 110, 52 * seg(p, 0.02, 0.22), 5, FACE);
    const blink = bump(p, 0.76, 0.8) + bump(p, 0.86, 0.9);
    return shadow(100, 40) + bip({ y: 4 - 6 * st, sq: -0.05 * st, antLen: 24 + 12 * st, ledOn: seg(p, 0, 0.2), armL: 175 * st, armR: 175 * st,
      face: !boot, scr: boot ? logo : '', thrust: 0.6 * seg(p, 0, 0.2),
      eyes: p < 0.65 ? ['closed'] : ['open', { blink: blink > 0.5 ? 1 : 0 }], mouth: p < 0.65 ? ['open', { h: yawnH }] : ['smile'] });
  }),

  // Coffee: weekday morning. Sleepy half-eyes and a red LED, a sip from the steaming mug through the
  // screen mouth, then a jolt: wide eyes, the LED turns green, a little lightning bolt.
  coffee: mood(3, (p) => {
    const sip = ease(seg(p, 0.15, 0.3)) - ease(seg(p, 0.45, 0.6));
    const awake = ease(seg(p, 0.45, 0.5)) - ease(seg(p, 0.88, 1));
    const jolt = bump(p, 0.45, 0.55);
    return shadow(100, 40) + bip({ y: 4 - 10 * jolt, rot: -4 * sip, led: awake > 0.5 ? LED : '#f56565', ledOn: 0.5 + 0.5 * awake, armR: -15 - 50 * sip, armsFront: true, armL: 10 + 30 * jolt,
      handR: g(mug(0, 0, 0.7) + steam(p, 0, -22, { n: 2, h: 14 }), 'translate(0 46)'),
      eyes: awake > 0.5 ? ['wide'] : ['half'], mouth: sip > 0.5 ? ['oo'] : awake > 0.5 ? ['grin'] : ['flat'],
      scrTop: op(bolt(126, 74, 12, '#f6e05e'), awake) });
  }),

  // Santa: December. A Santa hat with a swinging pompom, a red pixel nose blinking on the screen,
  // a string of lights wrapped around the body blinking in turn, a gift in its claw, snow.
  santa: mood(3, (p) => {
    const k = step(p, 6);
    let bulbs = '';
    const cols = ['#f56565', '#48bb78', '#f6e05e', '#4299e1'];
    for (let i = 0; i < 8; i++) {
      const x = 52 + i * 14;
      const y = 136 - Math.sin(i * 0.8) * 4;
      bulbs += circle(x, y, 3.2, (i + k) % 2 ? cols[i % 4] : '#4a5568');
    }
    return shadow(100, 40) + bip({ y: 2 * wave(p, 2), rot: 5 * wave(p, 2), noAnt: true, hat: santaHat(100, 62, 1.5, wave(p, 2)),
      armL: -30, handL: gift(0, 50, 0.7), armsFront: true, armR: 25 + 15 * wave(p, 2),
      eyes: ['happy'], mouth: ['smile'], scrTop: px(['##', '##'], 100, 106, 3, wave(p, 4) > 0 ? '#f56565' : '#9b2c2c'),
      over: line('M48 136 Q100 128 152 136', '#2d3748', 1.5) + bulbs }) + snow(p, { n: 12, seed: 131 });
  }),

  // Pumpkin: Halloween. The screen turns into a jack-o'-lantern face glowing orange and flickering,
  // bats flapping around, then "BOO!" flashes on the screen with a lunge and both arms up.
  pumpkin: mood(3, (p) => {
    const boo = bump(p, 0.55, 0.75);
    const fl = 0.75 + 0.25 * wave(p, 9);
    let bats = '';
    for (let i = 0; i < 3; i++) {
      const a = TAU * (p + i / 3);
      bats += bat(100 + Math.cos(a) * 80, 50 + Math.sin(a) * 26, 1, wave(p, 8, i / 3));
    }
    return veil('#2a1440', 0.35) + bats + pumpkin(34, 186, 1, fl) + shadow(110, 40) +
      bip({ x: 10, y: 2 * wave(p, 1) - 6 * boo, sq: -0.06 * boo, led: '#ed8936', ledOn: fl, armL: 30 + 130 * boo, armR: 30 + 130 * boo,
        faceCol: '#f6ad55', screen: '#2a1206', face: boo < 0.4, eyes: ['tri'], mouth: ['jack'],
        scr: op(rect(60, 70, 80, 60, '#ed8936'), 0.25 * fl), scrTop: boo >= 0.4 ? txt('BOO!', 100, 100, 3.6, '#f6ad55') : '' });
  }),

  // Party: a birthday. A party hat, balloons tied to its antenna bobbing above, arms waving in turn,
  // a bouncy hop, an LED cycling colours and confetti raining.
  party: mood(3, (p) => {
    const b = hop(p, 3);
    const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#ed64a6'];
    const [tx, ty] = antTip({ ant: -20 });
    const balloon = (dx, c, ph) => {
      const bx = tx + dx + 4 * wave(p, 1, ph);
      const by = ty - 40 - 4 * wave(p, 2, ph);
      return line(`M${tx} ${ty} Q${tx + dx / 2} ${ty - 20} ${bx} ${by + 12}`, '#e2e8f0', 1) + ellipse(bx, by, 10, 12, c) + ellipse(bx - 3, by - 4, 2.5, 3.5, '#ffffff', 'opacity="0.5"');
    };
    return shadow(100, 40 - 6 * b) + bip({ y: -8 * b, ant: -20, led: cols[step(p, 5)], armL: 120 + 40 * wave(p, 2), armR: 120 + 40 * wave(p, 2, 0.5),
      hat: partyHat(128, 60, 0.8, 18), over: balloon(-18, '#f56565', 0) + balloon(14, '#4299e1', 0.3),
      eyes: ['happy'], mouth: ['grin'] }) + confetti(p, { n: 20, seed: 141 });
  }),

  // New Year: fireworks. A countdown 3-2-1 on the screen, then the antenna fires rockets that burst
  // in the sky; star eyes, arms up cheering.
  new_year: mood(4, (p) => {
    const count = p < 0.3 ? String(3 - Math.floor(p / 0.1)) : '';
    const cheer = ease(seg(p, 0.3, 0.38)) - ease(seg(p, 0.9, 1));
    const [tx, ty] = antTip();
    let fx = '';
    [[0.3, 60, 30, '#f6e05e'], [0.45, 150, 40, '#f687b3'], [0.6, 100, 22, '#63f3ff']].forEach(([t0, x, y, c]) => {
      const up = seg(p, t0 - 0.12, t0);
      if (up > 0 && up < 1) fx += rocket(lerp(tx, x, up), lerp(ty, y, up), Math.atan2(x - tx, ty - y) * 180 / Math.PI);
      fx += firework(x, y, 26, seg(p, t0, t0 + 0.3), c, 12);
    });
    return veil('#05070d', 0.45) + twinkles(p, { n: 6, seed: 151, area: { x0: 10, x1: 190, y0: 5, y1: 60 } }) + fx + shadow(100, 40) +
      bip({ y: 2 * wave(p, 2) - 4 * cheer, led: '#f6e05e', ledOn: p < 0.3 ? (fract(p * 10) < 0.5 ? 1 : 0.2) : 1, armL: 170 * cheer, armR: 170 * cheer,
        face: p >= 0.3, scr: count ? txt(count, 100, 100, 7, FACE) : '', eyes: ['star'], mouth: ['grin'], fy: -2 });
  }),

  // Prankster: April Fools'. A jack-in-the-box spring pops out of its head with a boxing glove,
  // Bip winks, giggles shaking, and "LOL" scrolls on the screen.
  prankster: mood(3, (p) => {
    const e = ease(seg(p, 0.2, 0.28)) - ease(seg(p, 0.8, 0.95));
    const wob = e * 6 * wave(p, 6);
    let spring = '';
    const top = 58 - 44 * e;
    for (let i = 0; i < 6; i++) spring += `${i ? 'L' : 'M'}${100 + (i % 2 ? 6 : -6) + wob * i / 6} ${58 - (i * (58 - top)) / 5}`;
    const giggle = bump(p, 0.35, 0.8);
    const scroll = 150 - fract(p * 1.5) * 100;
    return shadow(100, 40) + bip({ x: giggle * 1.5 * wave(p, 15), y: 2 * wave(p, 1), ant: -40, antBend: -6, led: '#f6e05e', ledOn: wave(p, 6) > 0 ? 1 : 0.4,
      armL: 20 + 30 * giggle * wave(p, 6), armR: -30, armsFront: true,
      eyes: giggle > 0.3 ? ['happy'] : ['open'], eyeR: ['closed'], mouth: giggle > 0.3 ? null : ['tongue'],
      scrTop: giggle > 0.3 ? txt('LOL', scroll, 118, 2.4, '#f6e05e') : '',
      over: op(line(spring, '#cbd5e0', 2.5) + boxingGlove(100 + wob, top - 6, 1.1), e > 0.05 ? 1 : 0) });
  }),

  // Lazy: Sunday afternoon. Reclined in a deck chair, thruster off, a bouncing-dot screensaver on
  // the screen, one arm dangling and swinging, the LED on low power.
  lazy: mood(3, (p) => {
    const bx = 66 + 64 * tri(p, 2);
    const by = 76 + 46 * tri(p, 3);
    return sun(30, 26, 10, p * TAU / 8) + deckChair(1 * wave(p, 1)) +
      bip({ x: 6, y: 14, rot: -24 + 2 * wave(p, 1), pivot: 170, thrust: 0, ledOn: 0.3, led: '#f6e05e', armL: 10, armR: 20 + 12 * wave(p, 1),
        face: false, scr: rect(bx - 3, by - 3, 6, 6, ['#63f3ff', '#f687b3', '#f6e05e'][step(p, 3)], 1) }) +
      rect(160, 150, 26, 4, '#975a16') + rect(171, 154, 4, 32, '#975a16') + rect(166, 132, 14, 18, '#fbd38d', 2, 'opacity="0.8"') + line('M176 132 l4 -10', '#f56565', 1.5);
  }),

  // Hello: someone arrives in front of the tablet. "HI" in big pixels on the screen, then a beaming
  // face and a wink; one arm waving high, the claw opening and closing, LED blinking green.
  hello: mood(3, (p) => {
    const hi = p > 0.05 && p < 0.45;
    const claw = step(p, 12) % 2 ? line('M-4 26 l-5 4 M4 26 l5 4', '#718096', 3) : '';
    return shadow(100, 40 - 4 * hop(p, 2)) + bip({ y: -4 * hop(p, 2), led: LED, ledOn: step(p, 6) % 2 ? 1 : 0.3, armR: 150 + 25 * wave(p, 3), handR: claw, armL: 10,
      face: !hi, scr: hi ? txt('HI', 100, 100, 5, FACE) : '', eyes: ['open'], eyeR: p > 0.75 && p < 0.85 ? ['happy'] : ['open'], mouth: ['grin'] }) +
      op(line('M170 50 l8 -4 M172 62 l9 0 M170 74 l8 4', '#e2e8f0', 2), 0.5 + 0.5 * wave(p, 6));
  }),

  // Bored: nobody all day. Bip plays Pong against itself on its screen, chin resting on a claw,
  // tilted; a long sigh: it sinks, the antenna droops and a puff escapes.
  bored: mood(4, (p) => {
    const sigh = bump(p, 0.55, 0.85);
    const bx = 70 + 60 * tri(p, 2);
    const by = 78 + 44 * tri(p, 3);
    const pong = rect(64, by - 8, 3, 16, FACE) + rect(133, by - 8, 3, 16, FACE) + rect(bx - 2, by - 2, 4, 4, FACE) + line('M100 72 V128', FACE, 1, 'stroke-dasharray="3 3" opacity="0.4"');
    const u = seg(p, 0.6, 0.9);
    return shadow(100, 40) + bip({ y: 8 + 6 * sigh, rot: -8, ant: 20 + 30 * sigh, antBend: 6, ledOn: 0.5 - 0.3 * sigh, armL: -70, armsFront: true, armR: 5,
      thrust: 0.3, face: false, scr: pong }) + op(puff(164 + u * 14, 100 - u * 10, 4 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7);
  }),

  // Content: nothing to report. A gentle hover, antenna swaying, LED softly pulsing, a blink,
  // and a small pixel heart blinking in the screen corner.
  content: mood(3, (p) => {
    const y = -4 * wave(p, 1);
    return shadow(100, 40 + y) + bip({ y, ant: 6 * wave(p, 1, 0.25), ledOn: 0.6 + 0.4 * wave(p, 2), armL: 6 + 4 * wave(p, 1), armR: 6 - 4 * wave(p, 1),
      eyes: ['open', { blink: bump(p, 0.62, 0.7) }], mouth: ['smile'],
      scrTop: op(px(['.#.#.', '#####', '.###.', '..#..'], 130, 80, 1.8, '#f687b3'), bump(p, 0.15, 0.45)) }) +
      twinkles(p, { n: 3, seed: 161, area: { x0: 150, x1: 190, y0: 30, y1: 80 }, size: 5 });
  }),
};

export default { id: 'bip', name: { fr: 'Bip', en: 'Bip' }, bg: BG, moods };
