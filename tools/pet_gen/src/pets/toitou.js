// Toitou: the house itself (2026-12-17 mock-up). Windows are the eyes, the door
// sits under the mouth, the chimney smokes. It feels what happens at home: the
// roof lifts like a hat, the blinds drop like eyelids, the door flaps.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, flake, drop, bolt, puff, cloud, bubble,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  pumpkin, bat, gift, swimRing, thermometer, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#1b2433';
const WALL = '#f6ad55';
const ROOF = '#e53e3e';
const ROOF_D = '#c53030';
const CHIM = '#9b2c2c';
const WIN = '#fefcbf';
const WIN_OFF = '#2d3748';
const FRAME = '#975a16';
const DOOR = '#975a16';
const KNOB = '#fbd38d';
const SMOKE = '#cbd5e0';
const BLIND = '#e2e8f0';
const SHUTTER = '#2f855a';
const DOOR_D = 'M88 178 v-22 a12 12 0 0 1 24 0 v22 Z';

// Bounce helper: 0 on the ground, 1 at the top, k hops per loop.
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));

// Mix of two #rrggbb colours.
function mix(a, b, u) {
  const k = clamp(u);
  const ch = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  let s = '#';
  for (let i = 0; i < 3; i++) s += Math.round(lerp(ch(a, i), ch(b, i), k)).toString(16).padStart(2, '0');
  return s;
}

function shadow(cx = 100, rx = 58, o = 0.35, y = 182) {
  return ellipse(cx, y, rx, 7, '#000000', `opacity="${o}"`);
}

// ---------- the house ----------

// Roller blind over a window (x = window left), amount 0..1 from the top.
function blind(x, b) {
  if (b <= 0.01) return '';
  const h = 23 * clamp(b);
  let slats = '';
  for (let y = 112; y < 107.5 + h - 2; y += 5) slats += line(`M${x + 3} ${y} h22`, '#a0aec0', 1);
  return rect(x + 1.5, 107.5, 25, h, BLIND, 3) + slats + rect(x + 1.5, 105.5 + h, 25, 3, '#a0aec0', 1.5);
}

// The door, hinged on its left edge; open 0..1. `inside` is drawn in the doorway.
function door(open, inside = '') {
  const leaf = path(DOOR_D, DOOR) + circle(107, 167, 2, KNOB);
  if (open <= 0.01) return leaf;
  return path(DOOR_D, '#1a202c') + inside + g(leaf, `translate(88 0) scale(${1 - 0.85 * clamp(open)} 1) translate(-88 0)`);
}

// Full Toitou. o: dx, dy, rot, sx, sy (whole house, pivot at the base centre);
// roofLift, roofDrop, roofTilt; win [left, right] colours; blinds [l, r];
// eyes / eyeL / eyeR / mouth / brows = [type, opts]; door 0..1, doorIn;
// layers: back (behind the chimney, roof frame), chimTop, roofDeco, wallDeco, front.
function house(o = {}) {
  const [wl, wr] = o.win ?? [WIN, WIN];
  const ecol = o.eyeCol ?? DARK;
  const er = o.er ?? 6;
  let s = rect(52, 96, 96, 82, o.wall ?? WALL, 8) + (o.wallDeco ?? '');
  s += rect(64, 106, 28, 26, wl, 5, `stroke="${FRAME}" stroke-width="3"`) + rect(108, 106, 28, 26, wr, 5, `stroke="${FRAME}" stroke-width="3"`);
  if (o.eyeL) {
    s += eyes(78, 78, 119, o.eyeL[0], { r: er, col: ecol, skin: wl, ...(o.eyeL[1] ?? {}) });
    s += eyes(122, 122, 119, o.eyeR[0], { r: er, col: ecol, skin: wr, ...(o.eyeR[1] ?? {}) });
  } else if (o.eyes !== false) {
    const [et, eo = {}] = o.eyes ?? ['open'];
    s += eyes(78, 122, 119, et, { r: er, col: ecol, skin: wl, ...eo });
  }
  if (o.eyesOver) s += o.eyesOver;
  const [bl, br] = o.blinds ?? [0, 0];
  s += blind(64, bl) + blind(108, br);
  if (o.brows) s += brows(78, 122, 119, o.brows[0], { r: er, ...(o.brows[1] ?? {}) });
  if (o.mouth !== false) {
    const [mt, mo = {}] = o.mouth ?? ['smile'];
    s += mouth(100, 141, o.mw ?? 9, mt, mo);
  }
  s += door(o.door ?? 0, o.doorIn ?? '');
  const lift = o.roofLift ?? 0;
  const drop = o.roofDrop ?? 0;
  const roof = (o.back ?? '') + rect(125, 52, 16, 32, o.chim ?? CHIM) + (o.chimTop ?? '') +
    path('M38 102 L100 44 L162 102 Z', o.roof ?? ROOF, `stroke="${o.roofD ?? ROOF_D}" stroke-width="4" stroke-linejoin="round"`) + (o.roofDeco ?? '');
  s += g(roof, `translate(0 ${drop - lift}) rotate(${o.roofTilt ?? 0} 100 102)`);
  s += o.front ?? '';
  const { dx = 0, dy = 0, rot = 0, sx = 1, sy = 1 } = o;
  return g(s, `translate(${100 + dx} ${178 + dy}) rotate(${rot}) scale(${sx} ${sy}) translate(-100 -178)`);
}

// Chimney smoke, in house coordinates (top of the chimney at (133, 50)).
function smoke(p, { k = 1, n = 3, x = 133, y = 48, col = SMOKE, drift = 8, rise = 38, r = 7, wob = 3 } = {}) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = fract(p * k + i / n);
    const o = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
    s += op(circle(x + drift * u + wob * Math.sin(TAU * u + i), y - rise * u, r * (0.6 + 0.7 * u), col), o);
  }
  return s;
}

// ---------- props only Toitou uses ----------

function snowCap() {
  return path('M100 41 L137 77 Q130 72 125 80 Q119 71 111 77 Q104 69 96 77 Q88 71 82 79 Q76 72 63 77 Z', '#f7fafc');
}

function icicles(p, drip = true) {
  let s = '';
  const xs = [44, 58, 74, 92, 108, 126, 142, 156];
  xs.forEach((x, i) => {
    const l = 7 + 6 * rnd(i, 21);
    s += path(`M${x - 3} 102 l3 ${l} l3 ${-l} Z`, '#ebf8ff');
    if (drip) {
      const u = fract(p + rnd(i, 22));
      if (u > 0.6) s += op(circle(x, 102 + l + (u - 0.6) * 60, 1.4, '#bee3f8'), 1 - (u - 0.6) / 0.4);
    }
  });
  return s;
}

function flowers(x, y, sway, cols = ['#f687b3', '#f6e05e', '#90cdf4']) {
  let s = '';
  for (let i = 0; i < 3; i++) {
    const fx = x + (i - 1) * 8;
    const tx = fx + sway * (3 + i);
    const ty = y - 14 - (i % 2) * 5;
    s += line(`M${fx} ${y} Q${fx} ${y - 8} ${tx} ${ty}`, '#48bb78', 1.8) + circle(tx, ty, 3.4, cols[i % cols.length]) + circle(tx, ty, 1.3, '#fefcbf');
  }
  return s;
}

function battery(x, y, level, col) {
  return rect(x - 16, y - 8, 32, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 16, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (level ? rect(x - 13, y - 5, 7 * level, 10, col, 1.5) : '');
}

function bell(x, y, rot) {
  return g(path('M-10 5 Q-10 -12 0 -12 Q10 -12 10 5 L13 9 H-13 Z', '#f6c945') + circle(0, -14, 2.6, '#f6c945') + circle(0, 11, 3, '#d69e2e'),
    `translate(${x} ${y}) rotate(${rot} 0 -14)`);
}

function plane(x, y) {
  return path(`M${x - 14} ${y} q14 -4 26 0 q-12 4 -26 0 Z`, '#e2e8f0') + path(`M${x - 2} ${y} l-6 -9 h4 l8 9 Z M${x - 2} ${y} l-6 8 h4 l8 -8 Z`, '#cbd5e0') +
    path(`M${x - 13} ${y} l-3 -6 h3 l4 6 Z`, '#cbd5e0');
}

function palm(x, y, s) { // trunk base (x, y)
  return line(`M${x} ${y} q${2 * s} ${-10 * s} ${-1 * s} ${-20 * s}`, '#975a16', 2.4 * s) +
    path(`M${x - s} ${y - 20 * s} q${-9 * s} ${-3 * s} ${-12 * s} ${4 * s} q${6 * s} ${-6 * s} ${12 * s} ${-4 * s} Z M${x - s} ${y - 20 * s} q${9 * s} ${-4 * s} ${12 * s} ${3 * s} q${-6 * s} ${-6 * s} ${-12 * s} ${-3 * s} Z M${x - s} ${y - 20 * s} q${-2 * s} ${-9 * s} ${5 * s} ${-10 * s} q${-6 * s} ${4 * s} ${-5 * s} ${10 * s} Z`, '#48bb78');
}

function penguinBird(x, y, step) { // feet at (x, y)
  return g(ellipse(0, -14, 9, 14, '#2d3748') + ellipse(1, -12, 6, 10, '#f7fafc') + circle(-2, -20, 1.4, DARK) + circle(3, -20, 1.4, DARK) +
    path('M0 -17 l3 1.5 l-3 1.5 Z', '#f6ad55') + ellipse(-4, 0, 4, 1.6, '#f6ad55') + ellipse(5, 0, 4, 1.6, '#f6ad55') +
    path('M-8 -16 q-5 6 -2 12 Z M9 -16 q5 6 2 12 Z', '#1a202c'), `translate(${x} ${y}) rotate(${step})`);
}

function tumbleweed(x, y, rot) {
  let d = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    d += `M${Math.cos(a) * 10} ${Math.sin(a) * 10} Q${Math.cos(a + 1.6) * 4} ${Math.sin(a + 1.6) * 4} ${Math.cos(a + 2.6) * 10} ${Math.sin(a + 2.6) * 10} `;
  }
  return g(circle(0, 0, 10, 'none', 'stroke="#b7791f" stroke-width="1.6"') + line(d, '#d69e2e', 1.4), `translate(${x} ${y}) rotate(${rot})`);
}

function walker(x, y, step) { // passer-by silhouette, feet at (x, y)
  const a = 18 * step;
  return circle(x, y - 44, 6, '#4a5568') + rect(x - 6, y - 37, 12, 20, '#4a5568', 4) +
    g(rect(-2.5, 0, 5, 18, '#4a5568', 2), `translate(${x - 2} ${y - 19}) rotate(${a})`) +
    g(rect(-2.5, 0, 5, 18, '#4a5568', 2), `translate(${x + 2} ${y - 19}) rotate(${-a})`);
}

function aerial(rot) { // TV aerial on the roof ridge
  return g(line('M0 0 V-26', '#a0aec0', 2.2) + line('M-12 -24 H12 M-9 -18 H9 M-6 -12 H6', '#a0aec0', 2) + circle(0, -27, 2, '#f56565'),
    `translate(100 46) rotate(${rot})`);
}

function santaLegs(k) { // out of the chimney top, kicking
  const leg = (x, a) => g(rect(-4, -22, 8, 22, '#e53e3e', 3) + rect(-5, -27, 10, 7, DARK, 2) + rect(-5, -27, 15, 5, DARK, 2.5),
    `translate(${x} 52) rotate(${a})`);
  return leg(129, -8 + 14 * k) + leg(137, 8 - 14 * k) + rect(122, 48, 22, 7, '#f7fafc', 3.5);
}

function ghost(x, y, o) {
  return op(path(`M${x - 11} ${y + 12} V${y} a11 11 0 0 1 22 0 V${y + 12} l-4 -3 l-3.5 3 l-3.5 -3 l-3.5 3 l-3.5 -3 Z`, '#f7fafc') +
    circle(x - 4, y - 1, 2, DARK) + circle(x + 4, y - 1, 2, DARK) + ellipse(x, y + 5, 2.2, 3, DARK), o);
}

function balloon(ax, ay, x, y, col) { // string from anchor (ax, ay) to balloon (x, y)
  return line(`M${ax} ${ay} Q${(ax + x) / 2 + 6} ${(ay + y) / 2} ${x} ${y + 14}`, '#e2e8f0', 1) +
    ellipse(x, y, 11, 13.5, col) + path(`M${x - 2.5} ${y + 15} h5 l-2.5 -3 Z`, col) + ellipse(x - 4, y - 5, 2.5, 4, '#ffffff', 'opacity="0.45"');
}

function bunting(x0, y0, x1, y1, n, cols) {
  let s = line(`M${x0} ${y0} L${x1} ${y1}`, '#e2e8f0', 1);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const x = lerp(x0, x1, u);
    const y = lerp(y0, y1, u);
    s += path(`M${x - 4} ${y} h8 l-4 8 Z`, cols[i % cols.length]);
  }
  return s;
}

function glove(x, y) { // boxing glove pointing right, centre (x, y)
  return rect(x - 13, y - 6, 6, 12, '#f7fafc', 2) + ellipse(x, y, 9, 10, '#e53e3e') + ellipse(x + 1, y - 7, 6, 4, '#e53e3e') +
    ellipse(x + 3, y - 3, 3, 2, '#ffffff', 'opacity="0.4"');
}

function spring(x0, x1, y) {
  let d = `M${x0} ${y}`;
  const n = 8;
  for (let i = 1; i <= n; i++) d += ` L${lerp(x0, x1, i / n)} ${y + (i % 2 ? -5 : 5)}`;
  return line(d, '#a0aec0', 1.8);
}

function dndSign(rot) { // hangs from the door knob (107, 167)
  return g(line('M0 0 l-5 7 M0 0 l5 7', '#e2e8f0', 1) + rect(-9, 7, 18, 22, '#f7fafc', 3) + circle(0, 18, 6.5, '#e53e3e') + rect(-4, 16.8, 8, 2.4, '#ffffff', 1),
    `translate(107 167) rotate(${rot})`);
}

function cookie(x, y, bites) {
  let s = circle(x, y, 8, '#d69e2e') + circle(x - 3, y - 2, 1.3, '#5c3a1e') + circle(x + 2, y + 3, 1.3, '#5c3a1e') + circle(x + 3, y - 3, 1.1, '#5c3a1e');
  for (let i = 0; i < bites; i++) s += circle(x - 6 + i * 2, y - 6 + i * 5, 4, BG);
  return s;
}

function bird(x, y, flap) {
  const w = 4 * flap;
  return line(`M${x - 7} ${y - w} Q${x - 3} ${y - 2} ${x} ${y} Q${x + 3} ${y - 2} ${x + 7} ${y - w}`, '#2d3748', 1.6);
}

function tile(x, y, rot) {
  return rect(x - 4, y - 2.5, 8, 5, ROOF_D, 1, `transform="rotate(${rot} ${x} ${y})"`);
}

function leaf(x, y, rot, col) {
  return path(`M${x - 5} ${y} Q${x} ${y - 4} ${x + 5} ${y} Q${x} ${y + 4} ${x - 5} ${y} Z`, col, `transform="rotate(${rot} ${x} ${y})"`);
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open, a draught crosses the house. Fast shivers, snow cap and icicles, chattering teeth, frosted blue windows.
  shiver: mood(3, (p) => {
    let wind = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      wind += op(line(`M${-20 + u * 240} ${70 + i * 28} q8 -4 16 0 t16 0`, '#e2e8f0', 1.8), 0.6 * Math.sin(Math.PI * u));
    }
    let flakes = '';
    for (let i = 0; i < 10; i++) {
      const u = fract(p * 2 + rnd(i, 11));
      flakes += flake(-10 + u * 220, 20 + rnd(i, 12) * 150 + 6 * Math.sin(TAU * u), 2.5, '#e2f0fb', u * 6);
    }
    return shadow() + wind + house({
      dx: 1.4 * wave(p, 21), win: ['#bee3f8', '#bee3f8'], eyes: ['open', { look: [0, 1] }], brows: ['worried'],
      mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 12) }], roofDeco: snowCap() + icicles(p), back: smoke(p, { n: 2, r: 4 }),
    }) + flakes;
  }),

  // Sick: pale green walls, thermometer in the mouth, ice pack on the roof; the house inhales and sneezes, the door slams and the chimney coughs soot.
  sick: mood(3, (p) => {
    const pre = bump(p, 0.35, 0.56);
    const sn = bump(p, 0.55, 0.68);
    const soot = seg(p, 0.58, 1);
    const therm = sn > 0.2 ? '' : g(thermometer(0, 0, 0.5, 0.7 + 0.25 * bump(p, 0, 0.35), '#f56565'), 'translate(110 144) rotate(-60)');
    const cough = soot > 0 && soot < 1 ? op(puff(133 + soot * 24, 44 - soot * 26, 6 + soot * 6, '#4a5568'), 1 - soot) : '';
    return shadow() + house({
      rot: -3 * pre + 5 * sn, sy: 1 + 0.05 * pre - 0.06 * sn, wall: '#c9d89a', roof: '#c06060', roofD: '#9b4040', roofTilt: -3,
      door: 0.8 * sn, eyes: sn > 0.3 ? ['squint'] : ['half', { lid: 0.6 }], brows: ['worried'], mouth: sn > 0.3 ? ['o', { open: 1 }] : ['flat'],
      back: cough, roofDeco: ellipse(86, 60, 12, 5, '#90cdf4', 'transform="rotate(-40 86 60)"'), front: therm,
    });
  }),

  // Panic: smoke! The house runs left and right on little hops, black smoke pouring out, windows flashing red like an alarm, door banging.
  panic: mood(2, (p) => {
    const flash = wave(p, 4) > 0;
    return shadow(100 + 24 * wave(p, 1), 52) + house({
      dx: 24 * wave(p, 1), dy: -8 * hop(p, 4), rot: 7 * cwave(p, 1),
      win: flash ? ['#fc8181', WIN] : [WIN, '#fc8181'], eyes: ['wide', { look: [3 * cwave(p, 1), 0] }],
      mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 8) }], door: 0.5 + 0.5 * wave(p, 4),
      back: smoke(p, { k: 3, n: 5, col: '#4a5568', r: 9, rise: 46, drift: -12 }),
    }) + op(glyphBang(26, 26, 26, '#f56565'), flash ? 1 : 0) + op(glyphBang(174, 26, 26, '#f56565'), flash ? 0 : 1);
  }),

  // Tired: low battery. The blinds slide down like heavy eyelids, the lights dim, the roof sags; a jolt wakes it up, the blinds snap open.
  tired: mood(4, (p) => {
    const sag = ease(seg(p, 0, 0.72)) * (1 - ease(seg(p, 0.72, 0.78)));
    const jolt = bump(p, 0.72, 0.86);
    const w = mix(WIN, '#8a8455', sag);
    return shadow() + house({
      sy: 1 - 0.06 * sag + 0.03 * jolt, roofDrop: 6 * sag, win: [w, w], blinds: [0.78 * sag, 0.78 * sag],
      eyes: jolt > 0.1 ? ['wide', { pupil: 0.45 }] : ['open', { look: [0, 2 * sag] }], mouth: jolt > 0.1 ? ['o', { open: 0.7 }] : ['flat'],
      back: smoke(p, { n: 2, r: 4, rise: 20 }),
    }) + battery(170, 30, wave(p, 4) > 0 ? 1 : 0, '#f56565');
  }),

  // Impatient: the washing is done and nobody comes. The door taps like a foot, angry huffs from the chimney, eyes on the spinning clock.
  impatient: mood(3, (p) => {
    const tap = Math.max(0, wave(p, 6));
    return shadow() + house({
      dy: -1.5 * tap, door: 0.45 * tap, eyes: ['open', { look: [3, -2] }], brows: ['angry'], mouth: ['pout'],
      back: smoke(p, { k: 3, n: 3, col: '#a0aec0', r: 6, rise: 28, drift: 4 }),
      front: op(line('M84 176 l-8 -2 M84 170 l-8 -5', '#e2e8f0', 1.6), tap > 0.85 ? 1 : 0),
    }) + hourglassClock(172, 34, 13, p * 2);
  }),

  // Dance: the washing machine spins. The house rocks, the roof hops off like a hat on the beat, disco windows changing colour, notes.
  dance: mood(2, (p) => {
    const pal = ['#f687b3', '#90cdf4', '#9ae6b4', '#fefcbf'];
    const i = Math.floor(p * 8) % 4;
    let notes = '';
    for (let j = 0; j < 3; j++) {
      const u = fract(p + j / 3);
      notes += op(note(18 + j * 70 + 8 * Math.sin(TAU * u), 80 - u * 60, 10, pal[j]), Math.sin(Math.PI * u));
    }
    return shadow(100, 58 - 10 * hop(p, 4)) + house({
      dy: -10 * hop(p, 4), rot: 7 * wave(p, 2), roofLift: 10 * hop(p + 0.12, 4), win: [pal[i], pal[(i + 2) % 4]],
      eyes: ['happy'], mouth: ['grin', { open: 0.8 }], back: smoke(p, { k: 2, n: 3, col: pal[(i + 1) % 4], r: 5 }),
    }) + notes;
  }),

  // Soaked: hot-water anomaly. Gutters overflow in streams, a steaming geyser out of the chimney, wet dark walls, a puddle spreading.
  soaked: mood(3, (p) => {
    let geyser = '';
    for (let i = 0; i < 8; i++) {
      const u = fract(p * 2 + i / 8);
      geyser += circle(133 + (i % 2 ? 1 : -1) * u * 28, 48 - 42 * Math.sin(Math.PI * u) + u * 10, 2.4, '#90cdf4');
    }
    const streams = line('M42 104 V178 M158 104 V178', '#90cdf4', 3, `stroke-dasharray="8 6" stroke-dashoffset="${-p * 42}"`);
    const ring = fract(p * 2);
    return ellipse(100, 184, 74, 8, '#63b3ed', 'opacity="0.55"') + op(ellipse(48, 184, 6 + ring * 14, 2 + ring * 3, 'none', 'stroke="#bee3f8" stroke-width="1.2"'), 1 - ring) +
      house({
        wall: '#d98f45', eyes: ['closed'], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 2 }],
        back: geyser + steam(p, 133, 28, { n: 3, h: 18 }),
      }) + streams + sweat(p, 100, 104, { n: 2, k: 2, spread: 50, size: 6 });
  }),

  // Sweaty: upstairs is too hot. The roof glows red-hot, shutters thrown wide open, heat waves above, sweat drops, panting.
  sweaty: mood(3, (p) => {
    const heat = 0.5 + 0.5 * wave(p, 2);
    const fan = 0.75 + 0.25 * wave(p, 3);
    const shut = rect(64 - 15 * fan, 106, 14 * fan, 26, SHUTTER, 2) + rect(136, 106, 14 * fan, 26, SHUTTER, 2);
    let waves = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      waves += op(line(`M${70 + i * 30} ${40 - u * 30} q4 -4 0 -8 q-4 -4 0 -8`, '#fbd38d', 2), Math.sin(Math.PI * u) * 0.8);
    }
    return shadow() + house({
      roof: mix(ROOF, '#ff7b3d', heat), roofD: mix(ROOF_D, '#f6ad55', heat), wallDeco: shut,
      eyes: ['half', { lid: 0.45 }], mouth: ['tongue', { open: 0.4 + 0.6 * hop(p, 3) }], brows: ['worried'],
    }) + waves + sweat(p, 100, 110, { n: 3, k: 2, spread: 60, size: 6 }) + thermometer(178, 80, 0.9, 0.85 + 0.15 * heat);
  }),

  // Snack: the kitchen light at night. One window lit, the door ajar with fridge light spilling out, munching a cookie, glancing around.
  snack: mood(3, (p) => {
    const look = 3 * Math.tanh(3 * wave(p, 1));
    const eaten = seg(p, 0.1, 0.85);
    const bites = Math.floor(eaten * 3.999);
    const ck = p < 0.85 ? cookie(120, 150, bites) : op(cookie(120, 150, 0), seg(p, 0.9, 1));
    let crumbs = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 3 + i / 3);
      crumbs += op(circle(114 + i * 4, 152 + u * 26, 1.1, '#d69e2e'), 1 - u);
    }
    const glow = path('M88 178 L112 178 L132 192 L70 192 Z', '#fefcbf', 'opacity="0.35"');
    return veil('#05070d', 0.45) + moon(170, 30, 10, '#fefcbf', '#111622') + shadow() + glow + house({
      win: [WIN, WIN_OFF], eyeL: ['open', { look: [look, 0] }], eyeR: ['open', { look: [look, 0], col: '#a0aec0' }],
      mouth: ['chew', { open: 0.3 + 0.7 * hop(p, 6) }], door: 0.5, doorIn: rect(91, 152, 18, 26, '#fefcbf', 2, 'opacity="0.8"'),
      front: ck + crumbs,
    });
  }),

  // Out of breath: one stair climb too many. Leaning on the stairs, the roof heaving with each breath, big quick puffs, tongue out.
  out_of_breath: mood(3, (p) => {
    const heave = wave(p, 3);
    let steps = '';
    for (let i = 0; i < 4; i++) steps += rect(0, 178 - (i + 1) * 14, 34 - i * 8, 14, i % 2 ? '#4a5568' : '#55606f');
    return steps + shadow(108) + house({
      dx: 8, rot: 6, sy: 1 + 0.04 * heave, roofLift: 3 + 3 * heave, eyes: ['closed'], brows: ['worried'], mouth: ['tongue', { open: 1 }],
      back: smoke(p, { k: 3, n: 3, col: '#e2e8f0', r: 8, rise: 26, drift: 14 }),
    }) + sweat(p, 150, 80, { n: 1, k: 1, size: 6 });
  }),

  // Popcorn: TV night. The chimney pops popcorn like a machine, kernels raining into a bucket at the door, windows flickering TV blue.
  popcorn: mood(3, (p) => {
    const flick = 0.5 + 0.5 * wave(p, 9) * wave(p, 4);
    const w = mix('#90cdf4', '#ebf8ff', flick);
    let pops = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p * 2 + i / 6);
      const x = 133 + (rnd(i, 31) - 0.6) * 110 * u;
      const y = 48 - 120 * u + 220 * u * u;
      pops += op(kernel(x, y, 0.8), u < 0.9 ? 1 : (1 - u) / 0.1);
    }
    return shadow() + house({
      win: [w, w], eyes: ['open', { look: [2 * wave(p, 2), -2] }], mouth: ['o', { open: 0.6 }],
      front: popcornBucket(100, 190, 0.8),
    }) + pops;
  }),

  // Homesick: holiday mode, nobody home. Blinds half down, no smoke, a tear down the wall, a plane far away, dreaming of the family at the beach.
  homesick: mood(4, (p) => {
    const u = seg(p, 0.2, 0.9);
    const bx = 166;
    const dream = bubble(bx, 30, 20) + palm(bx - 4, 44, 0.9) + circle(bx + 10, 20, 4, '#f6c945') + ellipse(bx, 46, 14, 3, '#f6e05e');
    return shadow() + house({
      blinds: [0.55, 0.55], eyes: ['open', { look: [0, 2] }], brows: ['worried'], mouth: ['frown'],
      front: op(drop(72, 133 + u * 38, 5, '#90cdf4'), Math.sin(Math.PI * u)),
    }) + plane(-30 + 260 * p, 18 + 4 * wave(p, 1)) + dream;
  }),

  // Swimsuit: the pool is warm. Sitting in the water with a swim ring, bobbing, a snorkel on the chimney blowing bubbles.
  swimsuit: mood(3, (p) => {
    const bob = 3 * wave(p, 1);
    let bubbles = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      bubbles += op(circle(150 + 4 * Math.sin(TAU * u), 26 - u * 24, 2 + u * 2, 'none', 'stroke="#bee3f8" stroke-width="1.2"'), 1 - u);
    }
    let wv = 'M0 166';
    for (let x = 0; x <= 200; x += 10) wv += ` L${x} ${166 + 3 * Math.sin(TAU * (x / 50 + p))}`;
    wv += ' V200 H0 Z';
    const snorkel = line('M141 56 h6 V30', '#f6e05e', 4);
    return sun(30, 26, 10, p * TAU / 10) + house({
      dy: 10 + bob, rot: 2 * wave(p, 1, 0.25), eyes: ['happy'], mouth: ['smile'], chimTop: snorkel,
    }) + path(wv, '#4299e1', 'opacity="0.85"') + swimRing(100, 166 + bob, 1.35) + bubbles;
  }),

  // Penguin: pool frost protection on. Snow-covered roof, dripping icicles, frosted windows; the eyes follow a penguin waddling past.
  penguin: mood(3, (p) => {
    const px = -25 + 250 * p;
    const frost = path('M64 106 l8 0 l-8 8 Z M136 106 l-8 0 l8 8 Z M108 132 l7 0 l-7 -7 Z M92 132 l-7 0 l7 -7 Z', '#ffffff');
    const bu = fract(p * 2);
    return ellipse(100, 186, 96, 10, '#e2e8f0') + shadow() + house({
      dx: 0.5 * wave(p, 15), win: ['#e6f4ff', '#e6f4ff'], eyes: ['open', { look: [clamp((px - 100) / 25, -3, 3), 1] }],
      mouth: ['flat'], roofDeco: snowCap() + icicles(p), eyesOver: frost, back: smoke(p, { n: 2, r: 4, rise: 18 }),
      front: op(puff(100 - bu * 14, 146 - bu * 8, 3 + bu * 3, '#ebf8ff'), 0.7 * (1 - bu)),
    }) + penguinBird(px, 188, 9 * wave(p, 8));
  }),

  // Nauseous: pool pH out of range. Rocking like a boat on a swell, greenish walls, spiral window eyes, green bubbles out of the chimney.
  nauseous: mood(3, (p) => {
    let sea = 'M0 176';
    for (let x = 0; x <= 200; x += 10) sea += ` L${x} ${176 + 4 * Math.sin(TAU * (x / 70 - p))}`;
    sea += ' V200 H0 Z';
    let bub = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      bub += op(circle(133 + 6 * Math.sin(TAU * (u * 2 + i * 0.3)), 46 - u * 36, 2 + u * 3, 'none', 'stroke="#9ae6b4" stroke-width="1.6"'), 1 - u);
    }
    return house({
      rot: 8 * wave(p, 1), dy: 3 * wave(p, 2), wall: '#b9cc8c', roof: '#a35050', roofD: '#7b3a3a',
      eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['wavy', { k: p * TAU * 2 }], back: bub,
    }) + path(sea, '#2c5282', 'opacity="0.9"');
  }),

  // Worried: the pool pump failed. Darting window eyes, biting its lip, blinds trembling, a sweat drop down the wall, warning sign blinking by a stuttering gear.
  worried: mood(3, (p) => {
    const look = 3.5 * Math.tanh(4 * wave(p, 2));
    const u = seg(p, 0.1, 0.7);
    const st = Math.floor(p * 6) + ease(clamp(fract(p * 6) * 3));
    return gear(24, 158, 14, '#a0aec0', (st * TAU) / 8) + shadow() + house({
      rot: 1.5 * wave(p, 4), eyes: ['open', { look: [look, 0] }], brows: ['worried'], mouth: ['wavy', { k: 2 + wave(p, 4) }],
      blinds: [0.15 + 0.03 * wave(p, 10), 0.15 + 0.03 * wave(p, 10, 0.5)],
      front: op(drop(146, 100 + u * 40, 6, '#90cdf4'), Math.sin(Math.PI * u)),
    }) + line('M176 186 V140', '#a0aec0', 3) + op(warning(176, 128, 0.8), wave(p, 3) > 0 ? 1 : 0.35);
  }),

  // Curious: someone in the street. The house leans out to the right, roof cocked like a raised eyebrow, door ajar, a passer-by, a "?".
  curious: mood(3, (p) => {
    const lean = ease(seg(p, 0.05, 0.3)) * (1 - ease(seg(p, 0.75, 0.95)));
    const q = bump(p, 0.3, 0.7);
    return shadow(100 + 8 * lean) + house({
      dx: 8 * lean, rot: 9 * lean, roofTilt: 6 * lean, door: 0.3 * lean, eyes: ['open', { look: [3 * lean, 0] }],
      brows: ['up', { lift: 2 * lean }], mouth: ['o', { open: 0.3 + 0.3 * lean }], back: smoke(p, { n: 2, r: 5 }),
    }) + walker(230 - 280 * p, 188, wave(p, 6)) + op(g(glyphQuestion(0, 0, 20, '#f6c945'), `translate(150 18) scale(${0.6 + 0.4 * q})`), q);
  }),

  // Excited: the doorbell rings! Big jumps, the door flying open at each leap, star eyes, the bell swinging and the button ringing.
  excited: mood(2, (p) => {
    const b = hop(p, 2);
    return shadow(100, 58 - 14 * b) + house({
      dy: -22 * b, sy: 0.94 + 0.1 * b, sx: 1.04 - 0.06 * b, door: b, eyes: ['star', { rot: p * TAU }], mouth: ['grin', { open: 1 }],
      front: circle(122, 160, 3, '#f6c945') + op(burst(122, 160, 6, 10, 6, '#fefcbf', 1.4), wave(p, 8) > 0 ? 1 : 0),
      back: smoke(p, { k: 2, n: 3, r: 5, col: '#fefcbf' }),
    }) + bell(172, 34, 25 * wave(p, 4)) + twinkles(p, { n: 4, seed: 41, area: { x0: 10, x1: 60, y0: 20, y1: 90 }, col: '#f6c945' });
  }),

  // Sad: a missed call not seen yet. The roof droops, tears run down from both windows, the smoke sinks, a small rain cloud, a red badge.
  sad: mood(4, (p) => {
    let tears = '';
    [72, 128].forEach((x, i) => {
      const u = fract(p * 2 + i * 0.5);
      tears += op(drop(x, 133 + u * 42, 5, '#90cdf4'), 1 - u);
    });
    let sink = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      sink += op(circle(133 + 22 * u, 48 - 10 * u + 34 * u * u, 4 + 3 * u, '#718096'), Math.sin(Math.PI * u) * 0.8);
    }
    const badge = op(circle(26, 34, 9, '#e53e3e') + line('M24.5 30.5 l2 -2 v11', '#ffffff', 2), wave(p, 2) > -0.4 ? 1 : 0.4);
    return shadow() + house({
      sy: 0.97, roofDrop: 6, roofTilt: -3, eyes: ['open', { look: [0, 2] }], brows: ['worried'], mouth: ['frown'],
      back: sink, front: tears,
    }) + cloud(160, 18, 10, '#a0aec0') + rain(p, { n: 6, k: 2, area: { x0: 150, x1: 178, y0: 26, y1: 50 }, slant: 0 }) + badge;
  }),

  // Shush: do-not-disturb. Eyes closed behind half-drawn blinds, a "shh" mouth sending soft hush waves, the DND sign swinging on the knob.
  shush: mood(3, (p) => {
    let hush = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      hush += op(line(`M${112 + u * 26} ${136 - u * 6} q3 4 0 8 M${117 + u * 26} ${134 - u * 6} q4 6 0 12`, '#e2e8f0', 1.4), Math.sin(Math.PI * u) * 0.8);
    }
    return shadow() + house({
      blinds: [0.5, 0.5], eyes: ['closed'], mouth: ['o', { open: 0.25 }], back: smoke(p, { n: 2, r: 3.5, rise: 22 }),
      front: dndSign(10 * wave(p, 1)) + hush,
    });
  }),

  // Building: firmware update. Scaffolding, hard hat on the chimney, a crane lowering a new tile onto the roof, hammer sparks, a progress bar.
  building: mood(3, (p) => {
    const down = ease(seg(p, 0, 0.45)) * (1 - ease(seg(p, 0.55, 0.95)));
    const carry = p < 0.5 ? 1 : seg(p, 0.9, 1);
    const hy = 12 + 44 * down;
    let sparks = '';
    [0.2, 0.5, 0.8].forEach((t, i) => { sparks += op(burst(70 + i * 22, 80 - i * 6, 3, 8, 5, '#f6c945', 1.4), bump(p, t, t + 0.08)); });
    const scaffold = line('M24 186 V70 M44 186 V70 M20 100 H48 M20 140 H48 M24 100 L44 140 M24 140 L44 186', '#a0aec0', 2.2) + rect(18, 96, 32, 5, '#b7791f', 1);
    const crane = line(`M200 6 H126 M140 6 V${hy}`, '#f6c945', 2) + line(`M140 6 V${hy}`, '#2d3748', 1.2) + op(rect(134, hy, 12, 7, ROOF_D, 1.5), carry);
    const bar = rect(10, 8, 70, 9, '#2d3748', 4) + rect(12, 10, 66 * ease(p), 5, '#48bb78', 2.5);
    return scaffold + shadow() + house({
      eyes: ['open', { look: [2, -3] }], mouth: ['tongue', { open: 0.6 }], chimTop: hardHat(133, 54, 0.36),
    }) + crane + sparks + bar;
  }),

  // Lost: weak Wi-Fi. The TV aerial on the ridge swings searching, the house turns its head left and right, signal bars flickering, a "?".
  lost: mood(3, (p) => {
    const bars = Math.floor(1.5 + 1.5 * wave(p, 3));
    const q = bump(p, 0.15, 0.45);
    return shadow() + house({
      sx: 1 - 0.08 * Math.abs(wave(p, 1)), rot: 2 * wave(p, 1), eyes: ['open', { look: [3.5 * wave(p, 1), -1] }], brows: ['worried'],
      mouth: ['pout'], roofDeco: aerial(25 * wave(p, 1)), back: smoke(p, { n: 2, r: 4 }),
    }) + wifi(170, 44, 0.9, bars) + op(glyphQuestion(26, 20, 20, '#f6c945'), q);
  }),

  // Umbrella: it is raining. A big umbrella planted behind the ridge, rain all around, a gutter spout gushing happily, puddle rings.
  umbrella: mood(3, (p) => {
    let spout = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 3 + i / 5);
      spout += circle(40 - u * 14, 104 + u * u * 74, 2, '#90cdf4');
    }
    const ring = fract(p * 2);
    return rain(p, { n: 10, area: { x0: 0, x1: 34, y0: 0, y1: 190 } }) + rain(p, { n: 10, seed: 6, area: { x0: 168, x1: 200, y0: 0, y1: 190 } }) +
      op(ellipse(26, 186, 4 + ring * 14, 1.5 + ring * 3, 'none', 'stroke="#90cdf4" stroke-width="1.2"'), 1 - ring) + shadow() +
      house({
        rot: 1.5 * wave(p, 1), eyes: ['happy'], mouth: ['smile'], back: umbrella(100, 2, 1.5, '#4299e1', '#f6e05e', 4 * wave(p, 1)),
      }) + spout;
  }),

  // Beanie: frosty outside. A beanie pulled over the chimney, a scarf wrapped under the eaves, rosy cheeks, breath vapour, light snow.
  beanie: mood(3, (p) => {
    const u = fract(p * 2);
    return shadow() + house({
      rot: 2 * wave(p, 1), eyes: ['happy'], mouth: ['smile'], chimTop: beanie(133, 58, 0.38),
      wallDeco: blush(66, 134, 142, 6, '#f687b3', 0.7), front: scarf(100, 100, 50, 0.9, wave(p, 1)) +
        op(puff(86 - u * 18, 140 - u * 6, 3 + u * 4, '#ebf8ff'), 0.7 * Math.sin(Math.PI * u)),
    }) + snow(p, { n: 10, seed: 51 });
  }),

  // Sunglasses: sunny and hot. Shades across both windows with a sweeping glint, a slow cool nod, flowers swaying, the sun spinning.
  sunglasses: mood(3, (p) => {
    const gl = p > 0.3 && p < 0.6 ? (p - 0.3) / 0.3 : -1;
    const sw = wave(p, 1);
    return sun(28, 28, 11, (p * TAU) / 10) + shadow() + house({
      dy: -2 * hop(p, 2), rot: 1.5 * wave(p, 1), eyes: false, mouth: ['smirk'],
      eyesOver: sunglasses(100, 116, 1.7, gl),
    }) + flowers(28, 186, sw) + flowers(172, 186, -sw, ['#f6e05e', '#f687b3', '#9f7aea']);
  }),

  // Windswept: strong wind. The house leans into the gusts, smoke torn sideways, roof tiles and leaves flying off, the door flapping.
  windswept: mood(3, (p) => {
    const gust = 0.6 + 0.4 * wave(p, 2);
    let fly = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p * 2 + i / 6);
      const x = -10 + 220 * u;
      const y = 50 + i * 22 + 10 * Math.sin(TAU * (u + i * 0.2));
      fly += i % 2 ? tile(x, y, u * 720) : leaf(x, y, u * 540, ['#48bb78', '#ed8936', '#d69e2e'][i % 3]);
    }
    let streaks = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 3 + i / 4);
      streaks += op(line(`M${-20 + u * 240} ${30 + i * 40} h24`, '#e2e8f0', 1.4), 0.5 * Math.sin(Math.PI * u));
    }
    return streaks + shadow() + house({
      rot: 8 * gust, eyes: ['squint'], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 3 }], door: 0.5 + 0.5 * wave(p, 6),
      back: smoke(p, { k: 3, n: 4, drift: 60, rise: 6, r: 5 }),
    }) + fly;
  }),

  // Hiding: thunderstorm. The roof pulled down over the windows like a blanket, eyes peeking from under it, trembling, lightning flashes.
  hiding: mood(3, (p) => {
    const flash = bump(p, 0.5, 0.56) + 0.6 * bump(p, 0.6, 0.64);
    return veil('#05070d', 0.35) + rain(p, { n: 20, col: '#718096' }) + shadow() + house({
      dx: 0.8 * wave(p, 20), roofDrop: 18, eyes: ['open', { look: [2.5 * wave(p, 1), 5] }], mouth: ['wavy', { k: p * TAU * 4 }],
    }) + veil('#ffffff', 0.6 * flash) + op(bolt(168, 0, 50, '#f6e05e'), flash);
  }),

  // Sunset: the sun sinks behind the hill. Windows glowing orange with a moving shine, a long shadow, birds gliding across, a lazy smoke trail.
  sunset: mood(4, (p) => {
    let sky = '';
    ['#2c2a4a', '#553c6a', '#9b4f6a', '#dd6b4a'].forEach((c, i) => { sky += rect(-10, -10 + i * 40, 220, 42, c, 0, 'opacity="0.55"'); });
    const shine = 64 + 72 * fract(p);
    const sh = `<clipPath id="tws"><rect x="64" y="106" width="72" height="26"/></clipPath><g clip-path="url(#tws)">${path(`M${shine} 104 l6 0 l-10 30 l-6 0 Z`, '#ffffff', 'opacity="0.6"')}</g>`;
    let birds = '';
    for (let i = 0; i < 2; i++) birds += bird(-20 + 240 * fract(p + i * 0.5), 30 + i * 16, wave(p, 6, i * 0.3));
    return sky + circle(34, 150, 22 + 0.8 * wave(p, 2), '#f6ad55') + ellipse(100, 196, 140, 26, '#2d3748') +
      path('M100 182 L210 196 L210 210 L100 188 Z', '#000000', 'opacity="0.3"') + house({
        win: ['#fbd38d', '#fbd38d'], eyes: ['happy'], mouth: ['smile'], eyesOver: sh,
        back: smoke(p, { n: 3, drift: 30, rise: 30, r: 6, col: '#fbb6ce' }),
      }) + birds;
  }),

  // Asleep: night. Lights out, eyes closed, the roof rising and falling with slow breaths, the chimney puffing z's, moon and stars.
  asleep: mood(4, (p) => {
    return veil('#05070d', 0.5) + moon(165, 28, 12, '#fefcbf', '#0f141f') + twinkles(p, { n: 6, seed: 61, area: { x0: 10, x1: 130, y0: 8, y1: 40 } }) +
      shadow() + house({
        sy: 1 + 0.015 * wave(p, 1), roofLift: 2 + 2 * wave(p, 1), win: [WIN_OFF, WIN_OFF], eyes: ['closed'], eyeCol: '#a0aec0',
        mouth: ['o', { open: 0.2 + 0.15 * wave(p, 1) }],
      }) + zzz(p, 140, 44);
  }),

  // Yawn: morning. Blinds roll up, lights come on, the roof stretches up while the door opens wide with a huge yawn, then a blink.
  yawn: mood(4, (p) => {
    const up = ease(seg(p, 0.05, 0.25)) * (1 - ease(seg(p, 0.88, 1)));
    const yw = bump(p, 0.3, 0.7);
    const w = mix(WIN_OFF, WIN, up);
    return sun(176, 30, 10, p * TAU / 10) + shadow() + house({
      blinds: [0.8 * (1 - up), 0.8 * (1 - up)], win: [w, w], door: yw, roofLift: 8 * yw, sy: 1 + 0.06 * yw,
      eyes: yw > 0.3 ? ['closed'] : ['open', { blink: bump(p, 0.78, 0.84) }], mouth: ['yawn', { open: yw }],
      front: op(drop(92, 126 + yw * 4, 4, '#90cdf4'), yw > 0.6 ? yw : 0), back: smoke(p, { n: 2, r: 4 }),
    });
  }),

  // Coffee: weekday morning. A mug steams on the doorstep, its aroma ribbon floats into the windows; half-closed eyes pop open, the lights brighten.
  coffee: mood(3, (p) => {
    const awake = ease(seg(p, 0.45, 0.55)) * (1 - ease(seg(p, 0.85, 1)));
    const aroma = op(line('M160 150 C 160 130, 145 135, 140 124', '#d6bcfa', 2, `stroke-dasharray="4 4" stroke-dashoffset="${-p * 24}"`), bump(p, 0.1, 0.55));
    const w = mix('#c9c48a', WIN, awake);
    return shadow() + house({
      win: [w, w], eyes: ['half', { lid: 0.6 * (1 - awake) }], mouth: awake > 0.5 ? ['grin', { open: 0.6 }] : ['flat'],
      back: smoke(p, { n: 2, r: 4, col: '#d6bcfa' }),
    }) + mug(160, 186, 1.1) + steam(p, 160, 156) + aroma + op(burst(100, 119, 40, 48, 8, '#f6e05e', 2), bump(p, 0.5, 0.6));
  }),

  // Santa: December. Santa is stuck in the chimney, legs kicking; string lights twinkling along the roof, snow cap, snow falling, laughing.
  santa: mood(3, (p) => {
    let lights = '';
    const cols = ['#f56565', '#f6e05e', '#48bb78', '#4299e1'];
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const x = lerp(40, 160, u);
      const y = 104 - (1 - Math.abs(u * 2 - 1)) * 56;
      lights += op(circle(x, y + 3, 2.6, cols[i % 4]), 0.4 + 0.6 * (0.5 + 0.5 * wave(p, 3, i * 0.25)));
    }
    return shadow() + house({
      dy: -2 * hop(p, 4), eyes: ['open', { look: [1, -3] }], mouth: ['grin', { open: 0.7 + 0.3 * wave(p, 4) }],
      chimTop: santaLegs(wave(p, 4)), roofDeco: snowCap() + lights,
    }) + gift(166, 186, 0.6, '#48bb78') + snow(p, { n: 12, seed: 71 });
  }),

  // Pumpkin: Halloween. The house becomes a jack-o'-lantern: glowing triangle windows and jagged grin, witch-purple roof, bats around, a ghost out of the chimney.
  pumpkin: mood(3, (p) => {
    const glow = 0.75 + 0.25 * wave(p, 7) * wave(p, 3);
    const gc = mix('#f6ad55', '#fefcbf', glow);
    const tri = path('M70 128 L78 110 L86 128 Z M114 128 L122 110 L130 128 Z', gc);
    const jag = path('M84 138 L116 138 L112 148 L106 144 L100 150 L94 144 L88 148 Z', gc);
    let bats = '';
    for (let i = 0; i < 3; i++) {
      const a = TAU * (p + i / 3);
      bats += bat(133 + 40 * Math.cos(a), 36 + 12 * Math.sin(a), 0.6, wave(p, 8, i * 0.3));
    }
    const bo = bump(p, 0.35, 0.8);
    return veil('#2a1440', 0.45) + moon(28, 26, 11, '#fefcbf', '#1f1830') + shadow() + house({
      wall: '#ed8936', roof: '#553c9a', roofD: '#44337a', win: ['#2d1a0e', '#2d1a0e'], eyes: false, mouth: false,
      eyesOver: tri + jag, door: 0.3 * bo, back: ghost(133, 40 - 26 * seg(p, 0.35, 0.8), bo),
    }) + bats + pumpkin(172, 188, 0.6, glow);
  }),

  // Party: a birthday. Party hat on the chimney, bunting along the roof, balloons tied to the eaves tugging upward, confetti, bouncing.
  party: mood(3, (p) => {
    const b = hop(p, 3);
    const cols = ['#f56565', '#f6e05e', '#48bb78', '#4299e1', '#ed64a6'];
    const bunt = bunting(40, 102, 100, 48, 5, cols) + bunting(100, 48, 160, 102, 5, cols.slice(2).concat(cols.slice(0, 2)));
    const pal = ['#fbb6ce', '#fefcbf', '#c6f6d5'];
    const k = Math.floor(p * 6) % 3;
    const dy = -6 * b;
    return shadow(100, 58 - 6 * b) + balloon(40, 102 + dy, 20 + 4 * wave(p, 1), 46 + dy, '#f56565') + balloon(160, 102 + dy, 180 + 4 * wave(p, 1, 0.3), 42 + dy, '#4299e1') +
      house({
        dy, eyes: ['happy'], mouth: ['grin', { open: 0.9 }], win: [pal[k], pal[(k + 1) % 3]],
        chimTop: partyHat(133, 53, 0.55, 8 * wave(p, 3)), roofDeco: bunt,
      }) + confetti(p, { n: 18, seed: 81 });
  }),

  // New Year: rockets launched from the chimney burst into fireworks; the house looks up in awe, windows catching the colours.
  new_year: mood(3, (p) => {
    const cols = ['#f6e05e', '#f687b3', '#90cdf4'];
    const targets = [[50, 30], [160, 24], [100, 14]];
    let sky = '';
    let lookX = 0;
    let wc = WIN;
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      const [tx, ty] = targets[i];
      if (u < 0.35) {
        const v = u / 0.35;
        const x = lerp(133, tx, v);
        const y = lerp(44, ty, v);
        sky += line(`M${x} ${y} l${(133 - tx) * 0.08} 8`, '#fbd38d', 1.6) + circle(x, y, 1.8, '#ffffff');
      } else {
        const v = (u - 0.35) / 0.65;
        sky += firework(tx, ty, 26, v, cols[i]);
        if (v < 0.4) { lookX = (tx - 100) / 20; wc = mix(WIN, cols[i], 1 - v / 0.4); }
      }
    }
    return veil('#05070d', 0.45) + sky + shadow() + house({
      win: [wc, wc], eyes: ['open', { look: [clamp(lookX, -3, 3), -3] }], mouth: ['o', { open: 0.8 }],
    });
  }),

  // Prankster: April Fools'. The door bursts open and a boxing glove on a spring shoots out; the house winks and giggles.
  prankster: mood(3, (p) => {
    const ext = ease(seg(p, 0.25, 0.35)) * (1 - ease(seg(p, 0.65, 0.8)));
    const dr = ease(seg(p, 0.18, 0.25)) * (1 - ease(seg(p, 0.8, 0.88)));
    const gig = bump(p, 0.35, 0.75);
    const gx = 100 + 70 * ext;
    const out = ext > 0.01 ? spring(96, gx - 12, 166) + glove(gx, 166) : '';
    return shadow() + house({
      dy: -2 * hop(p, 8) * gig, door: dr, eyeL: gig > 0.2 ? ['happy'] : ['open'], eyeR: ['open', { look: [2, 0] }],
      mouth: gig > 0.2 ? ['grin', { open: 0.5 + 0.5 * hop(p, 8) }] : ['smirk'], front: out,
    }) + twinkles(p, { n: 3, seed: 91, area: { x0: 20, x1: 60, y0: 30, y1: 80 }, col: '#f6c945' });
  }),

  // Lazy: Sunday afternoon. Leaning back with the roof slid over one eye like a cap, blowing slow smoke rings, a bird hopping on the roof.
  lazy: mood(3, (p) => {
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      rings += op(ellipse(133 + 10 * u, 44 - 34 * u, 4 + 5 * u, 2 + 2 * u, 'none', `stroke="${SMOKE}" stroke-width="2"`), Math.sin(Math.PI * u));
    }
    const bh = 4 * hop(p, 2);
    return sun(28, 26, 10, (p * TAU) / 10) + shadow() + house({
      rot: -4 + 1.5 * wave(p, 1), roofDrop: 8, roofTilt: 7, eyeL: ['half', { lid: 0.6 }], eyeR: ['closed'], mouth: ['smile'],
      back: rings,
    }) + g(bird(0, 0, 0.4) + circle(0, 0, 3, '#2d3748'), `translate(${62 + 6 * wave(p, 1)} ${70 - bh})`);
  }),

  // Hello: someone arrives. The door swings open in welcome, a shutter waves like a hand, a heart puffs out of the chimney.
  hello: mood(3, (p) => {
    const b = hop(p, 2);
    const flap = Math.cos(((40 + 40 * wave(p, 3)) * Math.PI) / 180);
    const shut = rect(64 - 15 * flap, 106, 14 * flap, 26, SHUTTER, 2) + rect(136, 106, 14, 26, SHUTTER, 2);
    const u = fract(p);
    return shadow(100, 58 - 6 * b) + rect(80, 180, 40, 5, '#c05621', 2) + house({
      dy: -5 * b, door: 0.75 + 0.1 * wave(p, 2), doorIn: rect(91, 152, 18, 26, '#fefcbf', 2, 'opacity="0.6"'), wallDeco: shut,
      eyes: ['open', { blink: bump(p, 0.7, 0.78) }], mouth: ['grin', { open: 0.8 }],
      back: op(heart(133 + 6 * u, 40 - 30 * u, 10 + 6 * u, '#f687b3'), Math.sin(Math.PI * u)),
    });
  }),

  // Bored: nobody all day. A tumbleweed rolls by, half-shut eyes follow it, blinds a bit down, one long sigh of smoke.
  bored: mood(4, (p) => {
    const tx = 230 - 270 * p;
    const sg = seg(p, 0.5, 0.95);
    return shadow() + house({
      sy: 0.97, blinds: [0.3, 0.3], eyes: ['half', { lid: 0.5, look: [clamp((tx - 100) / 30, -3, 3), 1] }], mouth: ['flat'],
      back: op(puff(133 + sg * 30, 44 - sg * 16, 5 + sg * 8, SMOKE), Math.sin(Math.PI * sg) * 0.8),
    }) + tumbleweed(tx, 176 - 6 * hop(p, 3), -p * 720);
  }),

  // Content: nothing to report. Gentle bounce, regular puffs of smoke, a blink, flowers swaying by the walls.
  content: mood(3, (p) => {
    const b = hop(p, 2);
    const sw = wave(p, 1);
    return shadow(100, 58 - 6 * b) + house({
      dy: -6 * b, sy: 1 + 0.03 * b, eyes: ['open', { blink: bump(p, 0.62, 0.7) }], mouth: ['smile'], back: smoke(p),
    }) + flowers(30, 186, sw) + flowers(170, 186, -sw) + twinkles(p, { n: 3, seed: 101, area: { x0: 150, x1: 190, y0: 20, y1: 60 }, col: '#fefcbf', size: 5 });
  }),
};

export default { id: 'toitou', name: { fr: 'Toitou', en: 'Toitou' }, bg: BG, moods };
