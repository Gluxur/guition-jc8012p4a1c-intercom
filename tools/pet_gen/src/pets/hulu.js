// Hulu: the night owl (2026-12-17 mock-up). Big round eyes in pale facial
// discs, two feather tufts, a small yellow beak. It watches the garden while
// the house sleeps: it swivels its head, blinks one eye at a time, fluffs its
// feathers and spreads its wings. Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, drop, bolt, puff, cloud, bubble,
  eyes, brows, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket,
  pumpkin, bat, gift, swimRing, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#191d2e';
const BODY = '#8c6e54';
const BODY_D = '#5e4634';
const WING = '#7a5e47';
const BELLY = '#c8a98a';
const DISC = '#f3e5d0';
const BEAK = '#ecc94b';
const BROW = '#4a3728';

const rad = (d) => (d * Math.PI) / 180;
// Bounce helper: 0 on the ground, 1 at the top, k hops per loop.
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));
// Discrete step of the loop: 0..n-1.
const step = (p, n) => Math.floor(p * n) % n;

// Mix of two #rrggbb colours.
function mix(a, b, u) {
  const k = clamp(u);
  const ch = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  let s = '#';
  for (let i = 0; i < 3; i++) s += Math.round(lerp(ch(a, i), ch(b, i), k)).toString(16).padStart(2, '0');
  return s;
}

function shadow(cx = 100, rx = 52, o = 0.4, y = 186) {
  return ellipse(cx, y, rx, 6, '#000000', `opacity="${o}"`);
}

// ---------- the owl ----------

function beak(open, col = BEAK) {
  if (open < 0.04) return path('M94 124 L106 124 L100 136 Z', col);
  const o = Math.min(open, 1.4);
  return ellipse(100, 129 + 2 * o, 5, 1.5 + 5 * o, '#5a2a1a') + path('M94 123 L106 123 L100 131 Z', col) +
    path(`M96 ${128 + 4 * o} L104 ${128 + 4 * o} L100 ${134 + 6 * o} Z`, col);
}

const WING_D = 'M0 -4 Q-13 10 -11 34 Q-9 50 1 58 Q10 42 10 20 Q9 2 0 -4 Z';
// Wing on its shoulder. a: degrees raised outward (0 folded, 90 sideways, 180 up, negative = across the body).
// hold: SVG in wing coordinates, the wing tip at (0, 54).
function wing(side, a, hold, sx, sy, col) {
  const w = path(WING_D, col, `stroke="${BODY_D}" stroke-width="2"`) + line('M-5 20 q4 7 2 16 M2 24 q3 8 0 18', BODY_D, 1.6);
  return g(g(w, side < 0 ? 'scale(-1 1)' : '') + (hold ?? ''), `translate(${100 - side * 47 * sx} ${sy}) rotate(${side * a})`);
}

// World position of a wing tip (owl rotation ignored).
function tip(side, a, o = {}) {
  const pf = o.puff ?? 0;
  const sx = (o.thin ?? 1) * (1 + 0.1 * pf);
  const ry = 60 * (1 + 0.05 * pf);
  const t = rad(side * a);
  return [100 - side * 47 * sx - 54 * Math.sin(t) + (o.x ?? 0), 164 - ry + 54 * Math.cos(t) + (o.y ?? 0)];
}

// Full Hulu. o: x, y, rot, sq; col, belly, disc, puff (fluffed 0..1), thin (wet), ruffle (wind);
// turn -1..1 (head swivel), backView (the back of the head), fx, fy, tilt; tufts / tuftL / tuftR (degrees,
// positive droops outward), tuftsFront; eyes / eyeL / eyeR = [type, opts], er, eyeCol, glow; brows, blush,
// beak (open 0..1.4); wingL, wingR, holdL, holdR, wingsBack (true | 'L' | 'R'); footL, footR (lift, null hides);
// layers: back, faceTop (clipped face), backTop (on the back of the head), hat (head coords), over.
function owl(o = {}) {
  const col = o.col ?? BODY;
  const pf = o.puff ?? 0;
  const th = o.thin ?? 1;
  const sx = th * (1 + 0.1 * pf);
  const rx = 56 * sx;
  const ry = 60 * (1 + 0.05 * pf);
  const cy = 184 - ry;
  const dy = cy - 124;
  const tn = o.turn ?? 0;
  const fx = 24 * tn + (o.fx ?? 0);
  const fy = (o.fy ?? 0) + dy;
  const tilt = o.tilt ?? 0;
  const fs = 1 - 0.3 * Math.abs(tn);
  const headTf = `translate(${fx} ${fy}) rotate(${tilt} 100 112)`;

  const tl = o.tuftL ?? o.tufts ?? 0;
  const tr = o.tuftR ?? o.tufts ?? 0;
  const tufts = g(g(path('M54 84 L60 48 L84 72 Z', col), `rotate(${-tl} 70 78)`) + g(path('M146 84 L140 48 L116 72 Z', col), `rotate(${tr} 130 78)`),
    `translate(${fx * 0.5} ${fy}) rotate(${tilt} 100 112) translate(100 0) scale(${th} 1) translate(-100 0)`);

  let fringe = '';
  const rf = o.ruffle ?? 0;
  if (pf > 0.02 || rf > 0.02) {
    let d = '';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const k = i % 2 ? 1 + 0.09 * pf + 0.06 * rf : 0.97;
      d += `${i ? 'L' : 'M'}${100 + Math.cos(a) * rx * k + (i % 2 ? rf * 7 : 0)} ${cy + Math.sin(a) * ry * k} `;
    }
    fringe = path(d + 'Z', col);
  }

  let body = ellipse(100, cy, rx, ry, col);
  if (!o.backView) {
    body += ellipse(100, cy + 26, 34 * th, 30, o.belly ?? BELLY) +
      line(`M86 ${146 + dy} l5 5 l5 -5 M104 ${146 + dy} l5 5 l5 -5 M95 ${160 + dy} l5 5 l5 -5`, col, 2.5);
  }

  let face;
  if (o.backView) {
    let d = '';
    for (let j = 0; j < 3; j++) {
      d += `M70 ${92 + j * 14} `;
      for (let i = 0; i < 6; i++) d += 'q5 6 10 0 ';
    }
    face = line(d, BODY_D, 2.4) + (o.backTop ?? '');
  } else {
    const dx = 20 * fs;
    const x1 = 100 - dx;
    const x2 = 100 + dx;
    const disc = o.disc ?? DISC;
    face = ellipse(x1, 110, 21 * fs, 21, disc) + ellipse(x2, 110, 21 * fs, 21, disc);
    if (o.glow) face += op(circle(x1, 110, 16, '#f6e05e') + circle(x2, 110, 16, '#f6e05e'), o.glow * 0.45);
    const base = { r: o.er ?? 10, col: o.eyeCol ?? DARK, skin: disc };
    if (o.eyeL || o.eyeR) {
      const [tL, oL = {}] = o.eyeL ?? o.eyes ?? ['open'];
      const [tR, oR = {}] = o.eyeR ?? o.eyes ?? ['open'];
      face += eyes(x1, x1, 110, tL, { ...base, ...oL }) + eyes(x2, x2, 110, tR, { ...base, ...oR });
    } else {
      const [et, eo = {}] = o.eyes ?? ['open'];
      face += eyes(x1, x2, 110, et, { ...base, ...eo });
    }
    if (o.brows) face += brows(x1, x2, 110, o.brows[0], { r: 10, col: BROW, ...(o.brows[1] ?? {}) });
    if (o.blush) face += blush(x1 - 10, x2 + 10, 127, 6, '#f687b3', o.blush);
    face += beak(o.beak ?? 0, o.beakCol) + (o.faceTop ?? '');
  }
  let fg = g(face, headTf);
  if (Math.abs(tn) > 0.01 || o.backView) {
    const cid = o.cid ?? 'hulu';
    fg = `<clipPath id="${cid}"><ellipse cx="100" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath>` + g(fg, '', `clip-path="url(#${cid})"`);
  }

  const foot = (x, l) => (l === null ? '' : ellipse(x, 182 - l, 10, 5, BEAK) + line(`M${x - 6} ${185 - l} v3 M${x} ${186 - l} v3 M${x + 6} ${185 - l} v3`, '#b7791f', 1.6));
  const feet = foot(80, o.footL === undefined ? 0 : o.footL) + foot(120, o.footR === undefined ? 0 : o.footR);
  const wb = o.wingsBack;
  const wL = wing(1, o.wingL ?? 0, o.holdL, sx, cy - 20, o.wingCol ?? WING);
  const wR = wing(-1, o.wingR ?? 0, o.holdR, sx, cy - 20, o.wingCol ?? WING);
  const back = (wb === true || wb === 'L' ? wL : '') + (wb === true || wb === 'R' ? wR : '');
  const front = (wb === true || wb === 'L' ? '' : wL) + (wb === true || wb === 'R' ? '' : wR);

  const s = (o.back ?? '') + back + (o.tuftsFront ? '' : tufts) + fringe + body + fg + feet + front +
    g(o.hat ?? '', headTf) + (o.tuftsFront ? tufts : '') + (o.over ?? '');
  const sq = o.sq ?? 0;
  let tf = `translate(${o.x ?? 0} ${o.y ?? 0})`;
  if (o.rot) tf += ` rotate(${o.rot} 100 ${o.pivot ?? 184})`;
  if (sq) tf += ` translate(100 184) scale(${1 + sq} ${1 - sq}) translate(-100 -184)`;
  return g(s, tf);
}

// ---------- scenery and props only Hulu uses ----------

function leaf(x, y, s, rot, col = '#48bb78') {
  return g(path('M0 -7 Q6 0 0 7 Q-6 0 0 -7 Z', col), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}

// The perch: a branch across the bottom of the frame.
function branch(y = 186, col = '#5b3f2a') {
  return line(`M-10 ${y + 4} Q60 ${y - 2} 120 ${y + 2} T210 ${y}`, col, 10) + line(`M150 ${y + 1} q14 -10 30 -12`, col, 4) +
    leaf(180, y - 15, 1, -40) + leaf(36, y + 9, 0.9, 120, '#38a169');
}

function stars(p, seed = 7) {
  return twinkles(p, { n: 7, seed, area: { x0: 10, x1: 190, y0: 8, y1: 70 }, size: 3.5 });
}

// A loose feather.
function plume(x, y, s = 1, rot = 0, col = BODY) {
  return g(path('M0 -9 Q6 -1 0 9 Q-6 -1 0 -9 Z', col) + line('M0 -9 V11', BODY_D, 0.9), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}

// Frost crust with icicles along the top of the head, from x0 to x1 at height y.
function icing(x0, x1, y, col = '#ebf8ff') {
  let d = `M${x0} ${y} Q100 ${y - 16} ${x1} ${y}`;
  const n = 10;
  const w = (x1 - x0) / n;
  for (let i = 1; i <= n; i++) {
    const x = x1 - w * i;
    d += ` L${x + w / 2} ${y + (i % 2 ? 7 : 3)} L${x} ${y}`;
  }
  return path(d + ' Z', col);
}

function washer(x, y, on) { // bottom-left corner
  return rect(x, y - 56, 46, 56, '#e2e8f0', 4) + rect(x, y - 56, 46, 11, '#cbd5e0', 4) + circle(x + 37, y - 50, 2.5, on ? '#48bb78' : '#22543d') +
    circle(x + 23, y - 24, 16, '#a0aec0') + circle(x + 23, y - 24, 12.5, '#2c5282') + ellipse(x + 23, y - 18, 9, 4, '#90cdf4', 'opacity="0.5"');
}

function tv(x, y, col) { // bottom-left corner, screen facing right
  return rect(x, y - 66, 54, 42, '#2d3748', 4) + rect(x + 4, y - 62, 46, 34, col, 2) + rect(x + 22, y - 24, 10, 12, '#2d3748') + rect(x + 8, y - 13, 38, 4, '#2d3748', 2);
}

function fridge(x, y) { // bottom-left corner, door open to the right, light spilling
  return path(`M${x} ${y - 30} L${x - 70} ${y + 6} L${x + 10} ${y + 6} Z`, '#fefcbf', 'opacity="0.12"') +
    rect(x, y - 110, 44, 110, '#e2e8f0', 5) + rect(x + 4, y - 104, 36, 98, '#fffbea', 2) + line(`M${x + 6} ${y - 70} h32 M${x + 6} ${y - 38} h32`, '#cbd5e0', 2) +
    rect(x + 8, y - 66, 10, 22, '#f6ad55', 2) + rect(x + 22, y - 62, 12, 18, '#68d391', 3) + rect(x + 10, y - 98, 22, 20, '#fc8181', 4) +
    path(`M${x + 44} ${y - 110} l12 6 v98 l-12 6 Z`, '#cbd5e0');
}

function sausage(x, y, len, rot) { // in beak at (x, y), len 0..1
  if (len < 0.05) return '';
  return g(line(`M0 0 L${18 * len} 0`, '#c05621', 7) + line(`M0 0 L${18 * len} 0`, '#e5807a', 5), `translate(${x} ${y}) rotate(${rot})`);
}

function nest(x, y) { // bottom centre: a woven bowl of twigs
  let tw = '';
  for (let i = 0; i < 9; i++) {
    const yy = y - 6 - (i % 3) * 6;
    const a = (rnd(i, 31) - 0.5) * 30;
    tw += line(`M${x - 28 + rnd(i, 32) * 8} ${yy} l${48} ${a * 0.2}`, i % 2 ? '#8b5e34' : '#a47148', 2.4);
  }
  return ellipse(x, y - 10, 32, 13, '#6b4226') + tw + ellipse(x, y - 20, 22, 5, '#3d2715');
}

function twig(x, y, rot = 0) {
  return g(line('M-14 0 H14 M2 0 l6 -6', '#8b5e34', 2.6), `translate(${x} ${y}) rotate(${rot})`);
}

function penguin(x, y, s, rot) { // bottom centre
  return g(ellipse(0, -24, 15, 24, '#1a202c') + ellipse(0, -20, 10, 18, '#f7fafc') + circle(-4, -36, 2, '#1a202c') + circle(4, -36, 2, '#1a202c') +
    path('M-3 -31 L3 -31 L0 -26 Z', '#ed8936') + ellipse(-6, 0, 6, 2.5, '#ed8936') + ellipse(6, 0, 6, 2.5, '#ed8936') +
    path('M-14 -30 q-8 12 -4 20 Z M14 -30 q8 12 4 20 Z', '#1a202c'), `translate(${x} ${y}) rotate(${rot} 0 0) scale(${s})`);
}

function walker(x, y, p, dir) { // a small passer-by, bottom centre, walking
  const l = 5 * wave(p, 4);
  return g(circle(0, -34, 6, '#fbd38d') + rect(-6, -28, 12, 16, '#4299e1', 4) + line(`M-2 -12 l${-l} 12 M2 -12 l${l} 12`, '#2d3748', 3.4) +
    line(`M-5 -24 l${-l * 0.6} 10 M5 -24 l${l * 0.6} 10`, '#4299e1', 3), `translate(${x} ${y}) scale(${dir} 1)`);
}

function bell(x, y, rot) {
  return g(path('M-12 10 Q-12 -10 0 -12 Q12 -10 12 10 Z', '#f6c945') + rect(-14, 9, 28, 4, '#d69e2e', 2) + circle(0, 15, 3, '#d69e2e') + circle(0, -14, 3, '#d69e2e'),
    `translate(${x} ${y}) rotate(${rot} 0 -14)`);
}

function house(x, y, s) { // little home icon, centre
  return g(path('M-10 0 L0 -9 L10 0 V10 H-10 Z', '#f6ad55') + path('M-12 1 L0 -11 L12 1', 'none', 'stroke="#e53e3e" stroke-width="3" stroke-linejoin="round"') +
    rect(-3, 3, 6, 7, '#975a16'), `translate(${x} ${y}) scale(${s})`);
}

function goggles(y) { // pushed up on the forehead, head coords
  return line(`M58 ${y} Q100 ${y - 10} 142 ${y}`, '#2b6cb0', 3) + circle(88, y - 6, 7, '#90cdf4', 'stroke="#2b6cb0" stroke-width="2.5"') +
    circle(112, y - 6, 7, '#90cdf4', 'stroke="#2b6cb0" stroke-width="2.5"');
}

function birdV(x, y, s, f) {
  return line(`M${x - 7 * s} ${y - 2 * s * f} Q${x - 3 * s} ${y - 3 * s * f} ${x} ${y} Q${x + 3 * s} ${y - 3 * s * f} ${x + 7 * s} ${y - 2 * s * f}`, '#2d1b3d', 1.6);
}

function lights(p, y = 14) { // string of fairy lights across the top
  const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1'];
  let s = line(`M-5 ${y} Q50 ${y + 18} 100 ${y} Q150 ${y + 18} 205 ${y}`, '#2f855a', 1.6);
  for (let i = 0; i < 9; i++) {
    const x = 4 + i * 24;
    const yy = y + 9 * Math.sin(Math.PI * fract((x + 5) / 105));
    const on = (i + step(p, 6)) % 3 !== 0;
    s += ellipse(x, yy + 4, 3, 4.5, cols[i % 4], `opacity="${on ? 1 : 0.35}"`);
  }
  return s;
}

function balloon(x, y, ax, ay, col) { // balloon centre (x, y), string to (ax, ay)
  return line(`M${ax} ${ay} Q${(ax + x) / 2 + 8} ${(ay + y) / 2} ${x} ${y + 15}`, '#e2e8f0', 1.2) + ellipse(x, y, 12, 15, col) +
    path(`M${x - 3} ${y + 17} h6 l-3 -4 Z`, col) + ellipse(x - 4, y - 5, 3, 5, '#ffffff', 'opacity="0.35"');
}

function horn(L) { // party blowout from the beak, face coords; L 0..1 unrolled
  const len = 6 + 28 * L;
  return line(`M103 131 h${len}`, '#ed64a6', 5) + line(`M103 131 h${len}`, '#f6c945', 1.6, 'stroke-dasharray="3 3"') +
    op(circle(103 + len + 4, 128, 4 * (1 - L) + 1, 'none', 'stroke="#ed64a6" stroke-width="3"'), 1 - L);
}

function progress(x, y, w, v, p) {
  let st = '';
  for (let i = -1; i < 8; i++) st += path(`M${x + (i + fract(p * 2)) * 8} ${y + 8} l4 -8 h4 l-4 8 Z`, '#fefcbf', 'opacity="0.35"');
  return rect(x - 2, y - 2, w + 4, 12, '#2d3748', 4) + `<clipPath id="hpb"><rect x="${x}" y="${y}" width="${w * v}" height="8" rx="3"/></clipPath>` +
    g(rect(x, y, w, 8, '#48bb78', 3) + st, '', 'clip-path="url(#hpb)"');
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open. Hulu puffs up into a round ball of feathers, wings hugging its belly,
  // shaking hard, beak chattering, frost crust on its head, breath clouds, snow falling.
  shiver: mood(3, (p) => {
    const u = fract(p * 2);
    const breath = op(puff(110 + u * 16, 134 - u * 12, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7);
    return shadow(100, 56) + owl({ x: 1.8 * wave(p, 30), y: 0.9 * wave(p, 24, 0.25), col: '#a08a76', disc: '#e6eef5', puff: 0.9 + 0.1 * wave(p, 3),
      wingL: -28, wingR: -28, eyes: ['open', { scale: 0.8, look: [0, 1] }], brows: ['worried'], beak: 0.25 * (step(p, 30) % 2),
      tufts: 8 + 4 * wave(p, 15), hat: icing(70, 130, 72) }) + breath + snow(p, { n: 14, seed: 41, area: { x0: 10, x1: 195 } });
  }),

  // Sick: pale green discs, an ice pack on the head, swaying weakly; it hunches, then coughs up a
  // grey owl pellet that bounces to the floor and fades away.
  sick: mood(3, (p) => {
    const pre = bump(p, 0.36, 0.52);
    const c = bump(p, 0.5, 0.64);
    const u = seg(p, 0.56, 0.8);
    const px = lerp(102, 150, u);
    const py = lerp(132, 180, u) - 40 * Math.sin(Math.PI * u);
    const pellet = op(ellipse(px, py, 6, 4.5, '#8a8f98') + ellipse(px - 2, py - 1, 2, 1.2, '#b8bcc4'), p < 0.56 ? 0 : 1 - seg(p, 0.85, 0.98));
    const pack = g(rect(-18, -7, 36, 14, '#90cdf4', 6) + rect(-18, -2, 36, 4, '#ebf8ff', 1), 'translate(96 70) rotate(-12)');
    return shadow() + owl({ x: 3 * wave(p, 1), rot: 3 * wave(p, 1) + 6 * pre - 9 * c, col: '#93856f', disc: mix(DISC, '#c6f6d5', 0.6), belly: '#c9c2a2',
      eyes: pre > 0.3 ? ['squint'] : ['half', { lid: 0.55 }], beak: 1.2 * c, tufts: 22, wingL: -8, wingR: -25, fy: 4 * pre, tilt: 5 * wave(p, 1), hat: pack }) +
      op(burst(100, 134, 16, 24, 7, '#e2e8f0', 2), c) + pellet;
  }),

  // Panic: smoke! Hulu takes off, flapping wildly, head swivelling from side to side, huge eyes,
  // tufts bolt upright, feathers flying off, red alarm flashes.
  panic: mood(2, (p) => {
    const fl = wave(p, 8);
    const y = -18 - 5 * fl;
    let smoke = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p + i / 6);
      smoke += op(puff(10 + i * 36 + u * 14, 14 + 6 * Math.sin(TAU * u), 12, '#718096'), 0.5);
    }
    let fe = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 2 + i / 5);
      const a = rad(200 + i * 35);
      fe += op(plume(100 + Math.cos(a) * (40 + 60 * u), 110 + y + Math.sin(a) * (40 + 50 * u) + 30 * u, 0.9, u * 360 + i * 70), 1 - u);
    }
    const flash = wave(p, 4) > 0;
    return veil('#e53e3e', flash ? 0.12 : 0) + smoke + shadow(100, 40, 0.3) + owl({ y, wingL: 110 + 50 * fl, wingR: 110 + 50 * fl, puff: 0.5, tufts: -18,
      turn: 0.7 * wave(p, 2), eyes: ['wide', { pupil: 0.35, look: [3 * wave(p, 4), 0] }], beak: 0.9, footL: 4, footR: 4 }) + fe +
      op(glyphBang(26, 40, 30, '#fc8181'), flash ? 1 : 0.4);
  }),

  // Tired: an owl awake in broad daylight. The eyelids sink one after the other, head and tufts droop,
  // little z's start... then a jolt: eyes wide open, tufts straight up, and the lids slowly sink again.
  tired: mood(4, (p) => {
    const close = ease(seg(p, 0.05, 0.62));
    const d = close * (1 - ease(seg(p, 0.64, 0.68)));
    const jolt = bump(p, 0.64, 0.76);
    let eL;
    let eR;
    if (p < 0.64) {
      const lL = lerp(0.3, 1, close);
      const lR = lerp(0.3, 1, ease(seg(p, 0.15, 0.64)));
      eL = lL > 0.97 ? ['closed'] : ['half', { lid: lL }];
      eR = lR > 0.97 ? ['closed'] : ['half', { lid: lR }];
    } else if (p < 0.8) {
      eL = eR = ['wide', { pupil: 0.4 }];
    } else {
      eL = eR = ['half', { lid: Math.max(0.02, 0.3 * seg(p, 0.8, 1)) }];
    }
    return sun(172, 28, 12, (p * TAU) / 10) + shadow() + owl({ y: -8 * jolt, rot: 4 * d, fy: 8 * d, tilt: 10 * d, tufts: 30 * d - 18 * jolt,
      wingL: 8 * d, wingR: 8 * d, eyeL: eL, eyeR: eR, sq: 0.03 * d }) +
      op(zzz(p * 2, 140, 74, { size: 7 }), seg(p, 0.35, 0.6) * (p < 0.64 ? 1 : 0)) + op(burst(100, 70, 50, 60, 10, '#fefcbf', 2), jolt);
  }),

  // Impatient: the washing is done and nobody empties it. Talons tapping, wings crossed, head glaring
  // at the washer, then snapping round to glare at you, then back; an angry huff.
  impatient: mood(3, (p) => {
    const turn = -0.7 * (1 - ease(seg(p, 0.38, 0.42)) + ease(seg(p, 0.62, 0.66)));
    const hu = seg(p, 0.45, 0.62);
    return washer(4, 184, wave(p, 3) > 0) + shadow(122) + owl({ x: 22, wingL: -34, wingR: -30, turn, footR: 5 * hop(p, 6), brows: ['angry'], tufts: -10,
      eyes: ['half', { lid: 0.3 }], tilt: 3 * wave(p, 6) }) + hourglassClock(172, 30, 12, fract(p * 2)) +
      op(puff(122 + hu * 10, 128 - hu * 22, 4 + hu * 5, '#e2e8f0'), Math.sin(Math.PI * hu) * 0.8);
  }),

  // Dance: the owl head-slide. The face glides left and right while the body stays, wings pumping
  // one after the other, stepping from talon to talon on a flashing floor.
  dance: mood(2, (p) => {
    const k = step(p, 4);
    const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#ed64a6', '#9f7aea', '#4fd1c5', '#f6ad55'];
    let floor = '';
    for (let i = 0; i < 5; i++) floor += rect(10 + i * 36, 184, 34, 14, cols[(i + k * 2) % 8], 2, 'opacity="0.5"');
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(24 + i * 70 + Math.sin(TAU * u) * 6, 80 - u * 60, 11, cols[i * 3]), Math.sin(Math.PI * u));
    }
    return floor + notes + shadow() + owl({ x: 4 * wave(p, 2, 0.25), y: -6 * hop(p, 4), rot: 4 * wave(p, 2, 0.25), fx: 14 * wave(p, 2), fy: 2 * wave(p, 4),
      tilt: -8 * wave(p, 2), wingL: 30 + 70 * Math.max(0, wave(p, 2)), wingR: 30 + 70 * Math.max(0, -wave(p, 2)),
      footL: 6 * Math.max(0, wave(p, 4)), footR: 6 * Math.max(0, -wave(p, 4)), beak: 0.3 * hop(p, 4),
      eyes: k % 2 ? ['happy'] : ['open', { look: [3 * wave(p, 2), 0] }] });
  }),

  // Soaked: hot-water anomaly, the shower pours on Hulu. Wet feathers cling: a skinny dark owl with
  // flat tufts, dripping; then a big shake fluffs it up for a moment and sprays drops everywhere.
  soaked: mood(3, (p) => {
    const sh = bump(p, 0.45, 0.72);
    let streams = '';
    for (let i = 0; i < 7; i++) {
      const u = fract(p * 3 + rnd(i, 51));
      streams += line(`M${76 + i * 8} ${18 + u * 60} v8`, '#90cdf4', 2);
    }
    let drips = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      drips += op(drop(70 + i * 20, 170 + u * 16, 4, '#90cdf4'), 1 - u);
    }
    let spray = '';
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10;
      const r = 50 + 40 * seg(p, 0.45, 0.72);
      spray += circle(100 + Math.cos(a) * r, 120 + Math.sin(a) * r * 0.8, 2.6, '#90cdf4');
    }
    return rect(92, -4, 16, 14, '#a0aec0', 3) + ellipse(100, 14, 24, 6, '#cbd5e0') + streams +
      ellipse(100, 188, 66, 8, '#4299e1', 'opacity="0.4"') + owl({ thin: lerp(0.8, 1.02, sh), puff: 0.7 * sh, col: mix(BODY, '#3d3027', 0.45 * (1 - sh)),
        belly: mix(BELLY, '#8a7560', 0.5 * (1 - sh)), disc: '#d8cbb8', tufts: lerp(35, -5, sh), wingL: 6, wingR: 6, rot: 8 * wave(p, 9) * sh,
        eyes: sh > 0.3 ? ['squint'] : ['half', { lid: 0.45 }], brows: sh > 0.3 ? null : ['worried'] }) + drips + op(spray, sh);
  }),

  // Sweaty: upstairs is too hot. Hulu holds its wings away from its body to cool down, pants with its beak
  // open and its throat fluttering, hopping from foot to foot on the hot floor; heat waves, sun.
  sweaty: mood(3, (p) => {
    const pant = Math.abs(wave(p, 8));
    let waves = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      waves += op(line(`M${40 + i * 60} ${70 - u * 40} q-5 -5 0 -10 q5 -5 0 -10`, '#f6ad55', 2), Math.sin(Math.PI * u) * 0.7);
    }
    return sun(168, 30, 14, (p * TAU) / 10) + waves + line('M0 190 h200', '#f6ad55', 2, 'opacity="0.4"') + shadow() +
      owl({ col: mix(BODY, '#c05621', 0.2), disc: '#f8d9c0', wingL: 40 + 4 * wave(p, 3), wingR: 40 + 4 * wave(p, 3, 0.5), beak: 0.4 + 0.5 * pant,
        eyes: ['half', { lid: 0.45 }], tufts: 15, footL: 6 * Math.max(0, wave(p, 3)), footR: 6 * Math.max(0, -wave(p, 3)), blush: 0.4,
        faceTop: ellipse(100, 145, 6, 2 + 2 * pant, '#e8c9a8') }) + sweat(p, 100, 66) + sweat(p, 60, 100, { k: 3 });
  }),

  // Snack: the fridge at night. Hulu holds a sausage, glances around, tips its head back and swallows
  // it whole like an owl; the lump slides down its belly; a happy squint, and another sausage.
  snack: mood(3, (p) => {
    const tb = ease(seg(p, 0.2, 0.35)) * (1 - ease(seg(p, 0.5, 0.6)));
    const len = p < 0.5 ? 1 - seg(p, 0.3, 0.5) : seg(p, 0.86, 1);
    const lump = bump(p, 0.48, 0.88);
    const ly = lerp(140, 170, seg(p, 0.5, 0.82));
    const happy = p > 0.74 && p < 0.9;
    return fridge(150, 186) + shadow(96) + owl({ x: -4, fy: -6 * tb, tilt: -4 * tb, turn: 0.18 * wave(p, 1) * (1 - tb), beak: 0.25 + 0.5 * tb,
      eyes: happy ? ['happy'] : ['open', { look: [2 * wave(p, 2), -2 * tb] }], tufts: -6 * tb,
      faceTop: op(sausage(100, 134, len, 70 - 50 * tb), p < 0.5 ? 1 : seg(p, 0.86, 1)),
      over: op(ellipse(100, ly, 9, 7, '#d4b898', `stroke="${BODY_D}" stroke-width="1"`), lump) });
  }),

  // Out of breath: it just landed after a long flight. Wings slumped open, body heaving with each
  // breath, beak gasping, tufts askew, loose feathers settling, dust puffs at its feet.
  out_of_breath: mood(3, (p) => {
    const b = wave(p, 3);
    let fe = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      fe += op(plume(40 + i * 55 + 8 * Math.sin(TAU * u * 2), 40 + u * 140, 0.9, 30 * Math.sin(TAU * u)), Math.sin(Math.PI * u));
    }
    const u = fract(p * 3);
    const dust = op(puff(56 - u * 12, 182 - u * 6, 5 + u * 4, '#a0aec0') + puff(144 + u * 12, 182 - u * 6, 5 + u * 4, '#a0aec0'), (1 - u) * 0.5);
    return shadow(100, 60) + dust + owl({ sq: 0.04 * b, puff: 0.3 + 0.2 * Math.max(0, b), wingL: 50 + 4 * b, wingR: 46 + 4 * b, beak: 0.5 + 0.4 * Math.max(0, b),
      eyes: ['half', { lid: 0.5 }], brows: ['worried'], tuftL: 22, tuftR: -6, fy: 3 }) +
      op(puff(114 + u * 22, 132 - u * 12, 3 + u * 6, '#e2e8f0'), Math.sin(Math.PI * u) * 0.6) + sweat(p, 130, 76) + fe;
  }),

  // Popcorn: TV night. Huge eyes glued to the screen, the discs catching its colours; a flick of the wing
  // tosses a kernel out of the bucket, the beak snaps it in mid-air.
  popcorn: mood(3, (p) => {
    const tvc = ['#63b3ed', '#9f7aea', '#f6ad55', '#4fd1c5', '#f56565', '#68d391'][step(p, 6)];
    const u = fract(p * 2);
    const v = seg(u, 0.05, 0.45);
    const kx = lerp(124, 92, v);
    const ky = lerp(146, 128, v) - 34 * Math.sin(Math.PI * v);
    return tv(2, 178, tvc) + path('M56 120 L110 100 L110 150 Z', tvc, 'opacity="0.1"') + shadow(110) +
      owl({ x: 10, turn: -0.35, disc: mix(DISC, tvc, 0.3), eyes: ['wide', { pupil: 0.5 + 0.1 * wave(p, 6), look: [-3, 0] }], beak: 0.7 * bump(u, 0.3, 0.6),
        wingR: -30 - 12 * bump(u, 0, 0.15), wingL: 4, over: popcornBucket(122, 180, 0.65) }) +
      (v > 0 && v < 1 ? g(popKernel(kx, ky), '') : '');
  }),

  // Homesick: holiday mode, nobody home. Alone on its branch under the moon, tufts down, it gazes up and
  // dreams of the house in a thought bubble; a tear rolls down, a slow sigh.
  homesick: mood(4, (p) => {
    const u = fract(p * 2);
    const tear = op(drop(76, 120 + u * 22, 4, '#90cdf4'), 1 - u);
    const sg = seg(p, 0.55, 0.9);
    return moon(36, 34, 15, '#fefcbf', BG) + stars(p) + branch() +
      bubble(152, 44, 1 + 0.04 * wave(p, 1)) + house(152, 44, 1.2) +
      owl({ turn: -0.22, fy: -2, tilt: -6 + 3 * wave(p, 1), tufts: 24, eyes: ['open', { look: [-2, -3] }], brows: ['worried'],
        sq: 0.02 * wave(p, 1), wingL: 4, wingR: 4, faceTop: tear }) +
      op(puff(112 + sg * 16, 134 + sg * 4, 3 + sg * 5, '#cbd5e0'), Math.sin(Math.PI * sg) * 0.5);
  }),

  // Swimsuit: the pool is warm. Sitting in the water with a swim ring and goggles on its forehead, bobbing,
  // slapping the surface with one wing then the other, splashes flying, laughing.
  swimsuit: mood(3, (p) => {
    const bob = 3 * wave(p, 2);
    let surf = 'M-10 210 L-10 160';
    for (let i = 0; i <= 11; i++) surf += ` L${-10 + i * 20} ${160 + 3 * Math.sin(i * 1.3 + TAU * p)}`;
    surf += ' L210 210 Z';
    const sl = Math.max(0, wave(p, 3));
    const sr = Math.max(0, -wave(p, 3));
    const splash = (x, a) => op(burst(x, 160, 6, 16, 7, '#bee3f8', 2, -Math.PI / 2) + drop(x - 10, 148 - 10 * a, 4, '#bee3f8') + drop(x + 10, 146 - 12 * a, 4, '#bee3f8'), a);
    return rect(-10, 160, 220, 50, '#2b6cb0') + owl({ y: 22 + bob, wingL: 75 + 30 * sl, wingR: 75 + 30 * sr, eyes: ['happy'], beak: 0.5 * hop(p, 3),
      hat: goggles(92), footL: null, footR: null }) +
      path(surf, '#4299e1', 'opacity="0.75"') + swimRing(100, 166 + bob, 1.05) + splash(34, sl) + splash(166, sr);
  }),

  // Penguin: pool frost protection on. A penguin waddles on the snow, Hulu watches it, then copies it:
  // wings stiff at its sides, rocking from foot to foot, frost on its head.
  penguin: mood(3, (p) => {
    const ln = seg(p, 0, 0.15) * (1 - seg(p, 0.92, 1)); // Hulu joins in after watching
    return rect(-10, 180, 220, 30, '#e2e8f0') + penguin(168, 184, 1, 10 * wave(p, 4)) + shadow(86, 50) +
      owl({ x: -14, rot: 9 * wave(p, 4, 0.1) * ln, wingL: 18, wingR: 18, footL: 5 * Math.max(0, wave(p, 4, 0.1)) * ln, footR: 5 * Math.max(0, -wave(p, 4, 0.1)) * ln,
        turn: 0.3, eyes: ['open', { look: [3, 1] }], beak: 0.2, hat: icing(72, 128, 72) }) +
      snow(p, { n: 8, seed: 71, area: { x0: 10, x1: 195 } });
  }),

  // Nauseous: pool pH out of range. The whole owl sways like a boat on a swell while the head lags behind,
  // spiral eyes, greenish face, a wing on its belly, green bubbles rising.
  nauseous: mood(3, (p) => {
    const r = 9 * wave(p, 1);
    let bub = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      bub += op(circle(112 + 8 * Math.sin(TAU * u + i), 120 - u * 70, 3 + u * 3, '#9ae6b4', 'fill-opacity="0.5" stroke="#68d391" stroke-width="1"'), Math.sin(Math.PI * u));
    }
    const sea = g(rect(-30, 176, 260, 40, '#2c7a7b', 0, 'opacity="0.6"'), `rotate(${-r * 0.6} 100 184)`);
    return sea + shadow() + owl({ x: 6 * wave(p, 1), rot: r, tilt: -14 * wave(p, 1, 0.08), fx: 6 * wave(p, 1, 0.15), col: mix(BODY, '#7f9c6b', 0.3),
      disc: mix(DISC, '#9ae6b4', 0.45), eyes: ['spiral', { rot: p * TAU * 2 }], beak: 0.15 + 0.1 * wave(p, 4), wingR: -30, wingL: 20 + 10 * wave(p, 1),
      tufts: 10 + 10 * wave(p, 1), blush: 0 }) + bub;
  }),

  // Worried: the pool pump failed. Hulu nibbles nervously at its wing feathers, then looks up with darting
  // eyes, tufts pressed flat, shuffling on its talons; a warning sign blinks by a stuttering gear.
  worried: mood(3, (p) => {
    const pr = bump(p, 0.05, 0.45);
    const dart = step(p * 2, 4) % 2 ? 3 : -3;
    const gr = (step(p, 6) + ease(seg(fract(p * 6), 0, 0.3))) * (TAU / 8);
    const u = fract(p);
    return op(warning(170, 40, 0.8), wave(p, 3) > 0 ? 1 : 0.35) + gear(172, 160, 14, '#a0aec0', gr) + shadow() +
      owl({ turn: -0.5 * pr, tilt: -18 * pr, fy: 8 * pr, beak: 0.3 * pr * (0.5 + 0.5 * wave(p, 12)), wingL: -14 * pr, wingR: 4, tufts: 30, brows: ['worried'],
        eyes: ['open', { look: [pr > 0.2 ? -2 : dart, pr > 0.2 ? 3 : 0] }], footL: 3 * Math.max(0, wave(p, 6)), footR: 3 * Math.max(0, -wave(p, 6)),
        faceTop: op(drop(126, 96 + u * 30, 4, '#90cdf4'), Math.sin(Math.PI * u)) });
  }),

  // Curious: someone in the street. The classic owl head tilt: far to one side, far to the other, a bob up,
  // pupils locked on the passer-by, a "?" popping up.
  curious: mood(3, (p) => {
    const t = 32 * (ease(seg(p, 0.08, 0.2)) - 2 * ease(seg(p, 0.4, 0.52)) + ease(seg(p, 0.75, 0.87)));
    const wx = 168 + 22 * wave(p, 1);
    const lx = clamp((wx - 100) / 20, 0, 3);
    return line('M0 152 h200', '#4a5568', 2) + walker(wx, 152, p, Math.cos(TAU * p) > 0 ? 1 : -1) + shadow(94) +
      owl({ x: -6, tilt: t, fx: (t / 32) * 6, fy: -5 * bump(p, 0.24, 0.38) - 5 * bump(p, 0.56, 0.7), tufts: -12, eyes: ['wide', { pupil: 0.6, look: [lx, 0] }] }) +
      op(glyphQuestion(40, 34, 26, '#fefcbf'), bump(p, 0.4, 0.95));
  }),

  // Excited: the doorbell rings! Hulu bounces up flapping, tufts springing up, star eyes, hooting,
  // feathers fluffed, the bell swinging and sparkles all around.
  excited: mood(2, (p) => {
    const h = hop(p, 2);
    return bell(30, 34, 25 * wave(p, 4)) + op(burst(30, 40, 18, 24, 8, '#f6c945', 2), Math.abs(wave(p, 4))) + twinkles(p, { n: 6, seed: 81, k: 2 }) +
      shadow(100, 52 - 16 * h, 0.4 - 0.2 * h) + owl({ y: -22 * h, wingL: 30 + 120 * h, wingR: 30 + 120 * h, tufts: -20 * h, puff: 0.3 * h,
        sq: 0.06 * (1 - Math.min(1, h * 4)), eyes: ['star', { rot: p * TAU }], beak: 0.8 * h });
  }),

  // Sad: a missed call not seen yet. Hunched under a rain cloud, tufts flat, wings hanging, head low,
  // tears from both eyes; a lost feather drifts slowly down.
  sad: mood(4, (p) => {
    let tears = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i * 0.5);
      tears += op(drop(i ? 122 : 78, 120 + u * 22, 4, '#90cdf4'), 1 - u);
    }
    return cloud(100, 22, 18, '#718096') + rain(p, { n: 12, seed: 91, area: { x0: 64, x1: 136, y0: 30, y1: 66 } }) + shadow() +
      owl({ y: 4, tufts: 38, wingL: 10 + 3 * wave(p, 1), wingR: 10 + 3 * wave(p, 1, 0.5), eyes: ['open', { look: [0, 3], scale: 0.9 }], brows: ['worried'],
        fy: 6, tilt: 5 * wave(p, 1), sq: 0.03, col: mix(BODY, '#5a6a7a', 0.25), faceTop: tears }) +
      op(plume(130 + 15 * Math.sin(TAU * p * 2), 60 + 120 * p, 1, 30 * Math.sin(TAU * p * 2)), Math.sin(Math.PI * p));
  }),

  // Shush: do-not-disturb. Eyes closed, a wing tip raised to the beak like a finger, soft hush waves
  // spreading out, gently swaying under the moon.
  shush: mood(3, (p) => {
    let hush = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      hush += op(line(`M${122 + u * 34} ${110 - u * 10} q${6 + 4 * u} ${10 + u * 10} 0 ${20 + u * 20}`, '#a3bffa', 2.4), (1 - u) * 0.8);
    }
    return moon(36, 32, 13, '#fefcbf', BG) + op(stars(p), 0.6) + shadow() +
      owl({ x: 2 * wave(p, 1), rot: 2 * wave(p, 1), tilt: 6 * wave(p, 1), wingR: -63 + 4 * wave(p, 2), wingL: 3, eyes: ['closed'], tufts: 6 }) + hush;
  }),

  // Building: firmware update. Hulu builds its nest in a hard hat: carries a twig in its beak, turns and
  // dips to weave it into the nest, comes back for the next one; a progress bar crawls along.
  building: mood(3, (p) => {
    const go = ease(seg(p, 0.2, 0.4)) * (1 - ease(seg(p, 0.58, 0.78)));
    const turn = -0.7 * go;
    const bx = 100 + 24 * turn + 14;
    const by = 132 + 10 * go;
    const put = seg(p, 0.42, 0.52);
    const carried = p < 0.42 || p > 0.86;
    const tw = carried ? op(twig(bx, by, -10 * go), p > 0.86 ? seg(p, 0.86, 0.96) : 1)
      : op(twig(lerp(bx, 40, put), lerp(by, 168, put), -10 - 20 * put), 1 - seg(p, 0.56, 0.7));
    return nest(40, 186) + progress(128, 22, 60, 0.62, p) + shadow(114, 46) +
      owl({ x: 14, turn, fy: 10 * go, tilt: -14 * go, beak: carried ? 0.15 : 0, wingL: -6 + 10 * go, wingR: 12 + 6 * wave(p, 2), hat: hardHat(100, 80, 0.8) }) + tw;
  }),

  // Lost: weak Wi-Fi. The owl's head swivel at its fullest: the head snaps round a quarter turn at a time,
  // showing the back of the head, all the way round, searching; signal bars flickering, a "?".
  lost: mood(3, (p) => {
    const ang = -90 * (step(p, 4) + ease(seg(fract(p * 4), 0, 0.25)));
    const turn = Math.sin(rad(ang));
    const back = Math.cos(rad(ang)) < -0.2;
    return wifi(170, 54, 0.8, [3, 1, 2, 0, 1, 2][step(p, 6)]) + shadow() +
      owl({ turn, backView: back, rot: 3 * turn, tufts: -8, eyes: ['wide', { pupil: 0.45, look: [3 * turn, -1] }] }) +
      op(glyphQuestion(36, 30, 24, '#fefcbf'), 0.5 + 0.5 * wave(p, 2));
  }),

  // Umbrella: it is raining. Hulu shelters under a big umbrella planted behind it, stamping happily in the
  // puddle, tufts twitching at each drop drumming on the canopy; drips off the edges, puddle rings.
  umbrella: mood(3, (p) => {
    const tlt = 4 * wave(p, 1);
    let drips = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i * 0.5);
      drips += op(drop(i ? 147 : 53, 48 + u * 130, 4, '#90cdf4'), 1 - u * 0.6);
    }
    const r = fract(p * 2);
    const rings = op(ellipse(80, 188, 10 + r * 22, 2 + r * 4, 'none', 'stroke="#90cdf4" stroke-width="1.5"'), 1 - r);
    return rain(p, { n: 10, seed: 101, area: { x0: 0, x1: 50 } }) + rain(p, { n: 10, seed: 102, area: { x0: 150, x1: 200 } }) +
      rain(p, { n: 6, seed: 103, area: { x0: 52, x1: 148, y0: -20, y1: 0 } }) +
      ellipse(100, 188, 70, 7, '#4299e1', 'opacity="0.35"') + rings + umbrella(100, 6, 1.15, '#3182ce', '#f6c945', tlt) +
      owl({ footL: 6 * Math.max(0, wave(p, 2)), footR: 6 * Math.max(0, -wave(p, 2)), tufts: -6 + 8 * bump(fract(p * 3), 0, 0.25),
        eyes: ['open', { look: [0, -3] }], beak: 0.2, rot: 2 * wave(p, 2) }) + drips;
  }),

  // Beanie: frosty outside. A woolly beanie with the tufts poking through, a scarf, rosy cheeks, breath clouds,
  // swaying cosily while snow falls, happy blinks.
  beanie: mood(3, (p) => {
    const u = fract(p * 3);
    return shadow() + owl({ rot: 3 * wave(p, 1), tilt: 4 * wave(p, 1), tuftsFront: true, tufts: -4 + 6 * wave(p, 2),
      eyes: bump(p, 0.4, 0.6) > 0.2 ? ['happy'] : ['open'], blush: 0.5, hat: beanie(100, 86, 1.2, '#3182ce', '#f7fafc'),
      over: scarf(100, 140, 44, 1, wave(p, 1)) }) +
      op(puff(112 + u * 14, 134 - u * 10, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7) + snow(p, { n: 10, seed: 111 });
  }),

  // Sunglasses: sunny and hot. Shades over the big eyes with a sweeping glint, a slow cool nod, a lemonade
  // held in one wing, a talon tapping the beat, the sun spinning.
  sunglasses: mood(3, (p) => {
    const glass = rect(-6, 44, 12, 18, '#fbd38d', 2, 'opacity="0.9"') + line('M2 44 l4 -10', '#f56565', 1.6) + circle(-2, 46, 2.5, '#68d391');
    return sun(30, 30, 13, (p * TAU) / 10) + rect(-10, 184, 220, 20, '#f6e05e', 0, 'opacity="0.35"') + shadow() +
      owl({ fy: 3 * Math.abs(wave(p, 2)), tilt: 8, wingR: -24, holdR: glass, wingL: 6, footL: 4 * hop(p, 4), tufts: -4,
        faceTop: sunglasses(100, 108, 1.35, seg(fract(p), 0.1, 0.4)) });
  }),

  // Windswept: strong wind. Leaning into the gusts, gripping with its talons, every feather ruffled, tufts
  // blown flat, one wing torn open; leaves and feathers flying past.
  windswept: mood(3, (p) => {
    const gust = 0.6 + 0.4 * wave(p, 2);
    let wl = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 2 + i / 5);
      wl += op(line(`M${-20 + u * 240} ${30 + i * 32} q10 -5 20 0 t20 0`, '#cbd5e0', 2), Math.sin(Math.PI * u) * 0.6);
    }
    let fly = '';
    for (let i = 0; i < 6; i++) {
      const u = fract(p + i / 6);
      const x = -10 + u * 220;
      const y = 40 + i * 22 + 12 * Math.sin(TAU * (u + i / 6) * 2);
      fly += i % 2 ? plume(x, y, 0.8, u * 720) : leaf(x, y, 1, u * 720, i % 3 ? '#48bb78' : '#d69e2e');
    }
    return wl + shadow() + owl({ x: -6 * gust, rot: -8 * gust, ruffle: gust, puff: 0.4 * gust, tuftL: -35 * gust, tuftR: 40 * gust, fx: 4 * gust,
      wingL: -6, wingR: 30 + 20 * gust + 8 * wave(p, 8), eyes: ['squint'], beak: 0.1 }) + fly;
  }),

  // Hiding: thunderstorm. Both wings wrapped over its face like a cloak, trembling; one wing slowly lowers
  // so a wide eye can peek... lightning! The wing snaps back.
  hiding: mood(3, (p) => {
    const pk = bump(p, 0.2, 0.62);
    const fl = bump(p, 0.62, 0.72);
    return cloud(60, 24, 20, '#4a5568') + cloud(150, 18, 16, '#4a5568') + rain(p, { n: 16, seed: 121 }) + op(bolt(150, 30, 40, '#faf089'), fl) +
      veil('#ffffff', 0.35 * fl) + shadow() + owl({ x: 1.2 * wave(p, 24), puff: 0.5, tufts: 30, wingL: lerp(-88, -35, pk), wingR: -88,
        eyes: ['wide', { pupil: 0.45, look: [2, -1] }], brows: ['worried'] });
  }),

  // Sunset: the night owl's morning. On its branch against an orange sky, Hulu stretches one wing wide and
  // a leg, its eyes start glowing as dusk falls; birds glide home.
  sunset: mood(4, (p) => {
    const bands = ['#3b2352', '#6b2f5b', '#b2475a', '#e8734f', '#f6ad55'];
    let sky = '';
    bands.forEach((c, i) => { sky += rect(-10, -10 + i * 34, 220, 40, c); });
    let birds = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      birds += birdV(220 - u * 240, 40 + i * 16, 1.2, wave(p, 4, i / 2));
    }
    const st = bump(p, 0.15, 0.55);
    return sky + sun(150, 150 + 2 * wave(p, 1), 22, 0, '#fefcbf', 12) + path('M-10 162 Q60 140 120 160 T210 156 V210 H-10 Z', '#2a1f2e') + birds + branch(186, '#2a1f2e') +
      owl({ col: mix(BODY, '#3a2630', 0.35), belly: mix(BELLY, '#e8734f', 0.25), wingCol: mix(WING, '#3a2630', 0.35), glow: 0.6 + 0.4 * wave(p, 1),
        eyeL: ['open', { blink: bump(p, 0.72, 0.8) }], eyeR: ['open', { blink: bump(p, 0.74, 0.82) }], wingL: 115 * st, footL: 6 * st, rot: -3 * st, tufts: -6 * st });
  }),

  // Asleep: night. Fluffed up on one leg, the other tucked in, head turned and resting to the side, eyes shut,
  // breathing slowly, z's floating up to the moon and stars.
  asleep: mood(4, (p) => {
    const b = wave(p, 1);
    return moon(160, 32, 15, '#fefcbf', BG) + stars(p, 131) + branch() +
      owl({ sq: 0.025 * b, puff: 0.4 + 0.1 * b, turn: 0.35, tilt: 14, fy: 4, eyes: ['closed'], tufts: 15, wingL: 2, wingR: 2, footR: null, footL: 0 }) +
      zzz(p, 132, 90);
  }),

  // Yawn: morning. Eyes shut, then a huge beak yawn with both wings stretched high, then the owl stretch:
  // one wing and the leg on the same side reach out; a slow blink, and it dozes off again.
  yawn: mood(4, (p) => {
    const y1 = bump(p, 0.15, 0.55);
    const st = bump(p, 0.55, 0.82);
    let e;
    if (p < 0.14 || p > 0.9) e = ['closed'];
    else if (y1 > 0.3) e = ['squint'];
    else e = ['half', { lid: 0.35 + 0.5 * seg(p, 0.8, 0.9), blink: bump(p, 0.68, 0.74) }];
    return sun(30, 50, 12, 0) + shadow() + owl({ beak: 1.3 * y1, wingL: 120 * y1 + 95 * st, wingR: 120 * y1, footL: 10 * st, rot: -6 * st, tufts: -15 * y1,
      sq: -0.08 * y1, eyes: e });
  }),

  // Coffee: weekday morning. Half-asleep, Hulu raises the mug in one wing and sips; the eyes pop wide,
  // pupils huge, tufts spring up, feathers fluff — awake!
  coffee: mood(3, (p) => {
    const sip = bump(p, 0.15, 0.45);
    const pop = bump(p, 0.5, 0.92);
    const aR = -48 - 14 * sip;
    const o = { puff: 0.3 * pop, y: -4 * pop };
    const [tx, ty] = tip(-1, aR, o);
    return shadow() + owl({ ...o, fy: 3 * sip, wingR: aR, wingL: 4, tufts: 20 - 35 * pop,
      eyes: pop > 0.15 ? ['wide', { pupil: 0.3 + 0.5 * pop }] : ['half', { lid: 0.6 - 0.3 * sip }] }) +
      mug(tx, ty + 16, 0.7) + steam(p, tx, ty - 4, { n: 2, h: 16 }) + op(sparkle(150, 56, 8, '#fefcbf') + sparkle(52, 60, 6, '#fefcbf'), pop);
  }),

  // Santa: December. Hulu flies in with a Santa hat, carrying a present in its talons, wings beating,
  // fairy lights blinking across the top, snow falling.
  santa: mood(3, (p) => {
    const fl = wave(p, 4);
    const y = -24 + 4 * wave(p, 2);
    const giftS = line('M84 186 L92 192 M116 186 L108 192', '#e2e8f0', 1.4) + gift(100, 216, 0.75, '#e53e3e', '#f6c945');
    return lights(p) + shadow(100, 38, 0.3, 192) + owl({ y, wingL: 100 + 50 * fl, wingR: 100 + 50 * fl, hat: santaHat(100, 76, 0.95, wave(p, 2)),
      eyes: ['happy'], beak: 0.3, footL: 3, footR: 3, over: giftS }) + snow(p, { n: 14, seed: 141 });
  }),

  // Pumpkin: Halloween. Behind a glowing jack-o'-lantern, Hulu's eyes glow yellow in the dark and its head
  // turns slowly all the way round, spooky; bats flutter across the moon.
  pumpkin: mood(3, (p) => {
    const th = p * TAU;
    let bats = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      bats += bat(-10 + u * 220, 30 + i * 18 + 8 * Math.sin(TAU * u * 2), 0.9, wave(p, 6, i / 3));
    }
    return moon(40, 34, 16, '#fefcbf', BG) + bats + veil('#553c9a', 0.12) +
      owl({ y: 14, turn: Math.sin(th), backView: Math.cos(th) < 0, col: mix(BODY, '#2d2440', 0.4), belly: mix(BELLY, '#2d2440', 0.4), disc: '#4a3b5c',
        eyeCol: '#f6e05e', glow: 0.7 + 0.3 * wave(p, 3), tufts: -8, beak: 0.4 * bump(p, 0.85, 0.98) }) +
      pumpkin(100, 198, 1.9, 0.6 + 0.4 * wave(p, 3));
  }),

  // Party: a birthday. Party hat between the tufts, a party horn unrolling from the beak, a balloon tied to a
  // talon bobbing above, hopping and clapping its wings, confetti.
  party: mood(3, (p) => {
    const h = hop(p, 2);
    const L = bump(fract(p * 2), 0.1, 0.5);
    const bx = 36 + 6 * wave(p, 1);
    const by = 62 + 4 * wave(p, 2);
    return confetti(p, { n: 18, seed: 151 }) + balloon(bx, by, 76, 180 - 8 * h, '#f56565') + shadow(100, 52 - 10 * h) +
      owl({ y: -8 * h, wingL: -30 + 60 * hop(p, 4), wingR: -30 + 60 * hop(p, 4), eyes: ['happy'], beak: 0.3 * L, tufts: -8,
        hat: partyHat(100, 68, 0.8, -6 + 6 * wave(p, 2)), faceTop: horn(L) });
  }),

  // New Year: fireworks. Hulu's head follows each rocket up and across the sky, the big eyes catching each
  // burst's colour, wings clapping at every bang.
  new_year: mood(3, (p) => {
    const xs = [40, 160, 100];
    const ys = [44, 50, 28];
    const cols = ['#f56565', '#4fd1c5', '#f6c945'];
    let fw = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p - i / 3);
      if (u < 0.25) fw += circle(xs[i], lerp(170, ys[i], u / 0.25), 2, '#fefcbf') + op(line(`M${xs[i]} ${lerp(170, ys[i], u / 0.25)} v14`, '#fefcbf', 1.4), 0.5);
      fw += firework(xs[i], ys[i], 30, seg(u, 0.25, 0.9), cols[i], 12);
    }
    const k = step(p, 3);
    const e = ease(seg(fract(p * 3), 0, 0.2));
    const tx = lerp(xs[(k + 2) % 3], xs[k], e);
    const life = bump(fract(p * 3), 0.25, 0.9);
    return stars(p, 161) + fw + shadow() + owl({ turn: ((tx - 100) / 60) * 0.6, fy: -4, tilt: ((tx - 100) / 60) * -6,
      disc: mix(DISC, cols[k], 0.35 * life), eyes: ['wide', { pupil: 0.5, look: [((tx - 100) / 60) * 3, -3] }], beak: 0.4 * life,
      wingL: 30 * bump(fract(p * 3), 0.25, 0.45), wingR: 30 * bump(fract(p * 3), 0.25, 0.45) });
  }),

  // Prankster: April Fools'. Hulu stands with its head turned right round, fake eyes painted on the back
  // of its head; the real face swings round with a wink and a giggle, then turns away again.
  prankster: mood(3, (p) => {
    const ang = 180 + 180 * ease(seg(p, 0.3, 0.4)) + 180 * ease(seg(p, 0.78, 0.9));
    const turn = Math.sin(rad(ang));
    const back = Math.cos(rad(ang)) < 0;
    const gig = bump(p, 0.42, 0.76);
    const fake = circle(84, 108, 9, '#f7fafc') + circle(116, 108, 9, '#f7fafc') + circle(84 + 2 * wave(p, 3), 108, 4.5, DARK) +
      circle(116 + 2 * wave(p, 3), 108, 4.5, DARK) + line('M88 126 q12 8 24 0', DARK, 2.4);
    return shadow() + owl({ turn, backView: back, backTop: fake, rot: 3 * wave(p, 12) * gig, eyeL: ['happy'], eyeR: ['open'],
      beak: 0.3 * Math.abs(wave(p, 10)) * gig, tufts: -6 }) +
      op(sparkle(150, 70, 6, '#fefcbf') + sparkle(48, 76, 5, '#fefcbf'), gig);
  }),

  // Lazy: Sunday afternoon. Leaning back on a big cushion, one wing behind the head, the other patting its
  // belly, eyes half shut; each breath out lifts a little feather off its beak.
  lazy: mood(3, (p) => {
    const b = Math.max(0, wave(p, 1));
    return sun(170, 28, 12, (p * TAU) / 10) + ellipse(62, 150, 52, 34, '#9f7aea') + ellipse(62, 146, 40, 24, '#b794f4') + shadow(106, 58) +
      owl({ x: 6, rot: -20, wingsBack: 'L', wingL: 150, wingR: -32 + 6 * hop(p, 2), eyes: ['half', { lid: 0.6, look: [1, 0] }], tufts: 12, footR: 8, beak: 0.1 * b,
        faceTop: plume(100, 128 - 14 * b, 0.9, 80 + 20 * b) });
  }),

  // Hello: someone arrives. Hulu hoots a greeting with a little hop, waves a wing high, tilts its head and
  // winks; a heart floats up from the beak.
  hello: mood(3, (p) => {
    const u = fract(p);
    const hoot = bump(p, 0.08, 0.32);
    const wink = bump(p, 0.45, 0.62) > 0.3;
    return shadow() + owl({ y: -6 * bump(p, 0.05, 0.25), wingL: 140 + 25 * wave(p, 3), wingR: 4, tilt: -10 * bump(p, 0.3, 0.9), tufts: -10,
      eyeL: ['happy'], eyeR: wink ? ['closed'] : ['open'], beak: 0.7 * hoot }) +
      op(burst(118, 132, 10, 16, 5, '#fefcbf', 2, -0.6), hoot) + op(heart(140 + 10 * Math.sin(TAU * u), 120 - u * 80, 14, '#f687b3'), Math.sin(Math.PI * u));
  }),

  // Bored: nothing all day. Hulu blows a loose feather up into the air and follows it with half-shut eyes
  // as it drifts back down onto its beak... and again; the wall clock ticks.
  bored: mood(4, (p) => {
    const u = fract(p * 2);
    const fall = seg(u, 0.25, 1);
    const y = u < 0.25 ? lerp(128, 40, ease(seg(u, 0.03, 0.25))) : lerp(40, 128, fall);
    const x = 100 + 18 * Math.sin(TAU * fall * 2);
    return hourglassClock(168, 30, 12, step(p, 8) / 8) + shadow() +
      owl({ eyes: ['half', { lid: 0.55, look: [clamp((x - 100) / 8, -2, 2), clamp((y - 110) / 25, -3, 1)] }], beak: 0.5 * bump(u, 0, 0.12), tufts: 18,
        tilt: 6, sq: 0.02 * wave(p, 1) }) + plume(x, y, 1, 30 * Math.sin(TAU * fall * 2) + 90);
  }),

  // Content: nothing to report. Swaying gently on its branch, slow blinks one eye at a time, a tuft twitch,
  // a happy fluff-shake of the feathers, fireflies drifting in the dark.
  content: mood(3, (p) => {
    const fl = bump(p, 0.78, 0.92);
    return stars(p, 171) + twinkles(p, { n: 4, seed: 172, area: { x0: 20, x1: 180, y0: 90, y1: 160 }, col: '#d9f99d', size: 3 }) + branch() +
      owl({ rot: 3 * wave(p, 1) + 3 * wave(p, 10) * fl, puff: 0.6 * fl, tuftL: -10 * bump(p, 0.4, 0.48), tuftR: 0,
        eyeL: ['open', { blink: bump(p, 0.16, 0.28) }], eyeR: ['open', { blink: bump(p, 0.56, 0.68) }] });
  }),
};

function popKernel(x, y) {
  return circle(x, y, 4, '#fffbea') + circle(x + 2.5, y - 2, 3, '#fffbea') + circle(x + 0.5, y + 1, 1.6, '#faf089');
}

export default { id: 'hulu', name: { fr: 'Hulu', en: 'Hulu' }, bg: BG, moods };
