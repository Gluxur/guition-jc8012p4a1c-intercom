// Bloup: a little jelly blob (2026-12-17 mock-up). It deforms, bounces, melts,
// freezes... Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, drop, bolt, puff, cloud, bubble,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  cake, pumpkin, bat, gift, swimRing, thermometer, wifi, gear, warning, magnifier, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#1b2130';
const TEAL = '#4fd1c5';
const TEAL_D = '#38b2ac';
const ICY = '#7fb3d5';
const GREEN = '#9ccf8f';

// ---------- the blob ----------

// Point of the blob at u (-1..1 of the base half-width) and v (0 base .. 1 top).
function pt(o, u, v) {
  const { cx = 100, base = 178, w = 62, h = 120, lean = 0 } = o;
  return [cx + u * w + lean * Math.pow(v, 1.5), base - v * h];
}

function blobPath(o) {
  const { cx = 100, base = 178, w = 62, h = 120, lean = 0 } = o;
  const tx = cx + lean;
  const ty = base - h;
  return `M${cx - w} ${base} Q${cx - w * 1.16 + lean * 0.45} ${base - h * 0.717} ${tx} ${ty} ` +
    `Q${cx + w * 1.16 + lean * 0.45} ${base - h * 0.717} ${cx + w} ${base} Q${cx} ${base + 5} ${cx - w} ${base} Z`;
}

function shadow(cx = 100, rx = 55, o = 0.35, y = 182) {
  return ellipse(cx, y, rx, 7, '#000000', `opacity="${o}"`);
}

// Full Bloup: body, highlight, blush, face. o.eyes = [type, opts], o.mouth = [type, opts], o.brows = [type, opts].
function bloup(o = {}) {
  const col = o.col ?? TEAL;
  const w = o.w ?? 62;
  const ws = w / 62;
  const [hx, hy] = pt(o, -0.45, 0.717);
  const [elx, ey] = pt(o, -0.32 * (o.eyeGap ?? 1), o.eyeV ?? 0.5);
  const [erx] = pt(o, 0.32 * (o.eyeGap ?? 1), o.eyeV ?? 0.5);
  const [mx, my] = pt(o, 0, (o.eyeV ?? 0.5) - 0.183);
  const [blx, bly] = pt(o, -0.55, (o.eyeV ?? 0.5) - 0.167);
  const [brx] = pt(o, 0.55, (o.eyeV ?? 0.5) - 0.167);
  const er = o.er ?? 9;
  const [et, eo = {}] = o.eyes ?? ['open'];
  const [mt, mo = {}] = o.mouth ?? ['smile'];
  let s = path(blobPath(o), col);
  if (o.hl !== false) s += ellipse(hx, hy, 12 * ws, 18 * Math.min(1, (o.h ?? 120) / 120), '#ffffff', `opacity="0.35" transform="rotate(-25 ${hx} ${hy})"`);
  if (o.blush !== false) s += blush(blx, brx, bly, 8, o.blushCol ?? '#f687b3', o.blushO ?? 0.55);
  if (o.brows) s += brows(elx, erx, ey, o.brows[0], { r: er, ...(o.brows[1] ?? {}) });
  if (o.eyeL) {
    s += eyes(elx, elx, ey, o.eyeL[0], { r: er, skin: col, ...(o.eyeL[1] ?? {}) });
    s += eyes(erx, erx, ey, o.eyeR[0], { r: er, skin: col, ...(o.eyeR[1] ?? {}) });
  } else {
    s += eyes(elx, erx, ey, et, { r: er, skin: col, ...eo });
  }
  s += mouth(mx, my, o.mw ?? 11, mt, mo);
  if (o.over) s += o.over({ ey, elx, erx, mx, my });
  return o.rot ? g(s, `rotate(${o.rot} ${o.cx ?? 100} ${o.base ?? 178})`) : s;
}

// Pseudopod arm from the blob side to a hand at (hx, hy).
function arm(o, side, hx, hy, col = o.col ?? TEAL, v = 0.38) {
  const [sx, sy] = pt(o, side * 0.8, v);
  const d = `M${sx} ${sy} Q${(sx + hx) / 2 + side * 5} ${(sy + hy) / 2 + 5} ${hx} ${hy}`;
  return line(d, TEAL_D, 14) + circle(hx, hy, 8, TEAL_D) + line(d, col, 10) + circle(hx, hy, 6.3, col);
}

// Bounce helper: 0 on the ground, 1 at the top, k hops per loop.
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));

// ---------- props only Bloup uses ----------

function washer(x, y, s, p, spin) { // bottom-left corner (x, y)
  const cx = x + 22 * s;
  const cy = y - 24 * s;
  let clothes = '';
  for (let i = 0; i < 3; i++) {
    const a = spin * TAU + (i * TAU) / 3;
    clothes += circle(cx + Math.cos(a) * 6 * s, cy + Math.sin(a) * 6 * s, 4 * s, ['#f56565', '#f6c945', '#9f7aea'][i]);
  }
  return rect(x, y - 52 * s, 44 * s, 52 * s, '#e2e8f0', 4 * s) + rect(x, y - 52 * s, 44 * s, 10 * s, '#cbd5e0', 4 * s) +
    circle(x + 34 * s, y - 47 * s, 2.2 * s, p) + circle(cx, cy, 15 * s, '#a0aec0') + circle(cx, cy, 12 * s, '#2c5282') + clothes +
    path(`M${cx - 9 * s} ${cy - 6 * s} q${4 * s} ${-4 * s} ${9 * s} ${-4 * s}`, 'none', `stroke="#ffffff" stroke-width="${2 * s}" opacity="0.6" stroke-linecap="round"`);
}

function battery(x, y, level, col) {
  return rect(x - 16, y - 8, 32, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 16, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (level ? rect(x - 13, y - 5, 7, 10, col, 1.5) : '');
}

function bell(x, y, rot) {
  return g(path('M-12 6 Q-12 -14 0 -14 Q12 -14 12 6 L16 10 H-16 Z', '#f6c945') + circle(0, -16, 3, '#f6c945') + circle(0, 12, 3.5, '#d69e2e'),
    `translate(${x} ${y}) rotate(${rot} 0 -16)`);
}

function fridge(x, y, p) { // left edge x, floor y
  const shelf = (yy) => rect(x + 4, yy, 42, 3, '#cbd5e0');
  return rect(x, y - 118, 50, 118, '#edf2f7', 6) + rect(x + 4, y - 114, 42, 110, '#fffbea', 3) +
    shelf(y - 82) + shelf(y - 50) + rect(x + 10, y - 104, 8, 22, '#68d391', 2) + rect(x + 22, y - 98, 16, 16, '#f6e05e', 2) +
    ellipse(x + 30, y - 58, 9, 6, '#fc8181') + rect(x + 8, y - 72, 12, 22, '#bee3f8', 3) +
    path(`M${x + 50} ${y - 118} L${x + 66} ${y - 108} V${y - 6} L${x + 50} ${y} Z`, '#cbd5e0') + rect(x + 58, y - 78, 3, 22, '#a0aec0', 1.5);
}

function garage(x, y, p) { // open garage door at the left, floor y
  let slats = '';
  for (let i = 0; i < 3; i++) slats += rect(x + 4, y - 84 + i * 6, 52, 4, '#a0aec0', 1);
  return path(`M${x - 4} ${y - 90} L${x + 30} ${y - 112} L${x + 64} ${y - 90} V${y} H${x - 4} Z`, '#4a5568') +
    rect(x + 4, y - 86, 52, 86, '#0d1018') + slats;
}

function phone(x, y, p) { // smartphone with a missed-call badge, bottom centre
  const on = wave(p, 2) > -0.3;
  return rect(x - 15, y - 50, 30, 50, '#2d3748', 5) + rect(x - 12, y - 45, 24, 38, '#4a5568', 2) +
    g(path('M-6 -3 q0 -4 4 -4 l2 3 l-2 2 q1 3 4 4 l2 -2 l3 2 q0 4 -4 4 q-9 -1 -9 -9 Z', '#fc8181'), `translate(${x} ${y - 25})`) +
    line(`M${x - 6} ${y - 18} l4 -4 M${x - 6} ${y - 18} h3 M${x - 6} ${y - 18} v-3`, '#fc8181', 1.6) +
    op(circle(x + 14, y - 49, 7, '#e53e3e') + line(`M${x + 13} ${y - 51.5} l1.5 -1.5 v6`, '#ffffff', 1.6), on ? 1 : 0.5);
}

function house(x, y, s) { // small house, bottom centre
  return path(`M${x - 16 * s} ${y - 18 * s} L${x} ${y - 32 * s} L${x + 16 * s} ${y - 18 * s} Z`, '#e53e3e') +
    rect(x - 12 * s, y - 19 * s, 24 * s, 19 * s, '#f6e05e') + rect(x - 3 * s, y - 10 * s, 6 * s, 10 * s, '#975a16') +
    rect(x + 4 * s, y - 15 * s, 5 * s, 5 * s, '#90cdf4');
}

function suitcase(x, y) { // bottom centre
  return rect(x - 22, y - 38, 44, 38, '#dd6b20', 5) + rect(x - 8, y - 46, 16, 9, 'none', 3, 'stroke="#7b341e" stroke-width="3"') +
    rect(x - 22, y - 26, 44, 4, '#7b341e') + circle(x - 10, y - 12, 5, '#63b3ed') + rect(x + 4, y - 18, 11, 8, '#f6e05e', 2);
}

function paperFish(x, y, rot) {
  return g(path('M-14 0 Q-4 -10 8 -3 L16 -9 L14 0 L16 9 L8 3 Q-4 10 -14 0 Z', '#f6ad55') + circle(-7, -1.5, 1.6, DARK) +
    line('M-1 -4 q2 4 0 8 M3 -4 q2 4 0 8', '#dd6b20', 1.2) + rect(-3, -12, 6, 4, '#f7fafc', 1, 'opacity="0.8" transform="rotate(15)"'),
  `translate(${x} ${y}) rotate(${rot})`);
}

function fly(x, y, p) {
  const f = wave(p, 40) > 0 ? 1 : 0.4;
  return ellipse(x - 2, y - 3, 3, 2 * f, '#e2e8f0', 'opacity="0.8"') + ellipse(x + 2, y - 3, 3, 2 * f, '#e2e8f0', 'opacity="0.8"') + circle(x, y, 2.6, '#2d3748');
}

function stairs(x, y) { // steps going up to the left from (x, y)
  let s = '';
  for (let i = 0; i < 5; i++) s += rect(x - (i + 1) * 18, y - (i + 1) * 16, (i + 1) * 18, 16, i % 2 ? '#4a5568' : '#55606f');
  return s;
}

function tv(x, y, p) { // TV seen at an angle, at the left, bottom (x, y)
  const k = Math.floor(fract(p * 3) * 3);
  const sc = ['#63b3ed', '#9f7aea', '#4fd1c5'][k];
  return path(`M${x} ${y - 90} L${x + 34} ${y - 80} V${y - 30} L${x} ${y - 20} Z`, '#2d3748') +
    path(`M${x + 4} ${y - 84} L${x + 30} ${y - 76} V${y - 34} L${x + 4} ${y - 26} Z`, sc) +
    rect(x + 10, y - 22, 6, 22, '#2d3748');
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open, a draught blows in. Shivering, frost on the head, teeth chattering.
  shiver: mood(3, (p) => {
    const jx = 2.6 * wave(p, 30);
    const o = { cx: 128 + jx, w: 56, h: 110, col: ICY, eyes: ['open', { scale: 0.8 }], brows: ['worried'], mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 15) }], blushCol: '#90cdf4', mw: 10 };
    let wind = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      wind += op(line(`M${50 + u * 30} ${100 + i * 16} q10 -5 20 0 t20 0`, '#bee3f8', 2.2), Math.sin(Math.PI * u) * 0.8);
    }
    const [tx, ty] = pt(o, 0, 1);
    const frost = path(`M${tx - 22} ${ty + 22} Q${tx} ${ty - 6} ${tx + 22} ${ty + 22} l-4 6 l-4 -3 l-4 8 l-4 -6 l-4 9 l-4 -7 l-4 7 l-4 -6 l-3 4 Z`, '#ebf8ff');
    const [cx1, cy1] = pt(o, -0.25, 0.12);
    const icicles = path(`M${cx1} ${cy1} l3 9 l3 -9 Z M${cx1 + 20} ${cy1 + 2} l2.5 7 l2.5 -7 Z`, '#ebf8ff');
    return garage(8, 178, p) + wind + shadow(128, 50) + bloup(o) + frost + icicles +
      snow(p, { n: 12, seed: 11, area: { x0: 70, x1: 195 } }) +
      op(puff(o.cx + 22, 120 - fract(p * 2) * 10, 5, '#ebf8ff'), 0.6 * (1 - fract(p * 2)));
  }),

  // Sick: green and sagging, thermometer in the mouth, a sneeze once per loop.
  sick: mood(3, (p) => {
    const sn = bump(p, 0.6, 0.75);
    const pre = bump(p, 0.45, 0.62);
    const o = { w: 66, h: 106 + 3 * wave(p, 1) + 8 * pre - 6 * sn, lean: -14 * sn, col: GREEN, blushCol: '#fc8181', blushO: 0.6,
      eyes: sn > 0.2 ? ['squint'] : ['half', { lid: 0.5 }], brows: ['worried'], mouth: sn > 0.2 ? ['o', { open: 0.8 }] : ['flat'] };
    const [mx, my] = pt(o, 0, 0.317);
    const therm = sn > 0.2 ? '' : g(thermometer(0, 0, 0.6, 0.55 + 0.35 * bump(p, 0, 0.45), '#f56565'), `translate(${mx + 18} ${my + 4}) rotate(-62)`);
    let spray = '';
    for (let i = 0; i < 7; i++) spray += circle(mx - 12 - sn * (14 + rnd(i, 5) * 22), my + (rnd(i, 6) - 0.5) * 22 * sn, 1.8, '#c6f6d5');
    const [sx, sy] = pt(o, 0.45, 0.62);
    return shadow(100, 58) + bloup(o) + therm + op(spray, sn) + drop(sx, sy - 2 + fract(p) * 10, 8, '#90cdf4');
  }),

  // Panic: smoke! Running left and right, screaming, the detector on the ceiling flashing.
  panic: mood(2, (p) => {
    const x = 100 + 22 * wave(p, 1);
    const y = -14 * hop(p, 4);
    const o = { cx: x, base: 178 + y, w: 60 - 3 * hop(p, 4), h: 116 + 6 * hop(p, 4), lean: -8 * cwave(p, 1), mw: 14,
      eyes: ['wide', { look: [3 * cwave(p, 1), -1] }], brows: ['worried', { lift: 3 }], mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 8) }], blush: false };
    let smoke = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + i / 5);
      smoke += op(puff(20 + i * 40 + u * 8, 190 - u * 70, 8 + u * 10, '#a0aec0'), 0.55 * Math.sin(Math.PI * u));
    }
    const led = wave(p, 4) > 0;
    let waves = '';
    for (let i = 1; i <= 2; i++) waves += op(line(`M${100 - 14 - i * 8} ${18 + i * 4} q${14 + i * 8} ${10 + i * 4} ${28 + i * 16} 0`, '#fc8181', 2.2), led ? 1 : 0.25);
    const bang = (i) => op(glyphBang(i ? 172 : 28, 56, 26, '#fc8181'), (i ? led : !led) ? 1 : 0.15);
    return veil('#e53e3e', led ? 0.1 : 0) + smoke + rect(76, -2, 48, 12, '#e2e8f0', 6) + circle(100, 12, 5, led ? '#f56565' : '#742a2a') + waves +
      bang(0) + bang(1) + shadow(x, 52 - 12 * hop(p, 4) / 1.4) + bloup(o) + sweat(p, x, 80 + y, { k: 4, spread: 30 });
  }),

  // Tired: the battery is low. Slumped, droops off then jolts awake. Battery icon blinking red.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0, 0.6)) - ease(seg(p, 0.62, 0.74));
    const o = { w: 66, h: 104 - 14 * d, lean: 4 * d, eyes: ['half', { lid: 0.45 + 0.45 * d }], mouth: ['wavy', { k: p * TAU }], mw: 8,
      over: ({ elx, erx, ey }) => line(`M${elx - 7} ${ey + 11} q7 4 14 0 M${erx - 7} ${ey + 11} q7 4 14 0`, '#805ad5', 2, 'opacity="0.6"') };
    const [tx, ty] = pt(o, 0, 1);
    return shadow(100, 58) + bloup(o) + battery(100, Math.min(ty - 22, 50), true, wave(p, 4) > 0 ? '#f56565' : '#742a2a');
  }),

  // Impatient: the washing machine is done and nobody empties it. Foot tapping, clock spinning, huffing.
  impatient: mood(3, (p) => {
    const tap = hop(p, 6);
    const o = { cx: 120, w: 58, h: 116 + 2 * tap, lean: 3 * tap, eyes: ['half', { lid: 0.3, look: [-4, 0] }], brows: ['angry'], mouth: ['pout'], blushO: 0.3 };
    const huff = seg(p, 0.45, 0.85);
    const [tx, ty] = pt(o, 0.1, 0.95);
    const foot = ellipse(176, 176 - 9 * tap, 14, 7, TEAL_D) + ellipse(176, 175 - 9 * tap, 12, 5.5, TEAL);
    const lines = op(line('M186 158 l6 -5 M192 166 l8 -1', '#e2e8f0', 2.2), tap > 0.7 ? 1 : 0);
    return washer(6, 178, 1.1, wave(p, 3) > 0 ? '#48bb78' : '#22543d', 0) + shadow(124, 52) + foot + bloup(o) + lines +
      hourglassClock(156, 40, 14, fract(p * 2)) + op(puff(tx + 14 + huff * 10, ty - huff * 16, 5 + huff * 4, '#e2e8f0'), Math.sin(Math.PI * huff) * 0.8);
  }),

  // Dance: the washing machine is spinning, Bloup dances to its rhythm with notes in the air.
  dance: mood(2, (p) => {
    const b = hop(p, 4);
    const lean = 22 * wave(p, 1);
    const o = { cx: 112, base: 178 - 8 * b, w: 58 + 3 * (1 - b), h: 114 + 6 * b, lean, eyes: ['happy'], mouth: ['grin', { open: 0.7 + 0.3 * b }] };
    const a1 = pt(o, -1.0, 0.5 + 0.35 * wave(p, 2));
    const a2 = pt(o, 0.95, 0.5 - 0.35 * wave(p, 2));
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(60 + i * 45 + Math.sin(TAU * u) * 8, 70 - u * 50, 12, ['#f6c945', '#fbb6ce', '#90cdf4'][i]), Math.sin(Math.PI * u));
    }
    const shake = 1.2 * wave(p, 16);
    return g(washer(4, 178, 1, '#f6c945', p * 2), `translate(${shake} 0)`) + shadow(112, 50 - 8 * b) +
      bloup(o) + arm(o, -1, a1[0] - 6, a1[1] - 8) + arm(o, 1, a2[0] + 4, a2[1] - 8) + notes;
  }),

  // Soaked: hot-water anomaly, Bloup stuck under a running hot shower, dripping, steam around.
  soaked: mood(3, (p) => {
    const o = { w: 60, h: 112 + 2 * wave(p, 2), col: TEAL_D, eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 2 }] };
    let water = '';
    for (let i = 0; i < 22; i++) {
      const u = fract(p * 4 + rnd(i, 21));
      const x = 64 + rnd(i, 22) * 72;
      water += line(`M${x + (x - 100) * u * 0.3} ${34 + u * 140} v12`, '#bee3f8', 2.2);
    }
    let drips = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      const side = i % 2 ? 1 : -1;
      const [x, y] = pt(o, side * (0.7 + 0.25 * u), 0.6 - 0.55 * u);
      drips += drop(x, y, 7, '#bee3f8');
    }
    let ripples = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      ripples += op(ellipse(100, 184, 40 + 40 * u, 5 + 4 * u, 'none', 'stroke="#90cdf4" stroke-width="2"'), 1 - u);
    }
    return line('M100 0 V18 q0 6 6 6 h10', '#a0aec0', 4) + path('M104 22 h28 l6 10 h-40 Z', '#cbd5e0') +
      ellipse(100, 186, 70, 8, '#3182ce', 'opacity="0.5"') + ripples + shadow(100, 54) + bloup(o) + water + drips +
      steam(p, 150, 70, { n: 2, h: 28 }) + steam(p, 46, 90, { n: 2, h: 24, k: 1 });
  }),

  // Sweaty: upstairs is getting hot, Bloup melts into a puddle, panting, heat waves.
  sweaty: mood(3, (p) => {
    const m = 0.5 - 0.5 * cwave(p, 1);
    const o = { w: 62 + 20 * m, h: 116 - 34 * m, eyes: ['half', { lid: 0.35 + 0.2 * m }], mouth: ['tongue', { open: 0.6 + 0.4 * wave(p, 6) }], mw: 13, blushCol: '#fc8181', blushO: 0.7 };
    let drips = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 1.0 * 2 + i / 3);
      const side = i === 1 ? 1 : -1;
      const [x, y] = pt(o, side * (0.65 + 0.3 * u), 0.55 - 0.55 * u);
      drips += drop(x + side * 4, y, 9, TEAL_D);
    }
    let heat = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      heat += op(line(`M${60 + i * 40} ${70 - u * 40} q5 -6 0 -12 q-5 -6 0 -12`, '#fbd38d', 2.5), Math.sin(Math.PI * u) * 0.8);
    }
    return sun(176, 24, 12, p * TAU / 10, '#f6ad55') + heat + ellipse(100, 180, 70 + 20 * m, 8, TEAL_D) + bloup(o) + drips +
      sweat(p, 100, 178 - o.h + 4, { k: 3, spread: 50, size: 10 });
  }),

  // Snack: the kitchen light at night, Bloup raids the fridge, munching, glancing around guiltily.
  snack: mood(3, (p) => {
    const toMouth = ease(seg(p, 0.08, 0.25)) - ease(seg(p, 0.75, 0.92));
    const chew = toMouth > 0.9 ? 0.5 + 0.5 * wave(p, 8) : 0.2;
    const look = bump(p, 0.4, 0.7);
    const o = { cx: 66, w: 54, h: 110, eyes: ['open', { look: [lerp(3, -4, look), 0] }], brows: look > 0.3 ? ['worried'] : undefined,
      mouth: toMouth > 0.9 ? ['chew', { open: chew }] : ['o', { open: 0.6 }], mw: 12 };
    const [mx, my] = pt(o, 0.1, 0.32);
    const hx = lerp(o.cx + 50, mx + 8, toMouth);
    const hy = lerp(146, my + 6, toMouth);
    const sandwich = g(path('M-12 -4 h24 l-2 3 h-20 Z', '#f6e05e') + rect(-12, -2, 24, 3, '#68d391') + rect(-12, 1, 24, 3, '#fc8181') +
      path('M-12 4 h24 q0 5 -12 5 q-12 0 -12 -5 Z', '#f6e05e'), `translate(${hx + 6} ${hy - 8}) scale(1.5)`);
    let crumbs = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      crumbs += op(rect(mx - 6 + rnd(i, 31) * 16, my + 8 + u * 50, 2.5, 2.5, '#f6e05e'), toMouth > 0.9 ? 1 - u : 0);
    }
    // night: the room is dark, only the fridge lights Bloup
    const light = path('M134 64 L20 186 H190 V70 Z', '#fefcbf', 'opacity="0.16"');
    return veil('#05070c', 0.45) + moon(26, 26, 10, '#fefcbf', '#0f131b') + twinkles(p, { n: 4, seed: 7, area: { x0: 44, x1: 110, y0: 10, y1: 40 }, size: 3 }) +
      fridge(134, 182, p) + light + shadow(66, 50) + bloup(o) + arm(o, 1, hx, hy) + sandwich + crumbs;
  }),

  // Out of breath: one stair climb too many. Bent over, heaving, tongue out, puffing clouds.
  out_of_breath: mood(3, (p) => {
    const b = wave(p, 6);
    const o = { cx: 126, w: 60 - 3 * b, h: 108 + 6 * b, lean: 10, eyes: ['squint'], brows: ['worried'], mouth: ['tongue', { open: 0.5 + 0.5 * b }], mw: 13 };
    const [mx, my] = pt(o, 0.1, 0.32);
    let puffs = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 3 + i / 2);
      puffs += op(puff(mx + 26 + u * 26, my - 4 - u * 8, 3 + u * 4, '#e2e8f0'), Math.sin(Math.PI * u) * 0.8);
    }
    return stairs(96, 180) + shadow(126, 52) + bloup(o) + puffs + sweat(p, 136, 66, { k: 3, spread: 40, size: 9 });
  }),

  // Popcorn: TV scene on. Eyes glued to the screen, kernels flying into the mouth.
  popcorn: mood(3, (p) => {
    const u = fract(p * 2);
    const o = { cx: 128, w: 56, h: 112, eyes: ['open', { look: [-4, -1], scale: 1.1 }], mouth: u > 0.55 ? ['chew', { open: 0.5 + 0.5 * wave(p, 8) }] : ['o', { open: 0.4 + 0.6 * seg(u, 0.2, 0.5) }], mw: 12 };
    const [mx, my] = pt(o, 0, 0.32);
    const bx = 138;
    const by = 150;
    const ku = seg(u, 0, 0.5);
    const kx = lerp(bx, mx, ku);
    const ky = lerp(by, my, ku) - Math.sin(Math.PI * ku) * 40;
    const k2 = Math.floor(fract(p * 3) * 3);
    const glow = ['#63b3ed', '#9f7aea', '#4fd1c5'][k2];
    return tv(14, 170, p) + path('M48 92 L128 70 V180 L48 150 Z', glow, 'opacity="0.12"') + shadow(128, 50) + bloup(o) +
      path(`M${o.cx - 56} 178 Q${o.cx - 60} 120 ${o.cx} 66 L${o.cx - 30} 120 Z`, glow, 'opacity="0.18"') +
      op(kernel(kx, ky, 1), ku < 1 ? 1 : 0) + popcornBucket(bx, 188, 0.95);
  }),

  // Homesick: holiday mode. A suitcase, a tear, and a thought for the house far away.
  homesick: mood(4, (p) => {
    const o = { cx: 92, w: 58, h: 112 + 3 * wave(p, 1), lean: 3 * wave(p, 1), eyes: ['open', { look: [2, -3] }], brows: ['worried'], mouth: ['pout'] };
    const u = fract(p);
    const [ex, ey] = pt(o, -0.32, 0.5);
    const tear = op(drop(ex - 3, ey + 8 + u * 30, 7, '#90cdf4'), u < 0.85 ? 1 : (1 - u) / 0.15);
    const bob = 2 * wave(p, 1);
    return shadow(92, 52) + suitcase(166, 182) + bloup(o) + tear +
      g(bubble(150, 46, 30, '#f7fafc') + house(150, 64, 1) + heart(170, 28, 9, '#f56565'), `translate(0 ${bob})`);
  }),

  // Swimsuit: the pool is warm. Floating in a swim ring, bobbing on the waves.
  swimsuit: mood(3, (p) => {
    const bob = 4 * wave(p, 1);
    const o = { base: 196 + bob, w: 56, h: 142, eyeV: 0.6, rot: 3 * wave(p, 1, 0.25), eyes: ['happy'], mouth: ['grin', { open: 0.8 }] };
    const surf = (y0, a, ph, col, o2) => {
      let d = `M-10 ${y0}`;
      for (let x = -10; x <= 210; x += 10) d += ` L${x} ${y0 + Math.sin(TAU * (x / 70 + p + ph)) * a}`;
      return path(d + ' V210 H-10 Z', col, o2 ? `opacity="${o2}"` : '');
    };
    const ry = 164 + bob;
    let splash = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      splash += op(circle(100 + (i % 2 ? 1 : -1) * (52 + u * 14), ry - Math.sin(Math.PI * u) * 16, 2.6, '#bee3f8'), 1 - u);
    }
    const duck = g(ellipse(0, 0, 12, 8, '#f6e05e') + circle(7, -9, 6.5, '#f6e05e') + path('M12 -10 l6 2 l-6 2 Z', '#ed8936') + circle(9, -11, 1.3, DARK),
      `translate(${170} ${160 + 3 * wave(p, 1, 0.4)}) rotate(${6 * wave(p, 1, 0.4)})`);
    return sun(30, 30, 13, p * TAU / 10) + surf(156, 3, 0, '#2b6cb0') + bloup(o) + swimRing(100, ry, 1) + surf(170, 4, 0.3, '#4299e1', 0.75) + duck + splash;
  }),

  // Penguin: pool frost protection on. Bloup is frozen inside an ice cube, only the eyes move.
  penguin: mood(3, (p) => {
    const j = 0.8 * wave(p, 24);
    const o = { cx: 100 + j, base: 170, w: 46, h: 92, col: ICY, er: 8, eyes: ['open', { look: [4 * wave(p, 1), 0], blink: bump(p, 0.62, 0.7) }], brows: ['worried'], mouth: ['flat'], blushCol: '#90cdf4' };
    const cube = rect(46 + j, 62, 108, 116, '#bee3f8', 14, 'opacity="0.55" stroke="#ebf8ff" stroke-width="4"') +
      path(`M${58 + j} 76 l14 -6 M${58 + j} 90 l26 -12 M${138 + j} 150 l8 -6`, 'none', 'stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"');
    const ice = ellipse(100, 184, 90, 10, '#bee3f8', 'opacity="0.6"') + line('M40 184 l14 -3 l8 4 M140 182 l10 3 l12 -2', '#ebf8ff', 1.6);
    let spark = '';
    for (let i = 0; i < 4; i++) spark += op(sparkle(52 + rnd(i, 41) * 96, 64 + rnd(i, 42) * 100, 4, '#ffffff'), bump(fract(p + rnd(i, 43)), 0, 0.3));
    return ice + bloup(o) + cube + spark + snow(p, { n: 8, seed: 44, col: '#ebf8ff' });
  }),

  // Nauseous: pool pH out of range. Green, swaying like at sea, spiral eyes, bubbles.
  nauseous: mood(3, (p) => {
    const o = { w: 60, h: 114 + 3 * wave(p, 2), rot: 9 * wave(p, 1), col: GREEN, eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['wavy', { k: p * TAU * 2 }], blushCol: '#68d391', blushO: 0.8 };
    let bub = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p + rnd(i, 51));
      bub += op(circle(20 + rnd(i, 52) * 160 + Math.sin(TAU * (u * 2 + i / 6)) * 5, 190 - u * 150, 3 + rnd(i, 53) * 5, 'none', 'stroke="#9ae6b4" stroke-width="2"'), Math.sin(Math.PI * u));
    }
    return bub + shadow(100 + 8 * wave(p, 1), 54) + bloup(o);
  }),

  // Worried: pool pump error. Glancing left and right, biting lips, a sweat drop, warning sign.
  worried: mood(3, (p) => {
    const lx = 4 * Math.sign(wave(p, 2)) * Math.min(1, Math.abs(wave(p, 2)) * 3);
    const o = { w: 60 + 1.5 * wave(p, 8), h: 114, eyes: ['open', { look: [lx, 0] }], brows: ['worried', { lift: 2 }], mouth: ['wavy', { k: p * TAU * 3 }], mw: 9 };
    const [sx, sy] = pt(o, 0.5, 0.72);
    const u = fract(p);
    const pulse = 1 + 0.12 * wave(p, 3);
    return shadow(100, 56) + bloup(o) + op(drop(sx, sy + u * 22, 9, '#90cdf4'), u < 0.8 ? 1 : (1 - u) / 0.2) +
      g(warning(0, 0, 1), `translate(162 46) scale(${pulse})`);
  }),

  // Curious: someone in the street. Leaning in with a magnifying glass, a question mark popping.
  curious: mood(3, (p) => {
    const l = ease(seg(p, 0.05, 0.35)) - ease(seg(p, 0.7, 0.95));
    const o = { cx: 92, w: 58, h: 114 + 6 * l, lean: 26 * l, eyes: ['open', { look: [3 * l, -1] }], brows: ['up', { lift: 3 * l }], mouth: ['o', { open: 0.5 }], mw: 10 };
    const [ex, ey] = pt(o, 0.32, 0.5);
    const lens = magnifier(ex + 2, ey, 0.9, 50);
    const big = op(eyes(ex + 2, ex + 2, ey, 'open', { r: 12, look: [2, 0] }), 1);
    const q = bump(p, 0.3, 0.75);
    return shadow(96, 52) + bloup(o) + arm(o, 1, ex + 30, ey + 26) + big + lens +
      op(g(glyphQuestion(0, -14, 28, '#f6c945'), `translate(160 40) scale(${0.6 + 0.4 * q})`), q);
  }),

  // Excited: the doorbell rings! Huge jumps, star eyes, the bell swinging.
  excited: mood(2, (p) => {
    const b = hop(p, 2);
    const land = 1 - Math.min(1, b * 4);
    const o = { base: 178 - 30 * b, w: 58 + 8 * land, h: 120 - 14 * land, eyes: ['star', { rot: p * TAU }], mouth: ['grin', { open: 1 }] };
    const a1 = pt(o, -1.15, 0.85);
    const a2 = pt(o, 1.15, 0.85);
    return shadow(100, 55 - 25 * b) + arm(o, -1, a1[0] - 6, a1[1] - 14) + arm(o, 1, a2[0] + 6, a2[1] - 14) + bloup(o) +
      bell(164, 34, 22 * wave(p, 4)) + burst(164, 30, 22, 30, 6, '#f6c945', 2.5, 0.3) +
      twinkles(p, { n: 5, seed: 61, k: 2, area: { x0: 15, x1: 140, y0: 15, y1: 70 }, col: '#f6c945', size: 6 });
  }),

  // Sad: a missed call not seen yet. Drooping, tears streaming, the phone with its red badge.
  sad: mood(4, (p) => {
    const o = { cx: 80, w: 60, h: 104 + 3 * wave(p, 1), eyes: ['open', { look: [3, 3] }], brows: ['worried'], mouth: ['frown'], blushO: 0.3 };
    const [ex1, ey] = pt(o, -0.32, 0.5);
    const [ex2] = pt(o, 0.32, 0.5);
    let tears = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      const x = i % 2 ? ex2 + 6 : ex1 - 6;
      tears += op(drop(x, ey + 6 + u * 56, 9, '#90cdf4'), 1 - u * u);
    }
    return shadow(80, 54) + g(phone(0, 0, p), 'translate(166 182) scale(1.35)') + bloup(o) + tears;
  }),

  // Shush: do-not-disturb. A pseudopod finger on the lips, eyes closed, the DND sign.
  shush: mood(3, (p) => {
    const o = { w: 60, h: 116 + 2 * wave(p, 1), lean: 2 * wave(p, 1), eyes: ['closed'], mouth: ['pout'], mw: 8, blushO: 0.4 };
    const [mx, my] = pt(o, 0, 0.317);
    const fx = mx + 2;
    let sh = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 1.5 + i / 3);
      sh += op(line(`M${fx + 14 + u * 18} ${my - 8 - i * 2} q4 6 0 12`, '#cbd5e0', 2), Math.sin(Math.PI * u));
    }
    const ad = `M${mx + 44} ${my + 40} Q${mx + 20} ${my + 30} ${fx} ${my + 6}`;
    return shadow(100, 56) + bloup(o) + line(ad, TEAL_D, 15) + rect(fx - 5, my - 18, 10, 28, TEAL_D, 5) +
      line(ad, TEAL, 11) + rect(fx - 3.5, my - 16.5, 7, 25, TEAL, 3.5) + sh +
      circle(164, 40, 18, '#e53e3e') + rect(152, 37, 24, 6, '#ffffff', 3) + op(moon(36, 34, 10, '#fefcbf', BG), 0.9);
  }),

  // Building: firmware update in progress. Hard hat, hammer blows, gears turning, hazard tape.
  building: mood(3, (p) => {
    const u = fract(p * 3);
    const swing = u < 0.6 ? -55 + 65 * ease(u / 0.6) : 10 - 65 * ease((u - 0.6) / 0.4);
    const hit = u > 0.55 && u < 0.7;
    const o = { cx: 92, w: 58, h: 108 + (hit ? -4 : 0), eyes: ['open', { look: [3, 1] }], brows: ['angry'], mouth: ['smirk'] };
    const [hx0, hy0] = pt(o, 0.9, 0.5);
    const hand = [hx0 + 14, hy0 - 4];
    const hammer = g(rect(-2.5, -34, 5, 34, '#975a16', 2) + rect(-12, -44, 24, 12, '#718096', 2), `translate(${hand[0]} ${hand[1]}) rotate(${swing + 90})`);
    let tape = '';
    const off = fract(p) * 20;
    for (let i = -1; i < 12; i++) tape += path(`M${i * 20 + off} 186 l10 0 l-8 12 l-10 0 Z`, '#1a202c');
    const [tx, ty] = pt(o, 0, 0.92);
    return gear(30, 46, 20, '#718096', p * TAU / 8) + gear(58, 70, 13, '#a0aec0', -p * TAU / 8 * 1.5 + 0.2, 6) +
      rect(-5, 186, 210, 12, '#f6c945') + tape + rect(150, 166, 20, 12, '#a0aec0', 2) + shadow(92, 52) + bloup(o) +
      hardHat(tx, ty + 8, 0.8) + arm(o, 1, hand[0], hand[1]) + hammer + (hit ? burst(160, 166, 8, 18, 7, '#f6e05e', 2.5) : '');
  }),

  // Lost: the Wi-Fi is weak. Antenna on the head, searching left and right, signal flickering.
  lost: mood(3, (p) => {
    const lean = 18 * wave(p, 1);
    const o = { w: 60, h: 112, lean, eyes: ['open', { look: [4 * wave(p, 1), -2] }], brows: ['worried'], mouth: ['o', { open: 0.5 }], mw: 9 };
    const [tx, ty] = pt(o, 0, 1);
    const ax = tx + lean * 0.3;
    const blink = wave(p, 5) > 0.3;
    const qs = op(glyphQuestion(28, 40, 26, '#f6c945'), bump(p, 0.1, 0.45)) + op(glyphQuestion(166, 40, 26, '#f6c945'), bump(p, 0.55, 0.9));
    return shadow(100, 56) + line(`M${tx} ${ty + 4} L${ax} ${ty - 22}`, '#4a5568', 3) + circle(ax, ty - 24, 5, blink ? '#f56565' : '#742a2a') +
      bloup(o) + wifi(100, 40 - 0 * p, 1, blink ? 2 : 1, '#f7fafc', '#4a5568') + qs;
  }),

  // Umbrella: it is raining. Happy under its umbrella, drops bouncing off, puddle rings.
  umbrella: mood(3, (p) => {
    const tilt = -16 + 5 * wave(p, 1);
    const o = { cx: 92, w: 58, h: 108 + 2 * wave(p, 2), eyes: ['happy'], mouth: ['smile'] };
    let drops = '';
    for (let i = 0; i < 34; i++) {
      const u = fract(p * 3 + rnd(i, 71));
      const x = rnd(i, 72) * 210 - 5;
      const y = -10 + u * 200;
      if (x > 64 && x < 166 && y > 30) continue; // sheltered by the umbrella
      drops += line(`M${x} ${y} l-2 10`, '#90cdf4', 1.8);
    }
    let rings = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      rings += op(ellipse([28, 182, 44][i], 188, 4 + 14 * u, 1.5 + 3 * u, 'none', 'stroke="#90cdf4" stroke-width="1.6"'), 1 - u);
    }
    // the umbrella pivots around its canopy rim (128, 64); the stick hides behind Bloup
    const rad = (tilt * Math.PI) / 180;
    const at = (lx, ly) => [128 + lx * Math.cos(rad) - ly * Math.sin(rad), 64 + lx * Math.sin(rad) + ly * Math.cos(rad)];
    const [hx, hy] = at(0, 30);
    let bounce = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 4 + i / 4);
      const [ex, ey] = at(i % 2 ? 42 : -42, 0);
      bounce += op(circle(ex + (i % 2 ? 1 : -1) * u * 14, ey - Math.sin(Math.PI * u) * 10 + u * 12, 2.2, '#bee3f8'), 1 - u);
    }
    return drops + rings + umbrella(128, 28, 1.05, '#e53e3e', '#f6c945', tilt) + shadow(92, 54) + bloup(o) + arm(o, 1, hx, hy) + bounce;
  }),

  // Beanie: frosty outside. Cosy in beanie and scarf, rosy cheeks, breath vapour, light snow.
  beanie: mood(3, (p) => {
    const o = { w: 60, h: 112 + 2 * wave(p, 1), lean: 3 * wave(p, 1), eyes: ['happy'], mouth: ['smile'], blushCol: '#f56565', blushO: 0.7 };
    const [tx, ty] = pt(o, 0, 0.84);
    const [nx, ny] = pt(o, 0, 0.2);
    const [mx, my] = pt(o, 0.2, 0.33);
    const u = fract(p * 1.5);
    return snow(p, { n: 12, seed: 81 }) + ellipse(100, 184, 80, 9, '#ebf8ff') + shadow(100, 52, 0.2) + bloup(o) +
      scarf(nx, ny, 50, 1, wave(p, 1)) + beanie(tx, ty, 1) + op(puff(mx + 18 + u * 18, my - 4 - u * 8, 4 + u * 5, '#ebf8ff'), Math.sin(Math.PI * u) * 0.8);
  }),

  // Sunglasses: sunny and hot. Cool shades with a glint, slow nod, sun spinning its rays.
  sunglasses: mood(3, (p) => {
    const nod = hop(p, 3);
    const o = { w: 60, h: 114 - 4 * nod, lean: 2 * nod, eyes: ['closed'], mouth: ['smirk'], blushO: 0.3 };
    const [ex, ey] = pt(o, 0, 0.5);
    return sun(30, 30, 14, p * TAU / 10) + line('M20 92 q4 -6 0 -12 M36 98 q4 -6 0 -12', '#fbd38d', 2, `opacity="${0.4 + 0.4 * wave(p, 2)}"`) +
      shadow(100, 56) + bloup(o) + sunglasses(ex, ey + 1, 1, seg(p, 0.15, 0.45) * 1.2 - 0.1);
  }),

  // Windswept: strong wind. Bloup stretches into a ribbon, eyes squeezed, leaves flying by.
  windswept: mood(3, (p) => {
    const gust = 0.5 + 0.5 * wave(p, 2);
    const o = { cx: 84, w: 50, h: 118 + 10 * gust, lean: 42 + 20 * gust, eyes: ['squint'], mouth: ['o', { open: 0.6 + 0.4 * wave(p, 8) }], mw: 9, blushO: 0.3 };
    const [tx, ty] = pt(o, 0, 1);
    let tail = `M${tx - 4} ${ty + 6}`;
    for (let i = 1; i <= 6; i++) tail += ` L${tx + i * 8} ${ty + 2 + Math.sin(TAU * (p * 4 - i / 6)) * (2 + i)}`;
    let streaks = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p * 3 + rnd(i, 91));
      const y = 30 + rnd(i, 92) * 130;
      streaks += op(line(`M${-30 + u * 240} ${y} h${24 + rnd(i, 93) * 20}`, '#e2e8f0', 2), 0.7);
    }
    let leaves = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      const x = -20 + u * 240;
      const y = 50 + i * 30 + Math.sin(TAU * (u * 2 + i / 4)) * 14;
      leaves += ellipse(x, y, 6, 3, ['#ed8936', '#68d391', '#ecc94b', '#e53e3e'][i], `transform="rotate(${u * 720 + i * 40} ${x} ${y})"`);
    }
    return streaks + shadow(90, 52) + line(tail, TEAL, 10) + bloup(o) + leaves;
  }),

  // Hiding: thunderstorm. Under a blanket, trembling, only the eyes peeking out; lightning flashes.
  hiding: mood(3, (p) => {
    const flash = Math.max(bump(p, 0.18, 0.26), bump(p, 0.3, 0.35) * 0.7);
    const j = 1.4 * wave(p, 24);
    const o = { cx: 100 + j, w: 60, h: 100, eyes: ['wide', { look: [0, -3], pupil: 0.45 }], mouth: ['flat'], blush: false };
    const [ex, ey] = pt(o, 0, 0.5);
    const blanket = path(`M${30 + j} 182 Q${26 + j} 130 ${50 + j} ${ey + 14} Q${100 + j} ${ey + 4} ${150 + j} ${ey + 14} Q${174 + j} 130 ${170 + j} 182 Z`, '#805ad5') +
      path(`M${36 + j} ${ey - 2} Q${36 + j} 60 ${100 + j} 54 Q${164 + j} 60 ${164 + j} ${ey - 2} Q${100 + j} ${ey - 14} ${36 + j} ${ey - 2} Z`, '#805ad5') +
      circle(70 + j, 150, 4, '#d6bcfa') + circle(110 + j, 165, 4, '#d6bcfa') + circle(140 + j, 140, 4, '#d6bcfa') + circle(100 + j, 70, 4, '#d6bcfa');
    return veil('#05070c', 0.35) + cloud(150, 26, 22, '#4a5568') + op(bolt(150, 38, 40, '#f6e05e'), flash > 0.05 ? 1 : 0) +
      rain(p, { n: 16, seed: 95, k: 3, col: '#718096', area: { y0: 40 } }) + bloup(o) + blanket + veil('#ffffff', flash * 0.35);
  }),

  // Sunset: admiring the sun going down over the sea, warm light, birds gliding across.
  sunset: mood(4, (p) => {
    const o = { cx: 146, base: 192, w: 44, h: 88 + 2 * wave(p, 1), er: 7.5, mw: 8, eyes: ['half', { lid: 0.4, look: [-3, -1] }], mouth: ['smile'], blushCol: '#fc8181', blushO: 0.7 };
    let sky = '';
    ['#44337a', '#702459', '#c05621', '#dd6b20', '#ed8936'].forEach((c, i) => { sky += rect(-5, 30 + i * 20, 210, 21, c, 0, 'opacity="0.7"'); });
    const hz = 130;
    let shine = '';
    for (let i = 0; i < 5; i++) {
      const w = 24 - i * 3.5 + 5 * wave(p, 2, i / 5);
      shine += rect(70 - w, hz + 6 + i * 9, w * 2, 3, '#fbd38d', 1.5, 'opacity="0.85"');
    }
    let birds = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      const x = -20 + u * 240;
      const y = 62 + i * 16 + Math.sin(TAU * u) * 4;
      const f = 3.5 * wave(p, 8, i / 3);
      birds += line(`M${x - 7} ${y - f} q3.5 -2.5 7 ${f} q3.5 -2.5 7 ${-f}`, '#1a202c', 2.2);
    }
    const glow = 0.25 + 0.06 * wave(p, 1);
    return sky + op(circle(70, hz, 54, '#fbd38d'), glow) + circle(70, hz, 36, '#f6ad55') + circle(70, hz, 28, '#fbd38d', 'opacity="0.5"') +
      rect(-5, hz, 210, 80, '#2c5282') + shine + birds + path('M96 210 Q118 170 210 166 V210 Z', '#c4a46b') +
      bloup(o) + path(`M${o.cx - 44} ${o.base} Q${o.cx - 50} ${o.base - 50} ${o.cx} ${o.base - o.h} L${o.cx - 22} ${o.base - 44} Z`, '#f6ad55', 'opacity="0.35"');
  }),

  // Asleep: night. Breathing slowly, nightcap, nose bubble growing and shrinking, z's.
  asleep: mood(4, (p) => {
    const b = wave(p, 1);
    const o = { w: 64 - 2 * b, h: 112 + 5 * b, eyes: ['closed'], mouth: ['o', { open: 0.35 }], blushO: 0.35 };
    const [mx, my] = pt(o, 0.24, 0.36);
    const [tx, ty] = pt(o, 0, 0.88);
    const cap = path(`M${tx - 28} ${ty + 6} Q${tx - 18} ${ty - 30} ${tx + 6} ${ty - 30} Q${tx + 34} ${ty - 24} ${tx + 44} ${ty + 4 + 3 * b} Q${tx + 16} ${ty - 12} ${tx + 28} ${ty + 6} Z`, '#4c51bf') +
      rect(tx - 30, ty, 60, 10, '#a3bffa', 5) + circle(tx + 44, ty + 6 + 3 * b, 6, '#f7fafc');
    return veil('#05070c', 0.25) + moon(30, 30, 12, '#fefcbf', '#141925') + twinkles(p, { n: 5, seed: 101, area: { x0: 50, x1: 130, y0: 10, y1: 50 }, size: 3 }) +
      shadow(100, 58) + bloup(o) + cap + circle(mx + 8, my - 2, 4 + 5 * (0.5 + 0.5 * b), '#bee3f8', 'opacity="0.7"') + zzz(p, 150, 70);
  }),

  // Yawn: morning wake-up. A big stretch, a huge yawn with a tear, then blinking awake.
  yawn: mood(4, (p) => {
    const st = ease(seg(p, 0.12, 0.38)) - ease(seg(p, 0.55, 0.75));
    const y = ease(seg(p, 0.15, 0.4)) - ease(seg(p, 0.52, 0.65));
    const o = { w: 62 - 8 * st, h: 112 + 26 * st, eyes: y > 0.1 ? ['closed'] : ['half', { lid: 0.55 - 0.3 * seg(p, 0.7, 0.85) + 0.3 * seg(p, 0.92, 1), blink: bump(p, 0.82, 0.88) }],
      mouth: ['yawn', { open: y }], mw: 15 };
    // arms grow out from behind the body while stretching
    const [b1x, b1y] = pt(o, -0.3, 0.45);
    const [b2x, b2y] = pt(o, 0.3, 0.45);
    const [t1x, t1y] = pt(o, -0.75, 1.15);
    const [t2x, t2y] = pt(o, 0.75, 1.15);
    const arms = arm(o, -1, lerp(b1x, t1x - 10, st), lerp(b1y, t1y - 8, st), TEAL, 0.6) + arm(o, 1, lerp(b2x, t2x + 10, st), lerp(b2y, t2y - 8, st), TEAL, 0.6);
    const [ex, ey] = pt(o, 0.32, 0.5);
    return sun(186, 168, 26, 0, '#f6c945', 12) + rect(140, 166, 80, 60, BG) + shadow(100, 56) + arms +
      bloup(o) + op(drop(ex + 10, ey + 2, 6, '#90cdf4'), y);
  }),

  // Coffee: weekday morning. Sleepy, a sip from the steaming mug, eyes snap open.
  coffee: mood(3, (p) => {
    const sip = ease(seg(p, 0.1, 0.25)) - ease(seg(p, 0.45, 0.6));
    const awake = ease(seg(p, 0.45, 0.55)) - ease(seg(p, 0.75, 0.98));
    const o = { w: 60, h: 112 + 8 * awake, eyes: sip > 0.5 ? ['closed'] : awake > 0.3 ? ['wide', { pupil: 0.6 }] : ['half', { lid: 0.55 }],
      mouth: sip > 0.5 ? ['pout'] : awake > 0.3 ? ['grin', { open: 0.7 }] : ['flat'], blushO: 0.3 + 0.3 * awake };
    const [mx, my] = pt(o, 0.2, 0.3);
    const x = lerp(152, mx + 14, sip);
    const y = lerp(168, my + 18, sip);
    return shadow(100, 56) + bloup(o) + arm(o, 1, x - 10, y - 12) + g(mug(0, 0, 1), `translate(${x} ${y}) rotate(${-30 * sip})`) +
      op(steam(p, x, y - 28, { n: 3, k: 2 }), 1 - sip) + op(burst(100, 50, 50, 62, 8, '#f6c945', 2.5), bump(p, 0.48, 0.7));
  }),

  // Santa: December. Santa hat with a swinging pompom, a gift, twinkling string lights, snow.
  santa: mood(3, (p) => {
    const b = hop(p, 2);
    const o = { cx: 88, base: 178 - 6 * b, w: 58, h: 112 + 4 * b, eyes: ['happy'], mouth: ['grin', { open: 0.8 }], blushCol: '#f56565', blushO: 0.7 };
    const [tx, ty] = pt(o, 0.05, 0.88);
    let lights = '';
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * 23;
      const y = 14 + Math.sin((i / 8) * Math.PI) * 10;
      const on = (Math.floor(p * 6) + i) % 2 === 0;
      lights += circle(x, y + 5, 4, ['#f56565', '#48bb78', '#f6c945'][i % 3], on ? '' : 'opacity="0.3"');
    }
    return line('M0 12 Q100 34 210 12', '#2f855a', 2) + lights + snow(p, { n: 10, seed: 111, area: { y0: 30 } }) + shadow(88, 50) + bloup(o) +
      santaHat(tx, ty, 1, wave(p, 2)) + g(gift(0, 0, 1, '#e53e3e', '#f6c945'), `translate(160 ${182 - 6 * hop(fract(p + 0.25), 2)})`);
  }),

  // Pumpkin: Halloween. Holding a flickering jack-o'-lantern, bats around, a sudden "boo!".
  pumpkin: mood(3, (p) => {
    const boo = bump(p, 0.5, 0.75);
    const o = { w: 58 + 4 * boo, h: 110 + 12 * boo, eyes: boo > 0.3 ? ['wide', { pupil: 0.4 }] : ['half', { lid: 0.35 }], brows: ['angry'],
      mouth: boo > 0.3 ? ['scream', { open: boo }] : ['smirk'], blush: false };
    const flick = 0.5 + 0.5 * wave(p, 9);
    const b1 = [40 + 22 * wave(p, 1), 40 + 10 * wave(p, 2)];
    const b2 = [160 - 18 * wave(p, 1, 0.3), 60 + 10 * wave(p, 2, 0.3)];
    const ah = boo * 26;
    return veil('#44337a', 0.6) + moon(170, 26, 12, '#fefcbf', '#2f2a57') + bat(b1[0], b1[1], 1.3, wave(p, 6), '#0d0a14') + bat(b2[0], b2[1], 1.1, wave(p, 6, 0.4), '#0d0a14') +
      shadow(100, 56) + arm(o, -1, 40, 120 - ah) + arm(o, 1, 160, 120 - ah) + bloup(o) +
      op(circle(100, 160, 30, '#f6ad55'), 0.15 + 0.15 * flick) + pumpkin(100, 186, 1, flick);
  }),

  // Party: a birthday. Party hat, cake with a flickering candle, balloon, confetti, bouncing.
  party: mood(3, (p) => {
    const b = hop(p, 3);
    const o = { cx: 94, base: 178 - 8 * b, w: 56, h: 112 + 4 * b, eyes: ['happy'], mouth: ['grin', { open: 0.9 }] };
    const [tx, ty] = pt(o, 0.08, 0.93);
    const by = 40 + 4 * wave(p, 1);
    return line(`M24 ${by + 22} q6 30 -2 60 q-6 30 2 60`, '#e2e8f0', 1.2) + ellipse(24, by, 15, 19, '#f56565') + path(`M21 ${by + 18} h6 l-3 5 Z`, '#f56565') +
      ellipse(19, by - 7, 4, 6, '#ffffff', 'opacity="0.4"') + shadow(94, 50) + bloup(o) + partyHat(tx, ty, 0.9, 10 + 6 * wave(p, 3)) +
      cake(162, 184, 1, 0.5 + 0.5 * wave(p, 7)) + confetti(p, { n: 20, seed: 121 });
  }),

  // New Year: fireworks bursting in the sky, Bloup looking up in awe, blowing a party horn.
  new_year: mood(3, (p) => {
    const horn = 0.5 - 0.5 * cwave(p, 2);
    const o = { cx: 92, w: 58, h: 112, eyes: ['open', { look: [1, -4], scale: 1.1 }], brows: ['up', { lift: 2 }], mouth: ['o', { open: 0.6 }], mw: 9 };
    const [mx, my] = pt(o, 0.05, 0.31);
    const len = 8 + 30 * horn;
    let hd = `M${mx + 4} ${my + 2} h${len * 1.3}`;
    if (horn < 0.95) hd += ` a${8 * (1 - horn) + 2} ${8 * (1 - horn) + 2} 0 1 1 0 ${-(16 * (1 - horn) + 4)}`;
    const fw = (ph, x, y, r, c) => firework(x, y, r, seg(fract(p + ph), 0, 0.5), c, 12);
    return veil('#05070c', 0.3) + fw(0, 50, 46, 30, '#f6c945') + fw(0.33, 150, 34, 26, '#fbb6ce') + fw(0.66, 104, 22, 22, '#90cdf4') +
      shadow(92, 52) + bloup(o) + line(hd, '#ed64a6', 7) + path(`M${mx} ${my - 5} l9 3 l0 8 l-9 3 Z`, '#f6c945') +
      confetti(p, { n: 8, seed: 131, area: { y0: 60 } });
  }),

  // Prankster: April Fools'. A paper fish stuck on its side, a sly wink, giggling.
  prankster: mood(3, (p) => {
    const giggle = bump(p, 0.35, 0.8);
    const j = giggle * 2 * wave(p, 12);
    const o = { cx: 96 + j, base: 178 - 3 * giggle * hop(p, 6), w: 60, h: 114, eyeL: ['happy'], eyeR: ['open', { look: [-2, 0] }],
      mouth: giggle > 0.3 ? ['tongue', { open: 1 }] : ['smirk'], mw: 13, blushO: 0.6 };
    const [fx, fy] = pt(o, -0.92, 0.45);
    return shadow(96, 54) + bloup(o) + g(paperFish(0, 0, -70 + 10 * wave(p, 2)), `translate(${fx + 2} ${fy}) scale(1.9)`) +
      twinkles(p, { n: 3, seed: 141, k: 2, area: { x0: 140, x1: 190, y0: 30, y1: 90 }, col: '#f6c945', size: 6 });
  }),

  // Lazy: Sunday afternoon. Lying in a hammock swinging slowly, an arm dangling, eyes half shut.
  lazy: mood(3, (p) => {
    const sw = 8 * wave(p, 1);
    const o = { cx: 100 + sw * 0.6, base: 156, w: 60, h: 58, rot: -8 + 2 * wave(p, 1), er: 8, mw: 9, eyeV: 0.6, eyes: ['half', { lid: 0.65 }], mouth: ['smile'], blushO: 0.35 };
    const [hx, hy] = pt(o, 0.6, 0.1);
    const back = path(`M22 100 Q${100 + sw} 176 178 100 Q${100 + sw} 150 22 100 Z`, '#c05621');
    const front = path(`M22 100 Q${100 + sw} 200 178 100 Q${100 + sw} 184 22 100 Z`, '#ed8936') + line(`M22 100 Q${100 + sw} 200 178 100`, '#c05621', 2.5);
    return rect(12, 58, 7, 128, '#975a16', 2) + rect(181, 58, 7, 128, '#975a16', 2) + line('M16 62 L22 100 M184 62 L178 100', '#e2e8f0', 1.5) +
      shadow(100, 60, 0.25, 188) + back + bloup(o) + line(`M${hx} ${hy + 10} q4 16 ${2 + 4 * wave(p, 1, 0.2)} 30`, TEAL, 10) + front +
      sun(30, 26, 10, p * TAU / 10, '#f6e05e');
  }),

  // Hello: someone arrives in front of the tablet. Big wave of a pseudopod, beaming smile.
  hello: mood(3, (p) => {
    const b = hop(p, 2);
    const o = { base: 178 - 4 * b, w: 60, h: 116 + 3 * b, eyes: ['open', { blink: bump(p, 0.7, 0.78) }], mouth: ['grin', { open: 0.9 }], blushO: 0.7 };
    const [sx, sy] = pt(o, 0.85, 0.5);
    const a = (-20 + 28 * wave(p, 3)) * Math.PI / 180;
    const hx = sx + 18 + Math.sin(a) * 30;
    const hy = sy - 44 + (1 - Math.cos(a)) * 10;
    return shadow(100, 56) + bloup(o) + line(`M${sx - 8} ${sy} Q${sx + 18} ${sy - 10} ${hx} ${hy}`, TEAL, 12) + circle(hx, hy, 8, TEAL) +
      op(line(`M${hx + 12} ${hy - 10} l6 -4 M${hx + 14} ${hy} l7 0 M${hx + 12} ${hy + 10} l6 4`, '#e2e8f0', 2), 0.5 + 0.5 * wave(p, 6)) +
      twinkles(p, { n: 3, seed: 151, area: { x0: 20, x1: 70, y0: 30, y1: 90 }, col: '#f6c945' });
  }),

  // Bored: nobody all day. Flattened on the floor, watching a fly go round, a long sigh.
  bored: mood(4, (p) => {
    const sigh = bump(p, 0.55, 0.85);
    const fx = 100 + 50 * wave(p, 1);
    const fy = 62 + 16 * wave(p, 2);
    const o = { w: 76 + 4 * sigh, h: 70 - 8 * sigh, eyeV: 0.55, er: 8, mw: 9, eyes: ['half', { lid: 0.55, look: [(fx - 100) / 14, -2] }], mouth: ['flat'], blushO: 0.25 };
    const [mx, my] = pt(o, 0.15, 0.36);
    const u = seg(p, 0.6, 0.9);
    return shadow(100, 72) + bloup(o) + g(fly(0, 0, p), `translate(${fx} ${fy}) scale(1.7)`) + line(`M${fx - 4} ${fy + 4} q-6 4 -12 0`, '#a0aec0', 1, 'stroke-dasharray="2 3" opacity="0.6"') +
      op(puff(mx + 14 + u * 16, my - 2 - u * 6, 3 + u * 4, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7);
  }),

  // Content: nothing to report. Gentle bounce, a blink, a little sparkle.
  content: mood(3, (p) => {
    const b = hop(p, 2);
    const o = { base: 178 - 10 * b, w: 62 * (1.04 - 0.07 * b), h: 120 * (0.96 + 0.07 * b), eyes: ['open', { blink: bump(p, 0.62, 0.7) }], mouth: ['smile'] };
    return shadow(100, 55 - 8 * b) + bloup(o) + twinkles(p, { n: 3, seed: 161, area: { x0: 140, x1: 185, y0: 30, y1: 80 }, col: '#fefcbf', size: 5 });
  }),
};

export default { id: 'bloup', name: { fr: 'Bloup', en: 'Bloup' }, bg: BG, moods };
