// Minou: a ginger house cat, a bit of a diva (2026-12-17 mock-up). The big round
// head is the body, with pointed ears, forehead stripes, whiskers and a tail.
// Its moods play on cat body language: ears, tail, whiskers, kneading, pouncing.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, flake, drop, bolt, puff, cloud, bubble,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  pumpkin, bat, thermometer, wifi, gear, warning, sun, moon, firework,
} from '../kit.js';

const BG = '#1c1e2b';
const FUR = '#f6ad55';
const FUR_D = '#dd6b20';
const EAR_IN = '#fbb6ce';
const NOSE = '#e05570';
const WHISK = '#744210';
const BELLY = '#fde3c1';
const SICK = '#d4c26a';
const BLACK = '#2d3748';

const poly = (a) => 'M' + a.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';
const deg = (a) => (a * Math.PI) / 180;
// Bounce helper: 0 on the ground, 1 at the top, k hops per loop.
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));

function shadow(cx = 100, rx = 55, o = 0.35, y = 183) {
  return ellipse(cx, y, rx, 7, '#000000', `opacity="${o}"`);
}

// ---------- the cat ----------

// Amber cat eyes with vertical slit pupils. o: slit 0..1 (pupil width), look, blink, iris.
function catEyes(x1, x2, y, r, o = {}) {
  const [lx, ly] = o.look ?? [0, 0];
  const sy = Math.max(0.08, 1 - clamp(o.blink ?? 0));
  const w = r * (0.18 + 0.75 * (o.slit ?? 0.15));
  const one = (x) => g(ellipse(0, 0, r * 1.05, r * 1.15, o.iris ?? '#d6e05a', `stroke="${DARK}" stroke-width="${r * 0.2}"`) +
    ellipse(lx, ly, w, r * 0.95, DARK) + circle(lx + w * 0.3 + r * 0.25, ly - r * 0.45, r * 0.22, '#ffffff'),
  `translate(${x} ${y}) scale(1 ${sy})`);
  return one(x1) + one(x2);
}

// Head = body of the mock-up, drawn around (0, 0) with radius 52, then placed.
// o: x, y, s, tilt, fur, dk, earL/earR (deg, + = flattened outwards), fluff 0..1,
// face [dx, dy], eyes/eyeL/eyeR [type, opts] ('cat' = slit eyes), brows, mouth [type, opts]
// ('w' = cat mouth, 'fangs' = wide open with fangs), mw, whisk (deg, + = droop), blush, over().
function head(o) {
  const fur = o.fur ?? FUR;
  const dk = o.dk ?? FUR_D;
  const [fx, fy] = o.face ?? [0, 0];
  const ear = (side, a) => {
    const P = [[-44, -28], [-38, -76], [-6, -46]].map(([x, y]) => [-side * x, y]);
    const I = [[-36, -38], [-33, -62], [-16, -46]].map(([x, y]) => [-side * x, y]);
    return g(path(poly(P), fur, `stroke="${dk}" stroke-width="3" stroke-linejoin="round"`) + path(poly(I), o.earIn ?? EAR_IN),
      `rotate(${side * a} ${side * 25} -37)`);
  };
  let s = ear(-1, o.earL ?? 0) + ear(1, o.earR ?? 0);
  if (o.fluff) {
    const pts = [];
    for (let i = 0; i < 30; i++) {
      const a = (i * TAU) / 30;
      const r = i % 2 ? 52 : 52 + 8 * o.fluff;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    s += path(poly(pts), fur);
  } else {
    s += circle(0, 0, 52, fur);
  }
  s += line('M-8 -48 l2 12 M0 -50 v13 M8 -48 l-2 12', dk, 4);
  if (o.under) s += o.under();
  const ey = -8 + fy;
  const one = ([t, eo = {}], x1, x2) => (t === 'cat' ? catEyes(x1, x2, ey, 8, eo) : eyes(x1, x2, ey, t, { r: 8, skin: fur, ...eo }));
  if (o.blush !== 0) s += blush(-32 + fx, 32 + fx, 10 + fy, 7, '#f687b3', o.blush ?? 0.4);
  if (o.brows) s += brows(-20 + fx, 20 + fx, ey, o.brows[0], { r: 8, ...(o.brows[1] ?? {}) });
  if (o.eyeL) s += one(o.eyeL, -20 + fx, -20 + fx) + one(o.eyeR, 20 + fx, 20 + fx);
  else s += one(o.eyes ?? ['open'], -20 + fx, 20 + fx);
  s += path(poly([[-5 + fx, 6 + fy], [5 + fx, 6 + fy], [fx, 12 + fy]]), o.nose ?? NOSE);
  const [mt, mo = {}] = o.mouth ?? ['w'];
  if (mt === 'w') s += line(`M${fx} ${12 + fy} v3 M${fx - 8} ${14 + fy} q4 5 8 0 q4 5 8 0`, DARK, 2.4);
  else if (mt === 'fangs') {
    const op1 = mo.open ?? 1;
    const h = 4 + 22 * op1;
    s += ellipse(fx, 16 + fy + h / 2, 7 + 7 * op1, h / 2 + 1, DARK) + ellipse(fx, 16 + fy + h * 0.8, 6 * op1, 3 * op1 + 0.5, '#e05570') +
      op(path(`M${fx - 9} ${17 + fy} l2.5 6 l2.5 -6 Z M${fx + 4} ${17 + fy} l2.5 6 l2.5 -6 Z`, '#ffffff'), op1 > 0.3 ? 1 : 0);
  } else s += mouth(fx, 18 + fy, o.mw ?? 8, mt, mo);
  const wl = o.whisk ?? 0;
  const wc = o.whiskCol ?? WHISK;
  s += g(line('M-40 8 h-22 M-40 14 l-20 6', wc, 2), `translate(${fx} ${fy}) rotate(${-wl} -40 11)`) +
    g(line('M40 8 h22 M40 14 l20 6', wc, 2), `translate(${fx} ${fy}) rotate(${wl} 40 11)`);
  if (o.over) s += o.over();
  return g(s, `translate(${o.x} ${o.y}) rotate(${o.tilt ?? 0}) scale(${o.s ?? 1})`);
}

// Tail as a chain of segments: heading a0 (deg, 0 = up, -90 = left) turning by `bend`
// along its length (pw > 1 curls the tip), plus a travelling wiggle.
function tail(t, col) {
  const { x, y, a0 = 0, bend = 0, len = 50, w = 10, wig = 0, ph = 0, pw = 1, n = 12 } = t;
  let px = x;
  let py = y;
  let d = `M${x} ${y}`;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const h = deg(a0 + bend * Math.pow(u, pw) + wig * u * Math.sin(TAU * (ph + u * 0.6)));
    px += (Math.sin(h) * len) / n;
    py -= (Math.cos(h) * len) / n;
    d += ` L${px} ${py}`;
  }
  return line(d, t.col ?? col, w);
}

const POSES = {
  sit: { hx: 100, hy: 128, hs: 1, paws: [[78, 180], [122, 180]], tail: { x: 62, y: 178, a0: -72, bend: 90, len: 50 } },
  stand: {
    hx: 100, hy: 90, hs: 0.7, paws: [[86, 180, 12, 6], [114, 180, 12, 6]], tail: { x: 80, y: 168, a0: -80, bend: 80, len: 46 },
    body: (fur) => ellipse(100, 146, 30, 34, fur) + ellipse(100, 152, 18, 24, BELLY),
  },
  loaf: {
    hx: 100, hy: 120, hs: 0.78, paws: [[84, 182, 10, 5], [116, 182, 10, 5]],
    tail: { x: 160, y: 176, a0: -88, bend: 50, pw: 2, len: 56, front: true },
    body: (fur) => ellipse(100, 160, 64, 24, fur),
  },
  flat: {
    hx: 100, hy: 140, hs: 0.72, paws: [[52, 180], [148, 180]], tail: { x: 168, y: 172, a0: 80, bend: 20, len: 30 },
    body: (fur) => ellipse(100, 166, 74, 17, fur),
  },
  curl: {
    hx: 72, hy: 146, hs: 0.58, tilt: -15, paws: [], tail: { x: 166, y: 164, a0: 240, bend: 70, len: 92, w: 12, front: true },
    body: (fur, dk) => ellipse(108, 154, 62, 28, fur) + line('M120 130 q8 10 4 22 M138 132 q8 10 4 22 M154 140 q6 8 2 18', dk, 4),
  },
};

// The whole cat. o: pose, cx, base, rot (around the base), sx, sy, hx/hy/hs/headDx/headDy/tilt,
// tail {...} | false, paws [[x, y, rx, ry]], arms [{ f: [x, y], t: [x, y] }], back(), front(), plus head options.
function cat(o = {}) {
  const fur = o.fur ?? FUR;
  const dk = o.dk ?? FUR_D;
  const P = POSES[o.pose ?? 'sit'];
  let s = o.back ? o.back() : '';
  const t = o.tail === false ? null : { ...P.tail, ...(o.tail ?? {}) };
  if (t && !t.front) s += tail(t, dk);
  if (P.body) s += P.body(fur, dk);
  s += head({ ...o, x: (o.hx ?? P.hx) + (o.headDx ?? 0), y: (o.hy ?? P.hy) + (o.headDy ?? 0), s: o.hs ?? P.hs, tilt: o.tilt ?? P.tilt ?? 0 });
  for (const [x, y, rx = 14, ry = 7] of o.paws ?? P.paws) {
    s += ellipse(x, y, rx, ry, fur) + line(`M${x - rx * 0.3} ${y + ry * 0.1} v${ry * 0.6} M${x + rx * 0.3} ${y + ry * 0.1} v${ry * 0.6}`, dk, 1.5);
  }
  for (const a of o.arms ?? []) {
    const d = `M${a.f[0]} ${a.f[1]} Q${(a.f[0] + a.t[0]) / 2 + (a.bx ?? 0)} ${(a.f[1] + a.t[1]) / 2 + (a.by ?? 4)} ${a.t[0]} ${a.t[1]}`;
    s += line(d, dk, 13) + line(d, fur, 9.5) + circle(a.t[0], a.t[1], 7, fur, `stroke="${dk}" stroke-width="2"`);
  }
  if (t && t.front) s += tail(t, dk);
  if (o.front) s += o.front();
  const cx = o.cx ?? 100;
  const base = o.base ?? 182;
  return g(s, `translate(${cx - 100} ${base - 182}) rotate(${o.rot ?? 0} 100 182) translate(100 182) scale(${o.sx ?? 1} ${o.sy ?? 1}) translate(-100 -182)`);
}

// ---------- props only Minou uses ----------

function washer(x, y, on) { // bottom-left corner
  return rect(x, y - 54, 46, 54, '#e2e8f0', 5) + rect(x + 4, y - 50, 38, 8, '#cbd5e0', 2) +
    circle(x + 23, y - 22, 15, '#a0aec0') + circle(x + 23, y - 22, 11, '#4a5568') +
    circle(x + 36, y - 46, 3, on ? '#68d391' : '#276749') + line(`M${x + 6} ${y - 47} l2 2 l4 -4`, on ? '#68d391' : '#a0aec0', 1.5);
}
function detector(x, y, on) {
  return rect(x - 14, y, 28, 8, '#e2e8f0', 3) + circle(x, y + 11, 4, on ? '#f56565' : '#742a2a') +
    op(burst(x, y + 11, 7, 13, 8, '#f56565', 1.6), on ? 1 : 0);
}
function fish(x, y, s = 1, rot = 0, bite = 0) { // centre, faces left
  let b = path('M-14 0 Q-4 -9 8 -2 L16 -8 L14 0 L16 8 L8 2 Q-4 9 -14 0 Z', '#90cdf4') + circle(-8, -1.5, 1.4, DARK) +
    line('M-2 -5 q2 5 0 10', '#4299e1', 1.2);
  if (bite > 0) b += circle(-14, 0, 6 * bite, BG);
  return g(b, `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}
function battery(x, y, on) { // vertical, nearly empty
  return rect(x - 8, y - 16, 16, 30, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x - 4, y - 20, 8, 4, '#e2e8f0', 1.5) +
    op(rect(x - 5, y + 5, 10, 6, '#f56565', 1.5), on ? 1 : 0.25);
}
function suitcase(x, y, part) { // bottom centre; 'back' = open lid, 'front' = case
  if (part === 'back') return rect(x - 62, y - 96, 124, 64, '#2b6cb0', 8) + rect(x - 56, y - 90, 112, 52, '#3182ce', 5) + rect(x - 10, y - 104, 20, 10, 'none', 3, 'stroke="#1a365d" stroke-width="3"');
  return rect(x - 64, y - 36, 128, 36, '#2b6cb0', 7) + rect(x - 64, y - 36, 128, 6, '#2c5282', 3) +
    rect(x - 40, y - 26, 14, 10, '#f6e05e', 2) + circle(x + 34, y - 18, 6, '#f56565');
}
function lilo(x, y, w) { // centre top
  let st = '';
  for (let i = 0; i < 5; i++) st += rect(x - w / 2 + 8 + i * ((w - 16) / 5), y + 2, (w - 16) / 10, 12, '#fefcbf', 2);
  return rect(x - w / 2, y, w, 16, '#ed64a6', 8) + st;
}
function penguin(x, y, s, flap) { // lying on its belly, sliding, facing left
  return g(ellipse(0, 0, 18, 8, BLACK) + ellipse(-2, 3, 14, 5, '#f7fafc') + circle(-16, -4, 6, BLACK) + circle(-18, -5, 1.4, '#ffffff') +
    path('M-22 -3 l-6 2 l6 1 Z', '#ed8936') + path(`M2 -6 l10 ${-6 - 4 * flap} l2 6 Z`, BLACK) + path('M16 0 l6 -3 v6 Z', '#ed8936'),
  `translate(${x} ${y}) scale(${s})`);
}
function phone(x, y, pulse) {
  return rect(x - 13, y - 44, 26, 44, '#2d3748', 5) + rect(x - 10, y - 40, 20, 32, '#4a5568', 2) +
    path(`M${x - 5} ${y - 26} q0 -4 4 -4 l2 3 l-2 2 q1 3 4 4 l2 -2 l3 2 q0 4 -4 4 q-9 -1 -9 -9 Z`, '#fc8181') +
    circle(x + 12, y - 43, 6 + pulse, '#e53e3e') + line(`M${x + 11} ${y - 45} l1.5 -1.5 v6`, '#ffffff', 1.5);
}
function dndSign(x, y, rot) { // hanging from (x, y)
  return g(line('M0 0 L-10 14 M0 0 L10 14', '#a0aec0', 1.5) + rect(-20, 14, 40, 24, '#2c5282', 5) +
    moon(-8, 26, 6, '#fefcbf', '#2c5282') + line('M2 22 h12 M2 30 h9', '#e2e8f0', 2.5), `translate(${x} ${y}) rotate(${rot})`);
}
function box(x, y, w, h, part, flap = 0) { // cardboard box, bottom centre
  if (part === 'back') {
    return path(`M${x - w / 2} ${y - h} l${-14} ${-18 - flap * 4} l${10} 0 Z`, '#b7791f') + path(`M${x + w / 2} ${y - h} l14 ${-18 + flap * 4} l-10 0 Z`, '#b7791f') +
      rect(x - w / 2, y - h - 8, w, 10, '#975a16');
  }
  return rect(x - w / 2, y - h, w, h, '#d69e2e', 3) + line(`M${x - w / 2 + 6} ${y - h + 4} H${x + w / 2 - 6}`, '#b7791f', 2) +
    rect(x - 12, y - h, 24, h, '#c99a3a') + line(`M${x - 20} ${y - 18} l10 0 M${x + 10} ${y - 18} l10 0`, '#975a16', 2);
}
function toyMouse(x, y, s = 1, squeak = 0) {
  return g(path('M-12 0 Q-12 -10 0 -10 Q12 -10 14 0 Z', '#a0aec0') + circle(-6, -10, 4, '#cbd5e0') + circle(-12, -2, 1.2, DARK) +
    line('M14 -2 q8 -6 12 2', '#718096', 1.5) + line('M2 -10 v-5 M-1 -15 h6', '#f6c945', 2) +
    op(burst(-14, -8, 4, 9, 5, '#f6c945', 1.4, 3.6), squeak), `translate(${x} ${y}) scale(${s})`);
}
function leaf(x, y, rot, col = '#68d391') {
  return g(path('M-7 0 Q0 -6 7 0 Q0 6 -7 0 Z', col) + line('M-6 0 H6', '#2f855a', 0.8), `translate(${x} ${y}) rotate(${rot})`);
}
function balloon(x, y, sx, col = '#f56565') { // knot at (x, y), string goes to (sx, y + 50)
  return line(`M${x} ${y} Q${x + 6} ${y + 25} ${sx} ${y + 50}`, '#e2e8f0', 1.2) +
    ellipse(x, y - 18, 14, 18, col) + path(`M${x - 3} ${y + 1} h6 l-3 -4 Z`, col) + ellipse(x - 5, y - 24, 3, 5, '#ffffff', 'opacity="0.5"');
}
function bauble(x, y, rot, col = '#e53e3e') { // hanging from (x, y) on a string, swinging
  return g(line('M0 0 V40', '#e2e8f0', 1.2) + rect(-3, 38, 6, 5, '#f6c945', 1) + circle(0, 52, 10, col) + ellipse(-3, 48, 2.5, 4, '#ffffff', 'opacity="0.6"'),
    `translate(${x} ${y}) rotate(${rot})`);
}
function lights(p, y) { // string lights along the top
  let s = line(`M0 ${y} Q50 ${y + 14} 100 ${y} Q150 ${y + 14} 200 ${y}`, '#2f855a', 1.6);
  const cols = ['#f56565', '#f6c945', '#68d391', '#63b3ed'];
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 22.5;
    const yy = y + 7 * Math.sin((Math.PI * (x % 100)) / 100) + 4;
    const on = 0.35 + 0.65 * (0.5 + 0.5 * wave(p, 2, i * 0.37));
    s += op(ellipse(x, yy, 3, 4.5, cols[i % 4]), on);
  }
  return s;
}
function heatWaves(p, x0, x1, y) {
  let s = '';
  for (let i = 0; i < 4; i++) {
    const u = fract(p * 2 + i / 4);
    const x = lerp(x0, x1, i / 3);
    s += op(line(`M${x} ${y - u * 30} q4 -5 0 -10 q-4 -5 0 -10`, '#feb2b2', 2), Math.sin(Math.PI * u) * 0.8);
  }
  return s;
}
function purr(p, x, y, side) { // little "rrr" vibration arcs beside the cheek
  let s = '';
  for (let i = 0; i < 2; i++) {
    const u = fract(p * 3 + i / 2);
    s += op(line(`M${x + side * (4 + u * 10)} ${y - 6} q${side * 4} 6 0 12`, '#fbd38d', 2), Math.sin(Math.PI * u));
  }
  return s;
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open, a draught blows in. Fur puffed up, ears flat, tail wrapped over the paws, chattering, frost.
  shiver: mood(3, (p) => {
    const j = 1.6 * wave(p, 24);
    let gusts = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      gusts += op(line(`M${-20 + u * 240} ${40 + i * 28} q12 -5 24 0 t24 0`, '#bee3f8', 2), Math.sin(Math.PI * u) * 0.7);
      gusts += flake(-10 + fract(p + rnd(i, 7)) * 220, 30 + rnd(i, 9) * 100 + 6 * wave(p, 3, i * 0.3), 3, '#e2f0fb');
    }
    const bu = fract(p * 1.5);
    return gusts + shadow(100 + j) + cat({
      cx: 100 + j, fur: '#f0b27a', fluff: 1, earL: 38, earR: 38, whisk: 14 + 3 * wave(p, 12),
      eyes: ['squint'], mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 12) }], mw: 8, blush: 0.6,
      tail: { x: 140, y: 178, a0: -92, bend: 25, pw: 2, len: 62, front: true, wig: 4, ph: p * 6 },
      over: () => path('M-30 -42 q10 -10 30 -10 q20 0 30 10 q-8 4 -14 0 q-6 5 -12 0 q-8 5 -14 0 q-8 5 -20 0 Z', '#e2f0fb', 'opacity="0.85"'),
    }) + op(puff(116 + bu * 30, 146 - bu * 10, 3 + bu * 5, '#e2e8f0'), Math.sin(Math.PI * bu) * 0.7);
  }),

  // Sick: queasy, green-tinged fur, heaves three times then coughs up a hairball that rolls away.
  sick: mood(3, (p) => {
    const hv = p < 0.45 ? Math.abs(Math.sin((Math.PI * p) / 0.15)) : 0;
    const out = seg(p, 0.45, 0.6);
    const relief = seg(p, 0.6, 0.7) * (1 - seg(p, 0.92, 1));
    const o = {
      fur: SICK, sx: 1 + 0.05 * hv, sy: 1 - 0.08 * hv, headDy: 0, earL: 25 + 10 * hv, earR: 25 + 10 * hv, whisk: 18,
      eyes: hv > 0.3 || (out > 0 && out < 1) ? ['closed'] : ['half', { lid: 0.55 }], brows: ['worried'],
      mouth: out > 0 && out < 1 ? ['o', { open: 1 }] : hv > 0.3 ? ['o', { open: 0.5 }] : ['wavy', { k: p * TAU * 2 }], blush: 0,
      tail: { a0: -95, bend: 40, len: 50, wig: 6, ph: p },
    };
    let ball = '';
    if (out > 0) {
      const r = seg(p, 0.6, 0.95);
      const x = 100 + 40 * out + 40 * r;
      const y = out < 1 ? 150 + 28 * out * out - 14 * Math.sin(Math.PI * out) : 176;
      ball = op(g(circle(0, 0, 7, '#b7791f') + line('M-5 -2 q3 -4 6 0 M-3 3 q4 -3 7 1', '#975a16', 1.4), `translate(${x} ${y}) rotate(${r * 360})`), 1 - seg(p, 0.85, 0.97));
    }
    return shadow(100) + cat(o) + ball + op(drop(146, 92, 8, '#90cdf4'), relief) +
      op(line('M60 60 q6 -6 12 0 t12 0 M128 56 q6 -6 12 0 t12 0', '#9ae6b4', 2), hv * 0.7);
  }),

  // Panic: smoke! Two spooked vertical jumps with every paw splayed, bottle-brush tail, detector flashing.
  panic: mood(3, (p) => {
    const j = Math.max(bump(p, 0.02, 0.34), bump(p, 0.52, 0.84));
    const cx = 100 + 26 * Math.sin(TAU * p);
    const fl = 8 * wave(p, 8);
    let smoke = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + i / 5);
      smoke += op(cloud(20 + i * 40 + 10 * wave(p, 1, i * 0.2), 40 - u * 16, 12 + 4 * u, '#4a5568'), 0.35 + 0.35 * Math.sin(Math.PI * u));
    }
    return smoke + detector(100, 0, wave(p, 6) > 0) + shadow(cx, 55 - 22 * j, 0.35 - 0.15 * j) + cat({
      cx, base: 182 - 48 * j, fluff: 1, earL: 45, earR: 45, whisk: -20,
      eyes: ['wide', { pupil: 0.35 }], mouth: ['scream', { open: 0.7 + 0.3 * j }], mw: 9, blush: 0,
      paws: [[72 - 10 * j, 182 + 4 * j], [128 + 10 * j, 182 + 4 * j]],
      arms: [{ f: [62, 140], t: [34 - 6 * j, 118 - 14 * j + fl] }, { f: [138, 140], t: [166 + 6 * j, 118 - 14 * j - fl] }],
      tail: { x: 64, y: 170, a0: -20, bend: 15, len: 54, w: 18, wig: 8, ph: p * 8 },
    }) + glyphBang(100 + (cx - 100) * 1.2, 26 - 10 * j, 18, '#f6c945');
  }),

  // Tired: low battery. Loafed, head nodding lower and lower, eyelids sinking, then a startle with ears up.
  tired: mood(4, (p) => {
    const d = p < 0.7 ? ease(p / 0.7) : 1 - ease(seg(p, 0.72, 0.8));
    const st = bump(p, 0.7, 0.86);
    return shadow(100, 66) + cat({
      pose: 'loaf', headDy: 12 * d, tilt: 10 * d, earL: 20 * d - 12 * st, earR: 26 * d - 12 * st, whisk: 16 * d,
      eyes: st > 0.4 ? ['wide', { pupil: 0.5 }] : ['half', { lid: 0.35 + 0.6 * d }], mouth: [st > 0.4 ? 'o' : 'w', { open: 0.5 }], blush: 0.25,
    }) + battery(170, 40, wave(p, 4) > 0) + op(burst(100, 70, 48, 58, 6, '#f6c945', 2, -1.4), st);
  }),

  // Impatient: the washing is done and nobody empties it. Glare at the washer, tail lashing, a paw tapping, huffs.
  impatient: mood(3, (p) => {
    const lash = wave(p, 3);
    const tap = Math.max(0, wave(p, 6));
    const thump = Math.abs(lash) > 0.92 ? 1 : 0;
    const hf = fract(p * 3);
    return washer(4, 182, wave(p, 3) > 0) + shadow(112) + cat({
      cx: 112, eyes: ['half', { lid: 0.45, look: [-3, 0] }], brows: ['angry'], mouth: ['flat'], blush: 0.2, earL: 10, earR: 18,
      tail: { x: 150, y: 176, a0: 90 + 30 * lash, bend: -40 * lash, len: 48 }, paws: [[78, 180], [122, 180 - 7 * tap]],
    }) + op(burst(165 + 20 * Math.sign(lash), 176, 4, 10, 5, '#e2e8f0', 1.6), thump) +
      op(puff(82 - hf * 14, 140 - hf * 4, 2 + hf * 4, '#e2e8f0'), Math.sin(Math.PI * hf) * 0.6);
  }),

  // Dance: the washing machine spins. Up on its hind legs, paws high, hips swaying, tail a metronome.
  dance: mood(3, (p) => {
    const sw = wave(p, 2);
    const b = hop(p, 4);
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(40 + i * 55 + 8 * Math.sin(TAU * u), 70 - u * 50, 10, ['#f6c945', '#fbb6ce', '#90cdf4'][i]), Math.sin(Math.PI * u));
    }
    return notes + shadow(100, 40) + cat({
      pose: 'stand', base: 182 - 5 * b, rot: 8 * sw, tilt: -10 * sw, eyes: ['happy'], mouth: ['grin', { open: 0.7 }], mw: 7,
      arms: [{ f: [78, 128], t: [62 + 6 * sw, 74 - 8 * wave(p, 4)] }, { f: [122, 128], t: [138 + 6 * sw, 74 + 8 * wave(p, 4)] }],
      paws: [[86, 180 - 6 * Math.max(0, wave(p, 2)), 12, 6], [114, 180 - 6 * Math.max(0, -wave(p, 2)), 12, 6]],
      tail: { a0: -40 * sw - 10, bend: 40, len: 48, ph: p * 2, wig: 10 },
    }) + washer(150, 182, true);
  }),

  // Soaked: hot water pours from a leaking pipe on its head; ears flat, grumpy, then a big wet-dog shake spraying drops.
  soaked: mood(3, (p) => {
    const flow = 1 - seg(p, 0.55, 0.6) + seg(p, 0.92, 0.99);
    const shake = bump(p, 0.6, 0.92);
    const r = 14 * shake * wave(p, 18);
    let stream = '';
    if (flow > 0.02) {
      for (let i = 0; i < 3; i++) stream += line(`M${92 + i * 8} 22 Q${94 + i * 6 + 2 * wave(p, 6, i * 0.3)} 50 ${90 + i * 10} 76`, '#90cdf4', 3, `opacity="${0.8 * flow}"`);
    }
    let spray = '';
    for (let i = 0; i < 10; i++) {
      const u = fract(p * 6 + i / 10);
      const a = (i * TAU) / 10 + 0.3;
      spray += op(drop(100 + Math.cos(a) * (50 + 40 * u), 128 + Math.sin(a) * (50 + 40 * u), 6, '#90cdf4'), shake * (1 - u));
    }
    let drips = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      drips += op(drop(70 + i * 30, 172 + u * 8, 5, '#90cdf4'), (1 - u) * (1 - shake));
    }
    return rect(70, 0, 60, 14, '#a0aec0', 3) + rect(96, 12, 16, 10, '#718096', 2) + stream + steam(p, 100, 60, { col: '#e2e8f0' }) +
      shadow(100) + ellipse(100, 184, 60, 6, '#4299e1', 'opacity="0.35"') +
      cat({
        fur: '#e8a050', rot: r, sx: 0.92, earL: 55 * (1 - shake) + 10, earR: 55 * (1 - shake) + 10, whisk: 25,
        eyes: shake > 0.3 ? ['squint'] : ['half', { lid: 0.5 }], brows: shake > 0.3 ? null : ['angry'],
        mouth: [shake > 0.3 ? 'wavy' : 'pout', { k: p * 40 }], blush: 0, tail: { a0: -100, bend: 20, len: 48, w: 6 },
        over: () => line('M-30 46 v8 M-10 51 v7 M14 50 v8 M34 44 v7', '#e8a050', 4),
      }) + spray + drips;
  }),

  // Sweaty: upstairs is too hot. Sprawled flat on the cool floor, panting with its tongue out, sweaty paw pads, heat waves.
  sweaty: mood(3, (p) => {
    const pant = wave(p, 8);
    let pads = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      pads += op(drop(i ? 154 : 46, 172 + u * 6, 5, '#90cdf4'), 1 - u);
    }
    return heatWaves(p, 30, 170, 90) + thermometer(176, 70, 1, 0.9 + 0.08 * wave(p, 1)) + shadow(100, 80) + cat({
      pose: 'flat', sy: 1 + 0.03 * pant, eyes: ['half', { lid: 0.6 }], mouth: ['tongue', { open: 0.7 + 0.3 * pant }], mw: 11,
      earL: 30, earR: 30, whisk: 20, blush: 0.7, tail: { wig: 10, ph: p },
    }) + pads + op(sparkle(70, 112, 3, '#90cdf4'), 0.5 + 0.5 * pant);
  }),

  // Snack: the kitchen light at night. A paw hooks the fish off the counter, munches it, glances around guiltily.
  snack: mood(3, (p) => {
    const reach = bump(p, 0.08, 0.32);
    const grab = seg(p, 0.2, 0.32);
    const back = 1 - seg(p, 0.85, 0.97);
    const chew = p > 0.32 && p < 0.82;
    const look = 4 * Math.sin(TAU * 2 * seg(p, 0.35, 0.82));
    const fx = grab < 1 ? lerp(160, 120, grab) : 124;
    const fy = grab < 1 ? lerp(120, 150, grab) : 152;
    const bite = seg(p, 0.35, 0.8);
    const counter = rect(140, 128, 70, 56, '#4a5568', 3) + rect(136, 124, 74, 6, '#718096', 2) + ellipse(166, 124, 18, 3, '#e2e8f0');
    const lamp = path('M100 0 V10 M88 18 h24 l-4 -8 h-16 Z', '#e2e8f0') + path('M88 18 L40 190 H170 L112 18 Z', '#fefcbf', 'opacity="0.08"');
    const fishOnPlate = p < 0.2 ? fish(166, 118, 1.1) : op(fish(166, 118, 1.1), seg(p, 0.86, 0.98));
    return veil('#05070c', 0.45) + lamp + counter + fishOnPlate + shadow(96) + cat({
      cx: 96, eyes: ['open', { look: [look, 0], scale: 1.1 }], mouth: chew ? ['chew', { open: 0.5 + 0.5 * wave(p, 10) }] : ['w'],
      earL: chew ? 20 : 0, earR: chew ? 20 : 0, whisk: chew ? 8 * wave(p, 10) : 0,
      arms: reach > 0.02 ? [{ f: [140, 140], t: [lerp(144, 164, reach), lerp(140, 124, reach)] }] : [],
    }) + (grab > 0 && p < 0.82 ? op(fish(fx, fy, 1, -10, bite), back) : '');
  }),

  // Out of breath: one stair climb too many. Collapsed flat at the foot of the stairs, sides heaving, tongue out.
  out_of_breath: mood(3, (p) => {
    const br = wave(p, 4);
    const u = fract(p * 4);
    let stairs = '';
    for (let i = 0; i < 4; i++) stairs += rect(118 + i * 20, 150 - i * 26, 100, 34 + i * 26, i % 2 ? '#4a5568' : '#2d3748', 2);
    return stairs + shadow(86, 76) + cat({
      pose: 'flat', cx: 86, sy: 1 + 0.07 * br, sx: 1 - 0.02 * br, eyes: ['x'], mouth: ['tongue', { open: 1 }], mw: 7,
      earL: 28, earR: 28, whisk: 22, tail: { a0: 90, bend: 0, len: 34, w: 9 }, blush: 0.6,
    }) + op(puff(120 + u * 22, 140 - u * 8, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7) + glyphBang(40, 60 + 2 * br, 18, '#90cdf4');
  }),

  // Popcorn: TV night. Kernels pop out of the bucket; eyes and head follow them, a paw bats one mid-air.
  popcorn: mood(3, (p) => {
    const u = fract(p * 2);
    const kx = 158 - 46 * u;
    const ky = 150 - 90 * Math.sin(Math.PI * u);
    const swat = bump(u, 0.35, 0.6);
    const tv = 0.08 + 0.06 * (0.5 + 0.5 * wave(p, 6));
    return veil('#2b6cb0', tv) + shadow(92) + cat({
      cx: 92, tilt: (kx - 120) / 6, eyes: ['wide', { look: [(kx - 112) / 12, (ky - 110) / 14], pupil: 0.75 }], mouth: ['o', { open: 0.6 }],
      earL: -6, earR: -6, whisk: -6,
      arms: swat > 0.05 ? [{ f: [130, 140], t: [lerp(138, kx + 8, swat), lerp(140, ky + 6, swat)] }] : [],
    }) + kernel(kx, ky, 1.3) + op(kernel(140 - 30 * fract(p * 2 + 0.5), 150 - 50 * Math.sin(Math.PI * fract(p * 2 + 0.5)), 1), 0.8) +
      popcornBucket(166, 184, 0.9);
  }),

  // Homesick: holiday mode. Curled up inside the open suitcase, ears low, dreaming of the family, a tear.
  homesick: mood(4, (p) => {
    const t = fract(p * 1);
    const ty = 124 + 20 * seg(t, 0.2, 0.8);
    return suitcase(100, 186, 'back') + cat({
      base: 168, sy: 0.92, earL: 40, earR: 40, tilt: -6 + 4 * wave(p, 1), eyes: ['half', { lid: 0.5, look: [0, 2] }], brows: ['worried'],
      mouth: ['frown'], mw: 6, whisk: 18, blush: 0.2, tail: { x: 140, y: 150, a0: 110, bend: 60, len: 46, wig: 10, ph: p, front: true },
      paws: [[78, 166], [122, 166]],
    }) + suitcase(100, 186, 'front') + op(drop(80, ty, 6, '#90cdf4'), Math.sin(Math.PI * seg(t, 0.15, 0.85))) +
      bubble(158, 36, 26) + heart(150, 34, 12, '#f687b3') + circle(168, 30, 5, '#f6ad55') + circle(176, 40, 4, '#63b3ed');
  }),

  // Swimsuit: the pool is warm. Lounging on a pink lilo, bobbing; one careful paw dips into the water and flicks it off.
  swimsuit: mood(4, (p) => {
    const bob = 3 * wave(p, 2);
    const dip = bump(p, 0.3, 0.7);
    const flick = bump(p, 0.7, 0.8) * wave(p, 20);
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      rings += op(ellipse(40, 168, 6 + u * 18, 2 + u * 4, 'none', 'stroke="#bee3f8" stroke-width="1.5"'), dip * (1 - u));
    }
    let waves = '';
    for (let i = 0; i < 6; i++) waves += line(`M${i * 36 - 10 + 8 * wave(p, 1)} ${170 + 2 * wave(p, 2, i * 0.2)} q9 -4 18 0`, '#bee3f8', 2);
    return rect(-10, 162, 220, 50, '#3182ce') + waves + lilo(100, 152 + bob, 150) + cat({
      pose: 'flat', base: 152 + bob, sx: 0.9, sy: 0.9, eyes: ['half', { lid: 0.3 }], mouth: ['w'], earL: dip ? -4 : 6, earR: 6,
      arms: [{ f: [56, 168], t: [lerp(46, 40, dip) + flick * 2, lerp(176, 200, dip) - 8 * bump(p, 0.7, 0.8)] }],
      tail: { x: 170, y: 150, a0: 70, bend: -60, len: 36, wig: 14, ph: p * 2 },
    }) + rings + sun(172, 30, 12, p * TAU / 10);
  }),

  // Penguin: pool frost protection on. Skating on the frozen pool, paws splayed, wobbling, as a penguin belly-slides past.
  penguin: mood(4, (p) => {
    const x = 100 + 34 * wave(p, 1);
    const v = cwave(p, 1);
    const pu = fract(p);
    return ellipse(100, 186, 110, 22, '#bee3f8') + line('M30 180 l30 4 M120 190 l36 -4', '#ffffff', 2, 'opacity="0.6"') +
      shadow(x, 50) + cat({
        cx: x, rot: -10 * v, fur: '#f3b066', eyes: ['wide', { look: [3 * v, 0], pupil: 0.5 }], mouth: ['wavy', { k: p * 20 }], mw: 7,
        earL: 25, earR: 25, paws: [[62 - 8 * v, 182], [138 - 8 * v, 182]],
        arms: [{ f: [56, 140], t: [26, 128 + 8 * v] }, { f: [144, 140], t: [174, 128 - 8 * v] }],
        tail: { a0: -60, bend: 0, len: 50, wig: 10, ph: p },
      }) + penguin(230 - 280 * pu, 190, 1.1, wave(p, 4)) + twinkles(p, { n: 5, seed: 54, area: { x0: 10, x1: 190, y0: 20, y1: 90 }, col: '#e2f0fb' });
  }),

  // Nauseous: pool pH out of range. Greenish, head rolling in queasy circles, spiral eyes, cheeks puffed, bubbles.
  nauseous: mood(3, (p) => {
    let bubbles = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + i / 5);
      bubbles += op(circle(30 + i * 36 + 6 * wave(p, 2, i * 0.2), 170 - u * 140, 3 + 3 * rnd(i, 15), 'none', 'stroke="#9ae6b4" stroke-width="2"'), Math.sin(Math.PI * u));
    }
    return bubbles + shadow(100 + 6 * wave(p, 1)) + cat({
      fur: '#c9c46b', cx: 100 + 6 * wave(p, 1), rot: 6 * wave(p, 1), tilt: 8 * wave(p, 1, 0.25), headDy: 4 * cwave(p, 1),
      eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['chew', { open: 0.3 }], mw: 9, earL: 20 + 10 * wave(p, 1), earR: 20 - 10 * wave(p, 1),
      whisk: 16, blush: 0, tail: { a0: -90, bend: 60, len: 50, wig: 12, ph: p },
      over: () => ellipse(-26, 16, 8, 6, '#9ae6b4', 'opacity="0.7"') + ellipse(26, 16, 8, 6, '#9ae6b4', 'opacity="0.7"'),
    });
  }),

  // Worried: the pool pump failed. Crouched low, airplane ears, tail tucked, eyes darting, kneading nervously.
  worried: mood(3, (p) => {
    const dart = 3.5 * clamp(wave(p, 2) * 3, -1, 1);
    const knead = wave(p, 4);
    return warning(166, 40, 1, wave(p, 3) > 0 ? '#f6c945' : '#c49b23') + gear(166, 88, 14, '#a0aec0', (TAU / 8) * ease(fract(p * 3))) +
      shadow(96, 62) + cat({
        cx: 96, pose: 'loaf', sy: 0.94, earL: 62, earR: 62, whisk: 16, eyes: ['open', { look: [dart, 0], scale: 1.1 }], brows: ['worried'],
        mouth: ['wavy', { k: p * TAU * 3 }], mw: 7, blush: 0.2, paws: [[84, 182 - 3 * Math.max(0, knead), 10, 5], [116, 182 - 3 * Math.max(0, -knead), 10, 5]],
        tail: { x: 150, y: 178, a0: -92, bend: 10, len: 70, front: true },
      }) + op(drop(136, 92 + 10 * fract(p * 2), 7, '#90cdf4'), 0.8);
  }),

  // Curious: someone in the street. Up on its hind legs, head tilting side to side, ears forward, tail a question mark.
  curious: mood(3, (p) => {
    const tl = 16 * wave(p, 1);
    const q = Math.sin(Math.PI * fract(p * 2));
    return shadow(100, 40) + cat({
      pose: 'stand', base: 182 - 4 * hop(p, 2), tilt: tl, earL: -8, earR: -8, whisk: -8, eyes: ['cat', { slit: 0.8, look: [tl / 8, 0] }], blush: 0.3,
      mouth: ['w'], arms: [{ f: [84, 128], t: [88, 140] }, { f: [116, 128], t: [112, 140] }],
      tail: { x: 124, y: 168, a0: 30, bend: 210, pw: 3, len: 74, w: 9 },
    }) + op(glyphQuestion(wave(p, 1) > 0 ? 150 : 46, 26, 26, '#f6c945'), q);
  }),

  // Excited: the doorbell rings! Zoomies on the spot: paws a blur, speed lines, tail straight up quivering, huge pupils.
  excited: mood(2, (p) => {
    const b = hop(p, 4);
    let paws = [];
    for (let i = 0; i < 4; i++) {
      const a = TAU * (p * 4 + i / 4);
      paws.push([100 + (i < 2 ? -22 : 22) + 14 * Math.cos(a), 180 - 8 * Math.max(0, Math.sin(a)), 12, 6]);
    }
    let speed = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 4 + i / 4);
      speed += op(line(`M${30 - u * 30} ${100 + i * 20} h-24`, '#e2e8f0', 2.5), 1 - u);
    }
    const ring = 0.5 + 0.5 * wave(p, 6);
    return speed + circle(170, 30, 10, '#f6c945') + circle(170, 30, 5, '#dd6b20') + op(burst(170, 30, 14, 22, 8, '#f6c945', 2), ring) +
      shadow(100, 55 - 8 * b) + cat({
        base: 182 - 10 * b, rot: 8, sx: 1.06, eyes: ['wide', { pupil: 0.85 }], mouth: ['grin', { open: 0.8 }], mw: 9, blush: 0.6,
        earL: -10, earR: -10, whisk: -14, paws, tail: { x: 62, y: 168, a0: -10, bend: 0, len: 56, wig: 6, ph: p * 8 },
      });
  }),

  // Sad: a missed call not seen yet. Ears drooping sideways, tail limp on the floor, tears, a heavy sigh.
  sad: mood(4, (p) => {
    const sigh = bump(p, 0.5, 0.85);
    let tears = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      tears += op(drop(i ? 118 : 82, 128 + u * 26, 6, '#90cdf4'), 1 - u);
    }
    return phone(168, 182, 1.5 * Math.max(0, wave(p, 2))) + shadow(96) + cat({
      cx: 96, headDy: 4 + 4 * sigh, sy: 1 - 0.05 * sigh, tilt: -6, earL: 55, earR: 55, whisk: 28,
      eyes: ['open', { look: [3, 3] }], brows: ['worried'], mouth: ['frown'], mw: 6, blush: 0.2,
      tail: { x: 60, y: 180, a0: -92, bend: 6, len: 46, w: 9 },
    }) + tears + op(puff(70, 150 - 10 * seg(p, 0.6, 0.9), 4, '#e2e8f0'), sigh * 0.6);
  }),

  // Shush: do-not-disturb. Curled in a ball, tail over its nose; one eye opens to glare, an ear flicks back.
  shush: mood(3, (p) => {
    const glare = bump(p, 0.35, 0.75);
    const flick = bump(p, 0.4, 0.5);
    let waves = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      waves += op(line(`M${40 - u * 10} ${100 - u * 10} q-6 6 0 12`, '#a3bffa', 2), Math.sin(Math.PI * u) * 0.7);
    }
    return dndSign(150, 0, 8 * wave(p, 1)) + shadow(104, 70) + cat({
      pose: 'curl', sy: 1 + 0.02 * wave(p, 1), eyeL: ['closed'], eyeR: glare > 0.3 ? ['half', { lid: 0.5 }] : ['closed'],
      brows: glare > 0.3 ? ['angry'] : null, mouth: ['flat'], mw: 6, earL: 0, earR: 50 * flick, blush: 0,
      tail: { wig: 6 * glare, ph: p * 4 },
    }) + waves;
  }),

  // Building: firmware update. In a hard hat, both paws hammering a chip in turns, sparks, a gear, the progress bar filling.
  building: mood(3, (p) => {
    const l = bump(fract(p * 4), 0, 0.5);
    const r = bump(fract(p * 4), 0.5, 1);
    const prog = seg(p, 0, 0.85);
    const done = bump(p, 0.85, 1);
    const chip = rect(78, 150, 44, 30, '#2f855a', 4) + rect(86, 157, 28, 16, '#1a202c', 2) +
      line('M84 150 v-5 M94 150 v-5 M104 150 v-5 M114 150 v-5 M84 180 v5 M94 180 v5 M104 180 v5 M114 180 v5', '#cbd5e0', 2);
    return rect(30, 16, 140, 12, '#2d3748', 6) + rect(33, 19, 134 * prog, 6, done > 0.2 ? '#68d391' : '#f6c945', 3) +
      gear(30, 70, 14, '#a0aec0', p * TAU / 4) + shadow(100, 60) + cat({
        pose: 'stand', hy: 80, hs: 0.66, eyes: ['open', { look: [0, 3] }], brows: ['angry', { lift: -2 }], mouth: ['w'], blush: 0.3,
        arms: [{ f: [78, 126], t: [84, 140 - 18 * l] }, { f: [122, 126], t: [116, 140 - 18 * r] }],
        tail: { a0: -100, bend: 60, len: 46, wig: 8, ph: p },
        over: () => hardHat(0, -40, 0.95),
      }) + chip + op(sparkle(84, 144, 6, '#f6c945'), bump(fract(p * 4), 0.42, 0.62)) + op(sparkle(116, 144, 6, '#f6c945'), bump(fract(p * 4 + 0.5), 0.42, 0.62)) +
      op(sparkle(170, 22, 8, '#68d391'), done);
  }),

  // Lost: weak Wi-Fi. Ears swivelling independently like radar dishes, head turning, signal bars flickering.
  lost: mood(3, (p) => {
    const bars = 1 + Math.floor((0.5 + 0.5 * wave(p, 3)) * 2.99);
    const turn = 8 * wave(p, 1);
    return wifi(100, 30, 0.8, bars, '#f7fafc', '#4a5568') + shadow(100) + cat({
      headDx: turn * 0.4, tilt: turn * 0.6, face: [turn * 0.6, 0], earL: 30 * wave(p, 2), earR: 30 * wave(p, 2, 0.5), whisk: 6 * wave(p, 4),
      eyes: ['open', { look: [turn / 3, -2] }], brows: ['worried', { lift: 2 }], mouth: ['pout'], mw: 6,
      tail: { a0: -60, bend: 60, len: 52, wig: 14, ph: p },
    }) + op(glyphQuestion(160, 70, 22, '#f6c945'), 0.5 + 0.5 * wave(p, 1, 0.25));
  }),

  // Umbrella: it is raining. Sitting under its umbrella; a drip lands on a paw, which it shakes off in disgust.
  umbrella: mood(3, (p) => {
    const hit = bump(p, 0.45, 0.55);
    const sh = bump(p, 0.5, 0.8);
    const dropY = 80 + 92 * seg(p, 0.25, 0.5);
    return rain(p, { n: 12, seed: 23, area: { x0: 0, x1: 72 } }) + rain(p, { n: 6, seed: 24, area: { x0: 188, x1: 205 } }) +
      ellipse(100, 186, 70, 6, '#4299e1', 'opacity="0.35"') + shadow(100) + cat({
        earL: 20 + 20 * sh, earR: 10, whisk: 6, eyes: sh > 0.2 ? ['squint'] : ['open', { look: [-2, dropY > 120 ? 3 : -2] }],
        mouth: sh > 0.2 ? ['wavy', { k: p * 30 }] : ['w'], brows: sh > 0.2 ? ['angry'] : null,
        paws: [[78 - 6 * sh, 180 - 16 * sh + 4 * sh * wave(p, 20)], [122, 180]],
        arms: [{ f: [140, 146], t: [146, 124] }], tail: { x: 140, y: 178, a0: -92, bend: 25, pw: 2, len: 60, front: true },
      }) + umbrella(132, 20, 1.3, '#805ad5', '#f6c945', -12) +
      (p > 0.25 && p < 0.5 ? drop(80, dropY, 6, '#90cdf4') : '') + op(burst(78, 172, 4, 10, 6, '#90cdf4', 1.6), hit) +
      op(drop(70 - 10 * sh, 160 - 8 * sh, 5, '#90cdf4') + drop(84 + 10 * sh, 158 - 10 * sh, 4, '#90cdf4'), sh * (1 - seg(p, 0.7, 0.8)));
  }),

  // Beanie: frosty outside. Beanie between the ears, scarf, rosy cheeks, breath vapour, tail curled round the paws, light snow.
  beanie: mood(3, (p) => {
    const u = fract(p * 1.5);
    return snow(p, { n: 12, seed: 31, k: 1 }) + shadow(100) + cat({
      rot: 3 * wave(p, 1), eyes: ['happy'], mouth: ['w'], blush: 0.75, earL: 6, earR: 6 + 6 * bump(p, 0.6, 0.7),
      tail: { x: 140, y: 178, a0: -92, bend: 25, pw: 2, len: 62, front: true },
      over: () => beanie(0, -36, 1.2, '#3182ce', '#f7fafc') + g(scarf(0, 46, 46, 1, wave(p, 1), '#e53e3e', '#f7fafc'), ''),
    }) + op(puff(120 + u * 26, 146 - u * 8, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.75);
  }),

  // Sunglasses: sunny and hot. Lying in a sunbeam with shades on, tail tip flicking lazily, a slow full-body stretch.
  sunglasses: mood(4, (p) => {
    const st = bump(p, 0.4, 0.8);
    return path('M150 -10 L210 -10 L120 190 L40 190 Z', '#fefcbf', 'opacity="0.12"') + sun(176, 26, 12, (p * TAU) / 10) + shadow(100, 80) + cat({
      pose: 'flat', sx: 1 + 0.06 * st, tilt: -10, eyes: ['closed'], mouth: ['smirk'], mw: 7, blush: 0.4, earL: 10, earR: 10,
      paws: [[52 - 10 * st, 180], [148 + 8 * st, 180]], tail: { wig: 30, ph: p * 2 },
      over: () => sunglasses(0, -8, 1.2, fract(p * 1) < 0.3 ? fract(p) / 0.3 : -1),
    });
  }),

  // Windswept: strong wind from the right. Claws dug in, leaning into it, ears and whiskers blown back, tail a flag.
  windswept: mood(3, (p) => {
    const gst = 0.6 + 0.4 * wave(p, 2);
    let leaves = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 2 + i / 5);
      leaves += leaf(220 - u * 240, 30 + i * 30 + 10 * wave(p, 3, i * 0.2), u * 720 + i * 40, i % 2 ? '#68d391' : '#f6ad55');
    }
    let streaks = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 3 + i / 4);
      streaks += op(line(`M${220 - u * 240} ${50 + i * 34} h30`, '#e2e8f0', 2), 0.6 * Math.sin(Math.PI * u));
    }
    return streaks + shadow(104) + cat({
      cx: 104, rot: 8 * gst, earL: 60, earR: -40 * gst, whisk: 0, face: [3, 0], fluff: 0.6 * gst,
      eyes: ['squint'], mouth: ['chatter', { open: 0.5 }], mw: 7, blush: 0.2,
      tail: { x: 62, y: 176, a0: -90, bend: 10, len: 58, wig: 18, ph: p * 6 },
      front: () => line('M70 184 l-2 4 M76 184 v4 M82 184 l2 4 M118 184 l-2 4 M124 184 v4 M130 184 l2 4', '#f7fafc', 1.5),
    }) + leaves;
  }),

  // Hiding: thunderstorm. In a cardboard box, peeking over the rim; at the thunder it ducks, then slowly peeks again.
  hiding: mood(3, (p) => {
    const flash = bump(p, 0.48, 0.56);
    const duck = p < 0.5 ? 0.15 + 0.05 * wave(p, 2) : lerp(1, 0.15, ease(seg(p, 0.56, 0.98)));
    const dy = -8 + 70 * duck;
    return rain(p, { n: 20, seed: 27 }) + op(bolt(150, 8, 46, '#f6c945'), flash) + veil('#ffffff', flash * 0.3) +
      box(100, 184, 120, 50, 'back', wave(p, 6) * flash) + '<clipPath id="minou-box"><rect x="0" y="-20" width="200" height="200"/></clipPath><g clip-path="url(#minou-box)">' + cat({
        base: 182 + dy, earL: 30 + 30 * clamp(duck * 2), earR: 30 + 30 * clamp(duck * 2), eyes: ['open', { look: [2 * wave(p, 1), -2], scale: 1.2 }],
        brows: ['worried'], mouth: ['flat'], blush: 0, tail: false, paws: [],
      }) + '</g>' + box(100, 184, 120, 50, 'front');
  }),

  // Sunset: perched on a garden wall, tail hanging down and swaying, slow blinks, the sun low, birds gliding home.
  sunset: mood(4, (p) => {
    let birds = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      const x = -20 + u * 240;
      const f = 3 * wave(p, 4, i * 0.3);
      birds += line(`M${x - 6} ${40 + i * 18 - f} q3 -3 6 ${f} q3 ${-3 - f} 6 ${-f}`, '#2d3748', 1.8);
    }
    return veil('#ed8936', 0.18) + circle(150, 140, 30, '#f6ad55', 'opacity="0.9"') + birds +
      rect(-10, 140, 220, 50, '#744210') + line('M-10 160 H210 M40 140 V160 M120 140 V160 M80 160 V190 M160 160 V190', '#5f370e', 2) +
      cat({
        base: 140, sy: 0.92, eyes: ['half', { lid: 0.5, blink: bump(p, 0.6, 0.7) }], mouth: ['w'], blush: 0.5, tilt: 4 * wave(p, 1),
        tail: { x: 130, y: 132, a0: 170, bend: -40 * wave(p, 1), len: 52, ph: p, wig: 10, front: true },
      }) + ellipse(100, 140, 50, 4, '#000000', 'opacity="0.25"');
  }),

  // Asleep: night. Curled up in a ball, breathing slowly, an ear twitching in a dream, z's rising, moon and stars.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    return veil('#05070c', 0.35) + moon(165, 32, 14, '#fefcbf', BG) + twinkles(p, { n: 5, seed: 29, area: { x0: 10, x1: 140, y0: 15, y1: 70 }, size: 3 }) +
      shadow(104, 70) + cat({
        pose: 'curl', sy: 1 + 0.035 * br, sx: 1 - 0.01 * br, eyes: ['closed'], mouth: ['w'], earL: 20 * bump(p, 0.6, 0.65), earR: 0, blush: 0.3,
        tail: { wig: 4, ph: p },
      }) + zzz(p, 76, 104, { col: '#a3bffa', size: 9 });
  }),

  // Yawn: morning. A big front stretch, bottom up, then a huge fanged yawn with ears back, and a blink awake.
  yawn: mood(4, (p) => {
    const st = bump(p, 0.08, 0.5);
    const yw = bump(p, 0.45, 0.85);
    return shadow(100, 55 + 20 * st) + cat({
      rot: -10 * st, sy: 1 - 0.12 * st, sx: 1 + 0.18 * st, headDy: 10 * st, earL: 30 * yw, earR: 30 * yw, whisk: -10 * yw,
      eyes: yw > 0.15 || st > 0.3 ? ['closed'] : ['open', { blink: bump(p, 0.88, 0.94) }], mouth: yw > 0.1 ? ['fangs', { open: yw }] : ['w'],
      paws: [[78 - 34 * st, 182], [122 - 10 * st, 182]], arms: st > 0.05 ? [{ f: [70, 160], t: [78 - 40 * st, 182], by: -4 }] : [],
      tail: { a0: -72 + 50 * st, bend: 90 - 40 * st, len: 50 + 10 * st },
    }) + op(drop(70, 112, 5, '#90cdf4'), yw > 0.6 ? yw : 0);
  }),

  // Coffee: weekday morning. Staring at you, a paw nudges the steaming mug, nudge by nudge, to the edge of the shelf.
  coffee: mood(4, (p) => {
    const push = ease(seg(p, 0.05, 0.25)) * 0.33 + ease(seg(p, 0.3, 0.5)) * 0.33 + ease(seg(p, 0.55, 0.72)) * 0.34;
    const nudge = Math.max(bump(p, 0.03, 0.27), bump(p, 0.28, 0.52), bump(p, 0.53, 0.74));
    const gone = seg(p, 0.86, 0.92);
    const back = seg(p, 0.92, 1);
    const mx = p >= 0.92 ? 150 : 150 + 36 * push;
    const teeter = 8 * bump(p, 0.72, 0.86) * wave(p, 8);
    const mo = gone > 0 && back === 0 ? 1 - gone : back > 0 ? back : 1;
    return rect(120, 148, 80, 8, '#975a16', 2) + rect(190, 156, 6, 30, '#744210') +
      op(g(mug(mx, 148, 0.8, '#f7fafc', '#6b4226') + steam(p, mx, 124, { n: 2, h: 16 }), `rotate(${teeter} ${mx + 10} 148)`), mo) +
      shadow(78) + cat({
        cx: 78, eyes: ['half', { lid: 0.4, look: [0, 0] }], mouth: ['smirk'], mw: 6, blush: 0.3, earL: 4, earR: 4,
        arms: nudge > 0.05 ? [{ f: [140, 146], t: [mx + 10 + 4 * nudge, 140] }] : [],
        tail: { a0: -60, bend: 70, len: 52, wig: 18, ph: p * 2 },
      });
  }),

  // Santa: December. A Santa hat between the ears, batting at a swinging bauble, string lights twinkling, snow.
  santa: mood(3, (p) => {
    const sw = 24 * wave(p, 1);
    const bx = 150 + Math.sin(deg(sw)) * 52;
    const by = 52 * Math.cos(deg(sw)) + 2;
    const reach = Math.max(0, -wave(p, 1));
    return snow(p, { n: 12, seed: 33 }) + lights(p, 6) + bauble(150, 2, -sw) + shadow(96) + cat({
      cx: 96, eyes: ['open', { look: [(bx - 116) / 10, -3], scale: 1.1 }], mouth: ['o', { open: 0.5 }], blush: 0.5, earL: 0, earR: -6,
      arms: [{ f: [134, 140], t: [lerp(138, bx + 4, reach), lerp(140, by + 8, reach)] }],
      tail: { a0: -70, bend: 80, len: 50, wig: 12, ph: p * 2 },
      over: () => santaHat(4, -40, 0.95, wave(p, 2)),
    });
  }),

  // Pumpkin: Halloween. A black cat now, yellow slit eyes, arched and puffed, crab-hopping sideways by a jack-o'-lantern.
  pumpkin: mood(3, (p) => {
    const hx = 90 + 14 * wave(p, 1);
    const b = hop(p, 2);
    const gl = 0.5 + 0.5 * wave(p, 6);
    return veil('#44337a', 0.25) + moon(40, 34, 14, '#fefcbf', BG) +
      bat(150 + 20 * wave(p, 1), 40 + 8 * wave(p, 2), 1, wave(p, 6), '#0b0c12') + bat(70 - 16 * wave(p, 1), 76 + 6 * wave(p, 2, 0.3), 0.7, wave(p, 6, 0.3), '#0b0c12') +
      shadow(hx, 50) + cat({
        cx: hx, base: 182 - 12 * b, fur: BLACK, dk: '#1a202c', earIn: '#4a5568', whiskCol: '#e2e8f0', fluff: 1, rot: -6 * wave(p, 1),
        eyes: ['cat', { slit: 0.1, iris: '#f6e05e' }], mouth: ['scream', { open: 0.5 }], mw: 7, blush: 0, earL: 30, earR: 30,
        tail: { x: 62, y: 170, a0: -10, bend: 90, pw: 1.5, len: 56, w: 16, wig: 8, ph: p * 2 },
      }) + pumpkin(166, 186, 1.1, gl) + op(ellipse(166, 166, 26, 22, '#f6e05e', 'opacity="0.2"'), gl);
  }),

  // Party: a birthday. Party hat, swatting at a balloon string; the balloon bobs, jerks and drifts back, confetti.
  party: mood(3, (p) => {
    const sw = bump(fract(p * 2), 0.2, 0.5);
    const bx = 158 + 10 * wave(p, 2, 0.15);
    const by = 70 + 6 * wave(p, 1) - 8 * bump(fract(p * 2), 0.35, 0.7);
    return confetti(p, { n: 16, seed: 37 }) + balloon(bx, by, 150, '#ed64a6') + shadow(96) + cat({
      cx: 96, eyes: ['happy'], mouth: ['grin', { open: 0.7 }], mw: 8, blush: 0.6, earL: -4, earR: -4, base: 182 - 4 * hop(p, 2),
      arms: [{ f: [132, 140], t: [lerp(138, 154, sw), lerp(140, 118, sw)] }],
      tail: { a0: -40, bend: 70, pw: 2, len: 54, wig: 10, ph: p * 2 },
      over: () => partyHat(10, -46, 0.9, 14),
    });
  }),

  // New Year: fireworks. Each bang startles it (ears flat, a little jump, puffed fur); then it gazes up in wonder.
  new_year: mood(4, (p) => {
    const fw = (ph, x, y, r, c) => firework(x, y, r, seg(fract(p + ph), 0, 0.5), c, 12);
    let start = 0;
    for (const ph of [0, 1 / 3, 2 / 3]) start = Math.max(start, bump(fract(p + ph), 0, 0.12));
    return veil('#05070c', 0.35) + fw(0, 50, 44, 30, '#f6c945') + fw(1 / 3, 150, 34, 26, '#fbb6ce') + fw(2 / 3, 104, 22, 22, '#90cdf4') +
      shadow(100, 55 - 10 * start) + cat({
        base: 182 - 12 * start, fluff: start, earL: 50 * start, earR: 50 * start, whisk: -10 * start,
        eyes: ['wide', { look: [0, -4], pupil: 0.55 + 0.3 * (1 - start) }], mouth: ['o', { open: 0.4 + 0.6 * start }], blush: 0.4,
        tilt: -6 * wave(p, 1), tail: { a0: -40 * start - 70, bend: 90, len: 50 },
      });
  }),

  // Prankster: April Fools'. Crouched with a butt wiggle, it pounces on a wind-up toy mouse, then sits on it, winking.
  prankster: mood(3, (p) => {
    const wig = seg(p, 0, 0.35) < 1 ? bump(p, 0, 0.35) : 0;
    const jump = seg(p, 0.35, 0.5);
    const ret = ease(seg(p, 0.85, 1));
    const cx = lerp(lerp(70, 132, ease(jump)), 70, ret);
    const air = Math.sin(Math.PI * jump);
    const sit = p > 0.5 && p < 0.85;
    const mx = p < 0.5 ? 168 - 30 * seg(p, 0, 0.5) : 138;
    return (p < 0.5 || p >= 0.85 ? toyMouse(p >= 0.85 ? lerp(138, 168, ret) : mx, 180, 1.1, wave(p, 4) > 0.5 ? 1 : 0) : '') +
      shadow(cx, 55 - 20 * air) + cat({
        cx, base: 182 - 40 * air, sy: p < 0.35 ? 0.86 : 1, rot: p < 0.35 ? 6 * wig * wave(p, 8) : -10 * air,
        eyeL: sit ? ['happy'] : ['open', { look: [3, 2] }], eyeR: ['open', { look: [3, 2] }],
        mouth: sit ? ['smirk'] : ['flat'], mw: 7, blush: sit ? 0.6 : 0.3, earL: p < 0.35 ? 20 : 0, earR: p < 0.35 ? 20 : 0,
        tail: { a0: p < 0.35 ? -90 : -60, bend: p < 0.35 ? 10 : 80, len: 52, wig: 20 * wig, ph: p * 6 },
      }) + (sit ? op(toyMouse(cx + 30, 182, 0.9, 1), 1) : '') + (sit ? op(sparkle(cx + 44, 120, 6, '#f6c945'), bump(p, 0.55, 0.8)) : '');
  }),

  // Lazy: Sunday afternoon. Belly up, upside down, paws flopping in the air, tail swishing slowly, eyes half shut.
  lazy: mood(4, (p) => {
    const fl = wave(p, 1);
    return sun(30, 26, 10, (p * TAU) / 10, '#f6e05e') + shadow(100, 66) + cat({
      rot: 180 + 6 * fl, sx: 0.85, sy: 0.85, base: 76, eyes: ['half', { lid: 0.6 }], mouth: ['w'], blush: 0.5, earL: 10, earR: 10,
      paws: [[74, 206 + 4 * fl], [126, 206 - 4 * fl], [80, 168, 12, 6], [120, 168, 12, 6]],
      tail: { x: 60, y: 168, a0: -150 + 20 * wave(p, 1, 0.3), bend: 40, len: 50 },
      back: () => ellipse(100, 180, 40, 22, FUR) + ellipse(100, 182, 26, 14, BELLY),
    });
  }),

  // Hello: someone arrives. A beckoning lucky-cat wave, a slow blink, tail up with a curled tip.
  hello: mood(3, (p) => {
    const bk = wave(p, 3);
    return shadow(100) + cat({
      eyes: ['happy', { blink: 0 }], mouth: ['grin', { open: 0.6 }], mw: 8, blush: 0.7, tilt: 4 * wave(p, 1),
      arms: [{ f: [140, 146], t: [156, 92 + 8 * bk], bx: 10, by: 0 }], earL: -4, earR: -4 + 8 * Math.max(0, bk),
      tail: { a0: -30, bend: 120, pw: 3, len: 56 },
    }) + op(line('M168 82 l6 -4 M170 94 l8 0 M168 106 l6 4', '#e2e8f0', 2), 0.5 + 0.5 * bk) +
      op(heart(40, 60 - 20 * fract(p), 10, '#f687b3'), Math.sin(Math.PI * fract(p)));
  }),

  // Bored: nobody all day. Chin on its paws, a toy dangling; one half-hearted swat, then a long sigh.
  bored: mood(4, (p) => {
    const sw = bump(p, 0.4, 0.55);
    const ang = 10 * wave(p, 1) + 30 * bump(p, 0.5, 0.75) * wave(p, 3);
    const sigh = bump(p, 0.7, 0.95);
    const tx = 150 + Math.sin(deg(ang)) * 90;
    const ty = -10 + Math.cos(deg(ang)) * 90;
    return line(`M150 -10 L${tx} ${ty}`, '#e2e8f0', 1.2) + g(path('M0 0 l-8 12 h16 Z', '#f6e05e') + circle(0, 14, 4, '#f56565'), `translate(${tx} ${ty}) rotate(${-ang})`) +
      shadow(100, 80) + cat({
        pose: 'flat', sy: 1 - 0.05 * sigh, eyes: ['half', { lid: 0.6, look: [3, -2] }], mouth: ['flat'], mw: 6, blush: 0.2, earL: 16, earR: 16,
        arms: sw > 0.05 ? [{ f: [130, 160], t: [lerp(140, 150, sw), lerp(170, 100, sw)] }] : [],
        tail: { wig: 26, ph: p * 3 },
      }) + op(puff(70 - 16 * seg(p, 0.7, 0.95), 150, 4 + 3 * sigh, '#e2e8f0'), sigh * 0.6);
  }),

  // Content: nothing to report. Purring with eyes shut, kneading the floor paw after paw, tail swaying slowly.
  content: mood(3, (p) => {
    const kn = wave(p, 3);
    const vib = 0.5 * wave(p, 30);
    return shadow(100) + cat({
      cx: 100 + vib, eyes: ['happy'], mouth: ['w'], blush: 0.55, earL: 4, earR: 4,
      paws: [[78, 180 - 6 * Math.max(0, kn)], [122, 180 - 6 * Math.max(0, -kn)]],
      tail: { a0: -72, bend: 90 + 20 * wave(p, 1), len: 52, wig: 8, ph: p },
    }) + purr(p, 46, 140, -1) + purr(p, 154, 140, 1);
  }),
};

export default { id: 'minou', name: { fr: 'Minou', en: 'Minou' }, bg: BG, moods };
