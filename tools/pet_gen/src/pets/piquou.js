// Piquou: a little garden hedgehog (2026-12-17 mock-up). It bristles its spines,
// curls into a ball when scared or cold, twitches its snout... Each mood is a
// function of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, drop, bolt, puff, cloud, bubble,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  cake, pumpkin, bat, gift, swimRing, thermometer, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#1b2130';
const SPINE = '#7b4f2c';
const SPINE_D = '#5c3a1e';
const SPINE_L = '#9a6a3f';
const SKIN = '#f3d9b1';
const SKIN_D = '#d9b383';
const EAR = '#e8c9a0';

// ---------- the hedgehog ----------
// Local frame: origin on the ground between the feet, y up is negative.
// Face centre (0, -40), eyes y -54, snout (0, -38), mouth y -23, ears y -86,
// spine coat centred on (0, -28), its top near y -112.

// Spine coat outline. ball 0..1 closes the half-fan into a full ball,
// bristle scales the spikes, ripple/rph make a wave run along them,
// lean pushes the tips sideways (wind, quiff), droop flattens them (wet, sad).
function spines(o) {
  const ball = o.ball ?? 0;
  const br = o.bristle ?? 1;
  const rip = o.ripple ?? 0;
  const rph = o.rph ?? 0;
  const lean = o.lean ?? 0;
  const droop = o.droop ?? 0;
  const n = 22;
  const span = Math.PI * (1 + ball);
  const a0 = 1.5 * Math.PI - span / 2;
  const cy = -28 - 30 * ball;
  const rin = lerp(68, 50, ball);
  const rout = lerp(88, 66, ball);
  const pts = [];
  const tips = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i * span) / n;
    const sp = i % 2 === 1;
    const r = sp ? rin + (rout - rin) * br * (1 - 0.6 * droop) * (1 + rip * Math.sin(i * 0.9 + rph)) : rin;
    let x = Math.cos(a) * r;
    let y = cy + Math.sin(a) * r * 0.95;
    if (sp) {
      x += lean * (clamp((cy - y) / 85, 0, 1.2) + 0.2);
      y += droop * Math.abs(Math.cos(a)) * 10;
    }
    pts.push([x, y]);
    if (sp) tips.push([x, y]);
  }
  return { pts, tips, cy };
}

// Little paw on a short arm, from the body side (sx, sy) to the hand (hx, hy).
function arm(sx, sy, hx, hy, skin = SKIN) {
  const d = `M${sx} ${sy} Q${(sx + hx) / 2} ${(sy + hy) / 2 + 6} ${hx} ${hy}`;
  return line(d, SKIN_D, 10) + circle(hx, hy, 6.2, SKIN_D) + line(d, skin, 7) + circle(hx, hy, 5, skin);
}

// Full Piquou. o.eyes / o.mouth / o.brows = [type, opts]; o.arms = [[side, hx, hy]...] (local);
// o.tips(sp), o.front(sp) draw extra things in the local frame; o.back(sp) behind the coat.
function hog(o = {}) {
  const { cx = 100, base = 178, s = 1, rot = 0, sq = 0, flip = 1, ball = 0 } = o;
  const sp = spines(o);
  const col = o.col ?? SPINE;
  const skin = o.skin ?? SKIN;
  let inner = o.back ? o.back(sp) : '';
  inner += path(`M${sp.pts.map((q) => q.join(' ')).join(' L')} Z`, col, `stroke="${o.colD ?? SPINE_D}" stroke-width="3" stroke-linejoin="round"`);
  // Texture: a light stroke inside each spike.
  let tex = '';
  for (const [x, y] of sp.tips) {
    const dx = x;
    const dy = y - sp.cy;
    tex += `M${dx * 0.55} ${sp.cy + dy * 0.55} L${dx * 0.82} ${sp.cy + dy * 0.82} `;
  }
  inner += line(tex, o.colL ?? SPINE_L, 2.2);
  if (o.tips) inner += o.tips(sp);
  const fs = clamp(1 - ball * 1.4);
  if (fs > 0.02) {
    const tx = (o.turn ?? 0) * 7;
    const ty = o.nod ?? 0;
    const [flx = 0, fly = 0] = o.footL ?? [];
    const [frx = 0, fry = 0] = o.footR ?? [];
    let f = circle(-32, -86, 9, EAR) + circle(32, -86, 9, EAR) + circle(-32, -85, 4.5, SKIN_D) + circle(32, -85, 4.5, SKIN_D);
    f += ellipse(0, -40, 50, 42, skin);
    f += ellipse(-28 + flx, fly, 13, 6, SPINE_D) + ellipse(28 + frx, fry, 13, 6, SPINE_D);
    if (o.blush !== false) f += blush(-30 + tx, 30 + tx, -32 + ty, 7, o.blushCol ?? '#f687b3', o.blushO ?? 0.5);
    const er = o.er ?? 7;
    if (o.brows) f += brows(-18 + tx, 18 + tx, -54 + ty, o.brows[0], { r: er, ...(o.brows[1] ?? {}) });
    if (o.eyeL) {
      f += eyes(-18 + tx, -18 + tx, -54 + ty, o.eyeL[0], { r: er, skin, ...(o.eyeL[1] ?? {}) });
      f += eyes(18 + tx, 18 + tx, -54 + ty, o.eyeR[0], { r: er, skin, ...(o.eyeR[1] ?? {}) });
    } else {
      const [et, eo = {}] = o.eyes ?? ['open'];
      f += eyes(-18 + tx, 18 + tx, -54 + ty, et, { r: er, skin, ...eo });
    }
    const [nx = 0, ny = 0, ns = 1] = o.nose ?? [];
    const sx = tx * 1.3 + nx;
    const sy = -38 + ty + ny;
    f += ellipse(sx, sy, 7 * ns, 5.5 * ns, DARK) + circle(sx - 2.2 * ns, sy - 2 * ns, 1.8 * ns, '#ffffff', 'opacity="0.6"');
    const [mt, mo = {}] = o.mouth ?? ['smile'];
    if (mt !== 'none') f += mouth(tx, -23 + ty, o.mw ?? 8, mt, mo);
    for (const [side, hx, hy] of o.arms ?? []) f += arm(side * 38, -28, hx, hy, skin);
    if (o.face) f += o.face({ tx, ty });
    inner += fs < 0.999 ? g(f, `translate(0 -40) scale(${fs}) translate(0 40)`) : f;
  }
  if (o.front) inner += o.front(sp);
  if (o.spin) inner = g(inner, `rotate(${o.spin} 0 ${sp.cy})`);
  return g(inner, `translate(${cx} ${base}) rotate(${rot}) scale(${flip * s * (1 + sq)} ${s * (1 - sq)})`);
}

function shadow(cx = 100, rx = 56, o = 0.35, y = 182) {
  return ellipse(cx, y, rx, 7, '#000000', `opacity="${o}"`);
}

// 0 -> 1 between a and b, back to 0 between c and d.
const curl = (p, a, b, c, d) => ease(seg(p, a, b)) * (1 - ease(seg(p, c, d)));
// Bounce: 0 on the ground, 1 at the top, k hops per loop.
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));
// Positive half of a wave (feet lifting in turn).
const pos = (x) => Math.max(0, x);

// ---------- props only Piquou uses ----------

function apple(x, y, r, rot = 0) {
  return g(circle(-r * 0.35, 0, r * 0.75, '#e53e3e') + circle(r * 0.35, 0, r * 0.75, '#e53e3e') + circle(0, r * 0.1, r * 0.8, '#e53e3e') +
    circle(-r * 0.35, -r * 0.3, r * 0.2, '#ffffff', 'opacity="0.5"') + line(`M0 ${-r * 0.6} q1 ${-r * 0.4} ${r * 0.3} ${-r * 0.6}`, '#6b4226', r * 0.18) +
    path(`M${r * 0.1} ${-r * 0.9} q${r * 0.5} ${-r * 0.4} ${r * 0.8} 0 q${-r * 0.5} ${r * 0.2} ${-r * 0.8} 0 Z`, '#48bb78'), `translate(${x} ${y}) rotate(${rot})`);
}

function leaf(x, y, s = 1, rot = 0, col = '#68d391') { // stem at (x, y), pointing up
  return g(path('M0 0 Q-7 -9 0 -20 Q7 -9 0 0 Z', col) + line('M0 2 V-16', '#2f855a', 1.2), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}

function strawberry(x, y, s = 1) { // centre (x, y)
  let seeds = '';
  for (let i = 0; i < 5; i++) seeds += circle(x + (i % 3 - 1) * 3.5 * s, y + (i < 3 ? -1 : 3) * s, 0.9 * s, '#fefcbf');
  return path(`M${x - 8 * s} ${y - 5 * s} Q${x} ${y - 9 * s} ${x + 8 * s} ${y - 5 * s} Q${x + 7 * s} ${y + 8 * s} ${x} ${y + 11 * s} Q${x - 7 * s} ${y + 8 * s} ${x - 8 * s} ${y - 5 * s} Z`, '#e53e3e') + seeds +
    path(`M${x - 7 * s} ${y - 6 * s} l${4 * s} ${-4 * s} l${3 * s} ${3 * s} l${3 * s} ${-4 * s} l${3 * s} ${4 * s} l${4 * s} ${-1 * s} l${-2 * s} ${3 * s} Z`, '#48bb78');
}

function batteryIcon(x, y, on) {
  return rect(x - 16, y - 8, 32, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 16, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (on ? rect(x - 13, y - 5, 6, 10, '#f56565', 1.5) : '');
}

function houseIcon(x, y, s) { // bottom centre
  return path(`M${x - 18 * s} ${y - 18 * s} L${x} ${y - 34 * s} L${x + 18 * s} ${y - 18 * s} Z`, '#c05621') +
    rect(x - 13 * s, y - 19 * s, 26 * s, 19 * s, '#fbd38d') + rect(x - 3 * s, y - 10 * s, 6 * s, 10 * s, '#7b341e') +
    rect(x + 5 * s, y - 16 * s, 5 * s, 5 * s, '#90cdf4') + rect(x + 8 * s, y - 32 * s, 4 * s, 9 * s, '#7b341e');
}

function suitcase(x, y) { // bottom centre
  return rect(x - 20, y - 36, 40, 36, '#2b6cb0', 6) + rect(x - 7, y - 44, 14, 9, 'none', 3, 'stroke="#1a365d" stroke-width="3"') +
    line(`M${x - 10} ${y - 34} V${y - 2} M${x + 10} ${y - 34} V${y - 2}`, '#1a365d', 3) + circle(x - 1, y - 20, 4, '#f6e05e');
}

function phoneIcon(x, y, badge) { // bottom centre, lying flat-ish
  return rect(x - 13, y - 44, 26, 44, '#2d3748', 5) + rect(x - 10, y - 40, 20, 32, '#4a5568', 2) +
    path(`M${x - 5} ${y - 28} q0 -4 4 -4 l2 3 l-2 2 q1 3 4 4 l2 -2 l3 2 q0 4 -4 4 q-9 -1 -9 -9 Z`, '#fc8181') +
    op(circle(x + 12, y - 43, 6.5, '#e53e3e') + line(`M${x + 11} ${y - 45.5} l1.5 -1.5 v6`, '#ffffff', 1.6), badge);
}

function bellIcon(x, y, rot) {
  return g(path('M-12 6 Q-13 -13 0 -14 Q13 -13 12 6 L15 10 H-15 Z', '#ecc94b') + circle(0, -16, 3, '#ecc94b') + circle(0, 12, 3.5, '#b7791f') +
    line('M-6 -8 q-3 6 -2 12', '#fefcbf', 2, 'opacity="0.7"'), `translate(${x} ${y}) rotate(${rot} 0 -16)`);
}

function dndSign(x, y, rot) { // "do not enter" disc hanging from a string
  return g(line('M0 -26 V-14', '#a0aec0', 1.5) + circle(0, 0, 14, '#e53e3e') + rect(-9, -2.5, 18, 5, '#ffffff', 2), `translate(${x} ${y}) rotate(${rot} 0 -26)`);
}

function hammer(x, y, a) { // held at (x, y), handle pointing at angle a (degrees)
  return g(line('M0 0 H26', '#975a16', 4) + rect(22, -7, 9, 14, '#718096', 2) + rect(21, -7, 3, 14, '#4a5568'), `translate(${x} ${y}) rotate(${a})`);
}

function ladybug(x, y, s, step) {
  const l = 1.5 * step;
  return line(`M${x - 4 * s} ${y + 3 * s} l${-2 * s} ${2 * s + l} M${x} ${y + 4 * s} l0 ${2.5 * s - l} M${x + 4 * s} ${y + 3 * s} l${2 * s} ${2 * s + l}`, DARK, 1.2 * s) +
    ellipse(x, y, 8 * s, 6 * s, '#e53e3e') + circle(x + 7 * s, y - 1 * s, 3.5 * s, DARK) + line(`M${x} ${y - 6 * s} V${y + 6 * s}`, DARK, 1 * s) +
    circle(x - 3.5 * s, y - 2 * s, 1.5 * s, DARK) + circle(x - 3 * s, y + 2.5 * s, 1.4 * s, DARK) + circle(x + 3 * s, y + 2.5 * s, 1.3 * s, DARK);
}

function paperFish(x, y, rot) {
  return g(path('M-14 0 Q-3 -10 8 -3 L16 -9 L14 0 L16 9 L8 3 Q-3 10 -14 0 Z', '#90cdf4') + circle(-7, -1.5, 1.6, DARK) +
    line('M-1 -4 q2 4 0 8 M3 -4 q2 4 0 8', '#3182ce', 1.2), `translate(${x} ${y}) rotate(${rot})`);
}

function balloon(x, y, col, sx, sy) { // balloon centre (x, y), string tied at (sx, sy)
  return line(`M${x} ${y + 15} Q${(x + sx) / 2 + 6} ${(y + sy) / 2} ${sx} ${sy}`, '#e2e8f0', 1.2) +
    ellipse(x, y, 11, 14, col) + path(`M${x - 2} ${y + 13} l2 4 l2 -4 Z`, col) + ellipse(x - 4, y - 5, 3, 4, '#ffffff', 'opacity="0.45"');
}

function lounger(x, y) { // deck chair, floor centre
  let stripes = '';
  for (let i = 0; i < 4; i++) stripes += path(`M${x - 60 + i * 30} ${y - 60} l15 0 l25 50 l-15 0 Z`, i % 2 ? '#f6e05e' : '#4299e1', 'opacity="0.9"');
  return line(`M${x - 66} ${y} L${x - 40} ${y - 62} M${x + 66} ${y} L${x + 30} ${y - 12}`, '#975a16', 5) + stripes;
}

function stairs(x, y, n, w, h) { // going up to the left, bottom-right corner (x, y)
  let s = '';
  for (let i = 0; i < n; i++) s += rect(x - (n - i) * w, y - (i + 1) * h, (n - i) * w, h, i % 2 ? '#a0aec0' : '#cbd5e0');
  return s;
}

function tvSet(x, y, col) { // screen centre
  return rect(x - 30, y - 22, 60, 44, '#2d3748', 5) + rect(x - 25, y - 17, 50, 34, col, 2) + line(`M${x - 10} ${y + 22} l-6 10 M${x + 10} ${y + 22} l6 10`, '#4a5568', 3);
}

function detector(x, y, on) {
  return ellipse(x, y, 16, 6, '#e2e8f0') + rect(x - 14, y - 12, 28, 8, '#cbd5e0', 2) + op(circle(x, y + 2, 3.5, '#f56565') + circle(x, y + 2, 7, '#f56565', 'opacity="0.35"'), on ? 1 : 0.25);
}

function mapSheet(x, y, rot) {
  return g(path('M-22 -14 L-8 -11 L8 -15 L22 -12 L22 14 L8 11 L-8 15 L-22 12 Z', '#fefcbf') + line('M-8 -11 V15 M8 -15 V11', '#d69e2e', 1) +
    line('M-18 6 q8 -10 14 -2 q6 6 14 -8', '#e53e3e', 1.6, 'stroke-dasharray="3 2"') + circle(14, -6, 2.5, '#e53e3e'), `translate(${x} ${y}) rotate(${rot})`);
}

function sparklerStick(x, y, p) { // held at (x, y), stick pointing up-right; sparks at the tip
  const tx = x + 14;
  const ty = y - 22;
  return line(`M${x} ${y} L${tx} ${ty}`, '#a0aec0', 1.8) + burst(tx, ty, 2, 9 + 3 * wave(p, 8), 8, '#fefcbf', 1.4, p * TAU * 3) +
    burst(tx, ty, 3, 6 + 2 * wave(p, 6, 0.3), 6, '#f6c945', 1.2, -p * TAU * 2) + circle(tx, ty, 2.5, '#ffffff');
}

function lightBulb(x, y, col, on) {
  return ellipse(x, y + 1, 2.6, 3.6, on ? col : '#4a5568') + (on ? circle(x, y + 1, 6, col, 'opacity="0.3"') : '');
}

// Wavy heat lines rising.
function heat(p, x, y, n = 3) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = fract(p + i / n);
    const xx = x + (i - (n - 1) / 2) * 30;
    s += op(line(`M${xx} ${y - u * 30} q-5 -6 0 -12 q5 -6 0 -12`, '#fbd38d', 2), Math.sin(Math.PI * u) * 0.7);
  }
  return s;
}

// ---------- the 40 moods ----------

const moods = {
  // Shiver: the garage is open, a draught blows in. Half curled up, spines rattling, frost on the tips, teeth chattering.
  shiver: mood(3, (p) => {
    const j = 2.2 * wave(p, 24);
    const u = fract(p * 2);
    return shadow(100, 52) + hog({
      cx: 100 + j, ball: 0.35 + 0.06 * wave(p, 2), bristle: 1.1, ripple: 0.14, rph: p * TAU * 12, col: '#6f5a4a', skin: '#ece2d4',
      eyes: ['open', { scale: 0.9, look: [0, 1] }], brows: ['worried'], mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 12) }], blushCol: '#90cdf4',
      tips: (sp) => sp.tips.map(([x, y], i) => (i % 2 ? circle(x, y, 2.6, '#e2f0fb') : '')).join(''),
    }) + op(puff(112 + u * 14, 146 - u * 12, 3 + u * 5, '#e2e8f0'), (1 - u) * 0.6) + snow(p, { n: 14, seed: 11 });
  }),

  // Sick: pale and droopy, a thermometer in the mouth; one big sneeze shoots a few spines off.
  sick: mood(4, (p) => {
    const pre = bump(p, 0.45, 0.62);
    const sn = bump(p, 0.62, 0.74);
    const after = seg(p, 0.63, 0.95);
    const hogO = {
      sq: -0.04 * pre + 0.06 * sn, rot: -4 * pre + 6 * sn, skin: '#dfe5bf', col: '#6e5a3c', bristle: 0.85 + 0.7 * sn, droop: 0.4 * (1 - sn),
      eyes: sn > 0.2 ? ['closed'] : ['half', { lid: 0.55 - 0.3 * pre }], brows: ['worried'], mouth: sn > 0.2 ? ['o', { open: 1 }] : ['flat'],
      blushCol: '#f56565', blushO: 0.6, nose: [0, -2 * pre, 1 + 0.25 * pre + 0.15 * sn],
      front: () => (sn > 0.2 ? '' : g(thermometer(0, 0, 0.45, 0.85), 'translate(5 -23) rotate(100)')),
    };
    let fly = '';
    if (after > 0 && after < 1) {
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.6;
        const r = 92 + after * 60;
        const x = 100 + Math.cos(a) * r;
        const y = 150 + Math.sin(a) * r * 0.9 + after * after * 40;
        fly += op(line(`M${x} ${y} l${Math.cos(a + after * 6) * 10} ${Math.sin(a + after * 6) * 10}`, SPINE_D, 3), 1 - after);
      }
      for (let i = 0; i < 5; i++) fly += op(circle(100 + (i - 2) * 6 + (i - 2) * after * 14, 150 + after * 10 + (i % 2) * 4, 1.8, '#c6f6d5'), 1 - after);
    }
    return shadow(100, 54) + hog(hogO) + fly;
  }),

  // Panic: smoke! Bristling like a pincushion, running left and right screaming, then curling into a trembling ball.
  panic: mood(3, (p) => {
    const b = curl(p, 0.5, 0.6, 0.88, 0.98);
    const run = 1 - b;
    const x = 100 + 38 * wave(p, 2) * run;
    const dir = cwave(p, 2) >= 0 ? 1 : -1;
    const smoke = cloud(46 + 8 * wave(p, 1), 30, 14, '#718096') + cloud(150 - 8 * wave(p, 1), 40, 11, '#4a5568');
    return veil('#4a5568', 0.12) + op(smoke, 0.8) + detector(100, 12, wave(p, 6) > 0) + shadow(x, 50) + hog({
      cx: x + 1.5 * b * wave(p, 30), base: 178 - 5 * hop(p, 8) * run, flip: dir, ball: b, bristle: 1.35, ripple: 0.22, rph: p * TAU * 8,
      turn: 0.8, eyes: ['wide', { pupil: 0.4, look: [2, 0] }], brows: ['worried'], mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 10) }],
      footL: [0, -5 * pos(wave(p, 8))], footR: [0, -5 * pos(-wave(p, 8))],
    }) + op(sweat(p, x, 70, { k: 3 }), run);
  }),

  // Tired: the battery is low. Slowly sinks into a half ball, nodding off, then jolts awake with spines up.
  tired: mood(4, (p) => {
    const sink = ease(seg(p, 0, 0.7)) * (1 - ease(seg(p, 0.7, 0.76)));
    const jolt = bump(p, 0.7, 0.86);
    return shadow(100, 54) + hog({
      ball: 0.3 * sink, sq: 0.05 * sink, rot: 6 * sink, bristle: 0.8 + 0.55 * jolt, droop: 0.5 * sink, base: 178 - 6 * jolt,
      eyes: jolt > 0.3 ? ['wide', { pupil: 0.5 }] : ['half', { lid: 0.4 + 0.5 * sink }], brows: jolt > 0.3 ? ['up'] : undefined,
      mouth: jolt > 0.3 ? ['o', { open: 0.6 }] : ['flat'], nose: [0, 2 * sink, 1],
    }) + op(zzz(p, 140, 70, { k: 2 }), clamp(sink * 2 - 0.6)) + batteryIcon(168, 24, wave(p, 4) > 0);
  }),

  // Impatient: the washing machine is done and nobody empties it. Arms crossed, foot tapping, spines twitching, snorting.
  impatient: mood(3, (p) => {
    const tap = pos(wave(p, 4));
    const u = seg(p, 0.4, 0.65);
    const huff = Math.sin(Math.PI * u);
    return shadow(100, 54) + hog({
      bristle: 1 + 0.12 * tap, ripple: 0.06, rph: p * TAU * 4, rot: 2 * wave(p, 4), turn: -0.3,
      eyes: ['half', { lid: 0.35 }], brows: ['angry'], mouth: ['pout'], footR: [4, -6 * tap], nose: [0, 0, 1 + 0.15 * huff],
      arms: [[-1, 14, -16], [1, -14, -12]],
    }) + op(puff(84 - u * 14, 142, 3 + u * 4, '#e2e8f0') + puff(116 + u * 14, 142, 3 + u * 4, '#e2e8f0'), huff * 0.7) +
      op(line('M138 178 l6 -4 M140 186 l8 0', '#e2e8f0', 2), tap > 0.9 ? 1 : 0) + hourglassClock(164, 40, 16, p * 2);
  }),

  // Dance: the washing machine is spinning. Hopping foot to foot, paws up, a wave running along the spines.
  dance: mood(4, (p) => {
    const b = hop(p, 4);
    const sw = wave(p, 2);
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      notes += op(note(30 + i * 62 + 6 * Math.sin(TAU * u), 96 - u * 60, 9, ['#f6c945', '#f687b3', '#90cdf4'][i]), Math.sin(Math.PI * u));
    }
    return shadow(100 + 14 * sw, 54 - 8 * b) + notes + hog({
      cx: 100 + 14 * sw, base: 178 - 10 * b, rot: 12 * sw, sq: 0.03 - 0.05 * b, ripple: 0.32, rph: -p * TAU * 4, bristle: 1.05,
      eyes: ['happy'], mouth: ['grin', { open: 0.8 }], blushO: 0.7,
      arms: [[-1, -52 - 6 * wave(p, 4), -72 + 10 * wave(p, 4)], [1, 52 + 6 * wave(p, 4, 0.5), -72 + 10 * wave(p, 4, 0.5)]],
      footL: [0, -6 * pos(wave(p, 4))], footR: [0, -6 * pos(-wave(p, 4))],
    });
  }),

  // Soaked: hot-water anomaly, stuck under a dripping cloud. Spines flattened and dripping, then a big dog-like shake.
  soaked: mood(4, (p) => {
    const shake = bump(p, 0.66, 0.9);
    const sh = seg(p, 0.7, 0.92);
    let spray = '';
    if (sh > 0 && sh < 1) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.3;
      spray += op(drop(100 + Math.cos(a) * (70 + sh * 40), 120 + Math.sin(a) * (60 + sh * 30), 5, '#90cdf4'), 1 - sh);
    }
    const drips = (sp) => sp.tips.map(([x, y], i) => {
      const u = fract(p * 2 + rnd(i, 21));
      return i % 3 === 1 ? '' : op(drop(x, y + u * 26, 4, '#90cdf4'), (1 - u) * (1 - shake));
    }).join('');
    return op(cloud(100, 22, 22, '#a0aec0'), 0.9) + rain(p, { n: 16, k: 3, area: { x0: 40, x1: 160, y0: 40, y1: 190 } }) +
      ellipse(100, 184, 70, 8, '#2b6cb0', 'opacity="0.5"') + hog({
      rot: 14 * shake * wave(p, 40), droop: 0.85 * (1 - shake) + 0.1, bristle: 0.8 + 0.5 * shake, col: '#5a3d24', colL: '#7b5a3c',
      eyes: shake > 0.2 ? ['closed'] : ['open', { look: [0, 2] }], brows: ['worried'],
      mouth: shake > 0.2 ? ['wavy', { k: p * TAU * 8 }] : ['frown'], tips: drips,
    }) + spray;
  }),

  // Sweaty: upstairs is hot. Spines wilting, tongue out panting, fanning itself with a big leaf.
  sweaty: mood(3, (p) => {
    const fan = wave(p, 6);
    return sun(30, 30, 14, (p * TAU) / 5) + heat(p, 100, 60) + shadow(100, 54) + hog({
      sq: 0.04 + 0.02 * wave(p, 6), droop: 0.5, bristle: 0.9, eyes: ['half', { lid: 0.45 }], mouth: ['tongue', { open: 0.6 + 0.4 * wave(p, 6) }],
      blushCol: '#f56565', blushO: 0.75, arms: [[1, 56, -56]],
      front: () => leaf(56, -56, 2, -20 + 35 * fan, '#68d391'),
    }) + sweat(p, 100, 80, { k: 2, n: 3 });
  }),

  // Snack: the kitchen light at night. Munching a strawberry in both paws, an apple speared on its spines, glancing around.
  snack: mood(4, (p) => {
    const chew = pos(wave(p, 6));
    const gl = seg(p, 0.55, 0.9);
    const look = 4 * Math.sin(TAU * gl);
    let crumbs = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      crumbs += op(circle(96 + i * 5, 160 + u * 20, 1.4, '#e53e3e'), 1 - u);
    }
    return path('M100 0 L60 186 H140 Z', '#fefcbf', 'opacity="0.08"') + rect(92, 0, 16, 6, '#e2e8f0', 2) + shadow(100, 54) + hog({
      eyes: ['open', { look: [look, 0] }], turn: look / 6, mouth: ['chew', { open: chew }], arms: [[-1, -9, -15], [1, 9, -15]],
      tips: (sp) => apple(sp.tips[7][0] - 2, sp.tips[7][1] + 4, 10, 20),
      front: () => strawberry(0, -16, 1),
    }) + crumbs;
  }),

  // Out of breath: one stair climb too many. Paws on knees, body heaving, tongue out, puffs from the snout.
  out_of_breath: mood(3, (p) => {
    const h = wave(p, 3);
    const u = fract(p * 3);
    return stairs(52, 186, 3, 16, 22) + shadow(122, 50) + hog({
      cx: 122, s: 0.9, sq: 0.05 + 0.04 * h, rot: 8, bristle: 0.95 + 0.08 * h, nod: 3,
      eyes: ['closed'], brows: ['worried'], mouth: ['tongue', { open: 0.7 + 0.3 * h }], blushCol: '#f56565', blushO: 0.7,
      arms: [[-1, -26, -6], [1, 26, -6]],
    }) + op(puff(150 + u * 18, 140 - u * 8, 3 + u * 4, '#e2e8f0'), (1 - u) * 0.7) + sweat(p, 122, 78, { k: 3 });
  }),

  // Popcorn: TV scene on. Eyes on the screen, paw going bucket -> mouth, a few kernels stuck in the spines.
  popcorn: mood(3, (p) => {
    const v = 0.5 - 0.5 * cwave(p, 2);
    const hx = lerp(22, 6, v);
    const hy = lerp(8, -26, v);
    const tvc = ['#63b3ed', '#9f7aea', '#68d391'][Math.floor(p * 6) % 3];
    return tvSet(28, 60, tvc) + op(path('M54 50 L130 30 V180 L54 80 Z', tvc), 0.08) + shadow(110, 54) + hog({
      cx: 112, turn: -0.6, eyes: ['open', { look: [-3, 0] }], mouth: v > 0.8 ? ['chew', { open: pos(wave(p, 8)) }] : ['o', { open: 0.5 }],
      arms: [[1, hx, hy]],
      tips: (sp) => kernel(sp.tips[3][0], sp.tips[3][1], 0.9) + kernel(sp.tips[6][0], sp.tips[6][1], 0.9) + kernel(sp.tips[9][0], sp.tips[9][1], 0.9),
      front: () => op(kernel(hx, hy - 3, 0.8), v > 0.1 && v < 0.9 ? 1 : 0),
    }) + popcornBucket(134, 190, 0.9);
  }),

  // Homesick: holiday mode. A suitcase beside it, spines low, a tear, and a thought for the house far away.
  homesick: mood(4, (p) => {
    const u = fract(p * 2);
    const sway = wave(p, 1);
    return suitcase(36, 186) + shadow(120, 48) + hog({
      cx: 120, s: 0.85, rot: 3 * sway, droop: 0.5, bristle: 0.85, nod: 3, eyes: ['open', { look: [-1, 2], scale: 1.05 }], brows: ['worried'], mouth: ['frown'],
      arms: [[-1, -12, -10], [1, 12, -10]],
    }) + op(drop(103, 138 + u * 30, 5, '#90cdf4'), 1 - u) + bubble(150, 40, 26) + houseIcon(150, 54, 0.9) +
      op(sparkle(170, 28, 3 + 2 * wave(p, 2), '#fefcbf'), 0.8);
  }),

  // Swimsuit: the pool is warm. Floating in a swim ring, paws paddling, bobbing on the waves.
  swimsuit: mood(4, (p) => {
    const bob = 3 * wave(p, 2);
    const ph = p * TAU;
    let crest = 'M-10 160';
    for (let x = -10; x <= 210; x += 10) crest += ` L${x} ${160 + 3 * Math.sin(x / 14 + ph * 2)}`;
    const splash = (x, k) => op(burst(x, 150 + bob, 4, 9, 5, '#bee3f8', 1.5, -1.2), pos(wave(p, 4, k)));
    return rect(-10, 120, 220, 90, '#2c5282') + hog({
      base: 180 + bob, rot: 4 * wave(p, 1), eyes: ['happy'], mouth: ['smile'], ripple: 0.08, rph: ph * 2,
      arms: [[-1, -58, -30 + 6 * wave(p, 4)], [1, 58, -30 - 6 * wave(p, 4)]],
    }) + swimRing(100, 152 + bob, 1.05) + path(`${crest} L210 210 L-10 210 Z`, '#4299e1', 'opacity="0.6"') + line(crest, '#bee3f8', 2) +
      splash(42, 0) + splash(158, 0.5);
  }),

  // Penguin: pool frost protection. Frost on the spines, waddling stiffly on the ice like a penguin, paws out.
  penguin: mood(3, (p) => {
    const w = wave(p, 2);
    return ellipse(100, 184, 90, 10, '#bee3f8', 'opacity="0.5"') + line('M40 184 h40 M120 186 h30', '#ffffff', 1.5, 'opacity="0.6"') + shadow(100 + 6 * w, 50) + hog({
      cx: 100 + 6 * w, rot: 10 * w, base: 178 - 3 * hop(p, 4), col: '#6f5a4a', skin: '#ece2d4', blushCol: '#90cdf4',
      eyes: ['open'], mouth: ['o', { open: 0.4 }], arms: [[-1, -60, -10 + 3 * wave(p, 8)], [1, 60, -10 - 3 * wave(p, 8)]],
      footL: [0, -5 * pos(w)], footR: [0, -5 * pos(-w)],
      tips: (sp) => sp.tips.map(([x, y]) => circle(x, y, 2.4, '#ffffff')).join(''),
    }) + snow(p, { n: 10, seed: 31 });
  }),

  // Nauseous: pool pH out of range. Green, spiral eyes, wobbling in circles, cheeks puffed, spines limp.
  nauseous: mood(4, (p) => {
    const gulp = bump(p, 0.55, 0.7);
    let bubbles = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p + i / 4);
      bubbles += op(circle(40 + i * 40 + 6 * Math.sin(TAU * u * 2), 170 - u * 140, 3 + u * 3, 'none', 'stroke="#c6f6d5" stroke-width="1.5"'), Math.sin(Math.PI * u));
    }
    return bubbles + shadow(100 + 8 * cwave(p, 1), 52) + hog({
      cx: 100 + 8 * cwave(p, 1), rot: 8 * wave(p, 1), sq: 0.06 * gulp, skin: '#cfe4b0', droop: 0.4, ripple: 0.1, rph: p * TAU,
      eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['pout'], blushCol: '#68d391', blushO: 0.4 + 0.4 * gulp,
    });
  }),

  // Worried: pool pump error. Half rolled up, glancing left and right, biting its lip, wringing its paws.
  worried: mood(3, (p) => {
    const look = 3 * wave(p, 2);
    return op(warning(166, 34, 1), 0.6 + 0.4 * pos(wave(p, 3))) + shadow(100, 52) + hog({
      ball: 0.18, bristle: 1.1 + 0.08 * wave(p, 6), ripple: 0.06, rph: p * TAU * 6, turn: look / 4,
      eyes: ['open', { look: [look, 0] }], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 4 }],
      arms: [[-1, -6 + 3 * wave(p, 6), -14], [1, 6 - 3 * wave(p, 6), -14]],
    }) + sweat(p, 132, 74, { n: 1, k: 1 });
  }),

  // Curious: someone in the street. Leaning in, snout twitching at a ladybug, a question mark popping up.
  curious: mood(4, (p) => {
    const lean = ease(seg(p, 0, 0.3)) * (1 - ease(seg(p, 0.8, 1)));
    const tw = lean * wave(p, 16);
    const q = bump(p, 0.45, 0.85);
    return shadow(100 + 8 * lean, 54) + hog({
      cx: 100 + 8 * lean, rot: 10 * lean, turn: 0.9 * lean, eyes: ['open', { look: [3 * lean, 2 * lean], scale: 1.1 }], brows: ['up', { lift: 2 }],
      mouth: ['o', { open: 0.3 }], nose: [2 * lean, tw, 1 + 0.12 * Math.abs(tw)],
    }) + op(line('M152 130 q4 -3 0 -6 M157 133 q5 -5 0 -11', DARK, 1.6), Math.abs(tw)) +
      ladybug(170 - 4 * wave(p, 1), 180, 1.1, wave(p, 8)) + op(glyphQuestion(150, 46 - 6 * q, 22 * (0.6 + 0.4 * q), '#f6c945'), q);
  }),

  // Excited: the doorbell rings! Big hops, the spines popping out at each jump, star eyes, the bell swinging.
  excited: mood(3, (p) => {
    const b = hop(p, 3);
    return bellIcon(164, 40, 25 * wave(p, 6)) + op(burst(164, 34, 20, 28, 6, '#f6c945', 2.5), pos(wave(p, 6))) + shadow(100, 56 - 14 * b, 0.35 - 0.15 * b) + hog({
      base: 178 - 24 * b, sq: 0.06 * (1 - b) - 0.05 * b, bristle: 1 + 0.45 * b, ripple: 0.1, rph: p * TAU * 3,
      eyes: ['star', { rot: p * TAU }], mouth: ['grin', { open: 1 }], blushO: 0.75,
      arms: [[-1, -56, -74], [1, 56, -74]],
    });
  }),

  // Sad: a missed call not seen yet. Spines lying flat, head down, tears streaming, the phone blinking.
  sad: mood(4, (p) => {
    let tears = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      tears += op(drop(i ? 118 : 82, 132 + u * 34, 5, '#90cdf4'), 1 - u);
    }
    return phoneIcon(34, 186, 0.5 + 0.5 * pos(wave(p, 2))) + shadow(108, 52) + hog({
      cx: 108, s: 0.95, droop: 0.9, bristle: 0.7, sq: 0.04 + 0.02 * wave(p, 1), nod: 4,
      eyes: ['open', { look: [0, 2] }], brows: ['worried'], mouth: ['frown'], blushO: 0.3,
    }) + tears;
  }),

  // Shush: do-not-disturb. A paw on the snout, eyes closed, spines smoothed down, the sign swinging.
  shush: mood(4, (p) => {
    let shh = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      shh += op(line(`M${124 + u * 18} ${150 - u * 4} q4 -5 0 -10`, '#e2e8f0', 1.6), Math.sin(Math.PI * u));
    }
    return dndSign(36, 46, 8 * wave(p, 1)) + shadow(100, 52) + hog({
      droop: 0.3, bristle: 0.85, sq: 0.02 * wave(p, 1), rot: 2 * wave(p, 1), eyes: ['closed'], mouth: ['pout'],
      arms: [[1, 2, -26]], face: () => line('M2 -26 V-48', SKIN_D, 5.5) + line('M2 -26 V-47', SKIN, 3.5),
    }) + shh;
  }),

  // Building: firmware update in progress. Hard hat, nails stuck in the spines, hammering a plank, gears turning.
  building: mood(3, (p) => {
    const c = fract(p * 3);
    const a = c < 0.6 ? lerp(20, -70, ease(c / 0.6)) : lerp(-70, 20, ((c - 0.6) / 0.4) ** 2);
    const hit = c < 0.1 ? 1 - c / 0.1 : 0;
    let tape = '';
    for (let i = 0; i < 12; i++) tape += path(`M${i * 20 - 10} 200 l10 -10 h10 l-10 10 Z`, DARK);
    return gear(30, 34, 16, '#a0aec0', p * TAU / 4) + gear(54, 52, 11, '#718096', -p * TAU / 4 * (16 / 11) + 0.2) +
      rect(-10, 190, 220, 10, '#f6c945') + tape + rect(150, 168, 48, 10, '#975a16', 2) + line('M178 168 v-6', '#a0aec0', 2.5) +
      shadow(100, 54) + hog({
      sq: 0.03 * hit, eyes: ['open', { look: [3, 1] }], turn: 0.5, mouth: ['smirk'], brows: ['angry', { lift: -1 }],
      arms: [[1, 52, -24]],
      tips: (sp) => line(`M${sp.tips[2][0]} ${sp.tips[2][1]} l-4 -8 M${sp.tips[5][0]} ${sp.tips[5][1]} l0 -9 M${sp.tips[8][0]} ${sp.tips[8][1]} l5 -7`, '#cbd5e0', 2),
      front: () => hardHat(0, -96, 0.95) + hammer(52, -24, a),
    }) + op(burst(178, 164, 6, 14, 6, '#fefcbf', 2), hit);
  }),

  // Lost: the Wi-Fi is weak. Turning left and right with a map upside down, sniffing the air, signal flickering.
  lost: mood(4, (p) => {
    const t = wave(p, 2);
    const bars = [1, 2, 0, 1][Math.floor(p * 8) % 4];
    return wifi(100, 36, 1, bars) + shadow(100, 54) + hog({
      turn: t, rot: 3 * t, eyes: ['open', { look: [3 * t, -1] }], brows: ['worried'], mouth: ['flat'],
      nose: [0, pos(wave(p, 12)) * -1.5, 1 + 0.1 * pos(wave(p, 12))], ripple: 0.06, rph: p * TAU,
      arms: [[-1, -14, -6], [1, 14, -6]], front: () => mapSheet(0, -4, 180 + 6 * t),
    }) + op(glyphQuestion(t > 0 ? 160 : 40, 60, 18, '#a3bffa'), Math.abs(t));
  }),

  // Umbrella: it is raining. Snug under a big umbrella, stomping happily in the puddles.
  umbrella: mood(4, (p) => {
    const st = wave(p, 4);
    const tilt = 6 * wave(p, 2);
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 4 + i / 2);
      rings += op(ellipse(i ? 128 : 72, 184, 8 + u * 18, 2 + u * 4, 'none', 'stroke="#90cdf4" stroke-width="1.5"'), 1 - u);
    }
    return rain(p, { n: 8, area: { x0: -10, x1: 70 } }) + rain(p, { n: 8, seed: 5, area: { x0: 176, x1: 210 } }) +
      ellipse(100, 184, 76, 8, '#2b6cb0', 'opacity="0.45"') + rings + hog({
      base: 178 - 4 * hop(p, 4), eyes: ['happy'], mouth: ['grin', { open: 0.6 }], blushO: 0.6, arms: [[1, 26, -70]],
      footL: [0, -7 * pos(st)], footR: [0, -7 * pos(-st)],
    }) + umbrella(126, 8, 1.25, '#e53e3e', '#f6c945', tilt) +
      op(burst(80, 46, 3, 8, 5, '#bee3f8', 1.4), pos(wave(p, 5))) + op(burst(160, 40, 3, 8, 5, '#bee3f8', 1.4), pos(wave(p, 5, 0.5)));
  }),

  // Beanie: frosty outside. Cosy in beanie and scarf, spines poking through the wool, breath vapour, light snow.
  beanie: mood(3, (p) => {
    const u = fract(p);
    return shadow(100, 54) + hog({
      rot: 3 * wave(p, 1), eyes: ['happy'], mouth: ['smile'], blushCol: '#fc8181', blushO: 0.75,
      tips: (sp) => sp.tips.slice(3, 8).map(([x, y]) => path(`M${x - 4} ${y + 10} L${x} ${y - 6} L${x + 4} ${y + 10} Z`, SPINE, `stroke="${SPINE_D}" stroke-width="2"`)).join(''),
      front: () => beanie(0, -84, 1.15, '#3182ce', '#f7fafc') + scarf(0, -8, 44, 1, wave(p, 1)),
    }) + op(puff(118 + u * 16, 152 - u * 10, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.6) + snow(p, { n: 10, seed: 41 });
  }),

  // Sunglasses: sunny and hot. Cool shades with a glint, spines slicked back into a quiff, a slow nod.
  sunglasses: mood(4, (p) => {
    const nod = 2 * hop(p, 4);
    return sun(168, 30, 13, (p * TAU) / 5) + shadow(100, 54) + hog({
      lean: -22, rot: -3, nod, eyes: ['open'], mouth: ['smirk'], blushO: 0.4, arms: [[-1, -50, -10]],
      face: ({ tx, ty }) => sunglasses(tx, -54 + ty, 0.8, seg(p, 0.3, 0.5) > 0 && seg(p, 0.3, 0.5) < 1 ? seg(p, 0.3, 0.5) : -1),
    });
  }),

  // Windswept: strong wind. Every spine blown sideways, feet braced, leaves flying past, one caught in the spines.
  windswept: mood(3, (p) => {
    let leaves = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + rnd(i, 51));
      leaves += leaf(-20 + u * 240, 40 + rnd(i, 52) * 120 + 10 * Math.sin(TAU * u * 2), 1, u * 720, ['#68d391', '#ed8936', '#ecc94b', '#c05621'][i]);
    }
    let streaks = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 3 + i / 3);
      streaks += op(line(`M${-30 + u * 260} ${50 + i * 40} h-30`, '#e2e8f0', 1.6), 0.5 * Math.sin(Math.PI * u));
    }
    return streaks + shadow(100, 56) + hog({
      lean: 26 + 8 * wave(p, 6), ripple: 0.12, rph: p * TAU * 6, rot: -6, eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 6 }], blushO: 0.4,
      footL: [-4, 0], footR: [4, 0],
      tips: (sp) => leaf(sp.tips[6][0], sp.tips[6][1] + 6, 1.1, 70 + 20 * wave(p, 6), '#ed8936'),
    }) + leaves;
  }),

  // Hiding: thunderstorm. Rolled into a tight trembling ball; now and then two eyes peek out. Lightning flashes.
  hiding: mood(4, (p) => {
    const peek = bump(p, 0.2, 0.55);
    const flash = bump(p, 0.7, 0.76) + 0.6 * bump(p, 0.79, 0.83);
    const tr = 1.2 * wave(p, 30) * (1 - peek * 0.7);
    return cloud(150, 26, 18, '#4a5568') + op(bolt(150, 40, 34, '#f6c945'), flash > 0.1 ? 1 : 0) + rain(p, { n: 14, seed: 61, k: 3 }) +
      shadow(100, 58) + hog({
      cx: 100 + tr, ball: 1, bristle: 1.1 + 0.2 * flash, ripple: 0.05, rph: p * TAU * 10,
      front: () => op(ellipse(0, -34, 20, 8 * peek + 0.5, '#2d1d0f') + eyes(-7, 7, -34, 'dot', { r: 7, col: '#ffffff', look: [2 * wave(p, 2), 0] }), peek > 0.15 ? 1 : 0),
    }) + veil('#ffffff', 0.5 * clamp(flash));
  }),

  // Sunset: watching the sun go down over the sea from the beach, warm light on the spine tips, birds gliding.
  sunset: mood(4, (p) => {
    let birds = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      const x = 210 - u * 240;
      const y = 40 + i * 18 + 4 * Math.sin(TAU * u * 3);
      const f = 3 * wave(p, 6, i * 0.3);
      birds += line(`M${x - 6} ${y - f} q3 -2 6 ${f} q3 -2 6 ${-f}`, '#2d3748', 1.6);
    }
    let shimmer = '';
    for (let i = 0; i < 4; i++) shimmer += op(line(`M${150 - 10 + i * 2} ${132 + i * 8} h${20 - i * 4}`, '#fbd38d', 2), 0.5 + 0.5 * wave(p, 2, i * 0.25));
    return rect(-10, -10, 220, 220, '#f6ad55', 0, 'opacity="0.12"') + circle(150, 120, 24, '#f6ad55') + rect(-10, 120, 220, 50, '#2c5282') + shimmer +
      rect(-10, 168, 220, 40, '#b7791f') + birds + hog({
      cx: 70, base: 186, s: 0.75, turn: 0.9, eyes: ['happy'], mouth: ['smile'], sq: 0.02 * wave(p, 1), blushO: 0.6,
      tips: (sp) => sp.tips.slice(5).map(([x, y]) => circle(x, y, 2.4, '#fbd38d')).join(''),
    });
  }),

  // Asleep: night. Curled up on a bed of leaves, breathing slowly, a nose bubble swelling, z's floating.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    const bub = 0.5 + 0.5 * br;
    let bed = '';
    for (let i = 0; i < 6; i++) bed += leaf(40 + i * 24, 188, 1.6, -70 + i * 28, ['#c05621', '#dd6b20', '#b7791f'][i % 3]);
    return moon(40, 34, 14) + twinkles(p, { n: 5, seed: 71, area: { x0: 70, x1: 190, y0: 14, y1: 70 } }) + bed + hog({
      ball: 1, s: 1 + 0.02 * br, sq: -0.02 * br,
      front: () => ellipse(20, -20, 5, 4, DARK) + circle(30 + 4 * bub, -22, 3 + 7 * bub, '#bee3f8', 'opacity="0.55"'),
    }) + zzz(p, 140, 90);
  }),

  // Yawn: morning wake-up. A big stretch with spines fanned out, a huge yawn with a tear, then blinking awake.
  yawn: mood(4, (p) => {
    const st = curl(p, 0.05, 0.3, 0.55, 0.7);
    const y = bump(p, 0.12, 0.62);
    const bl = bump(p, 0.72, 0.78) + bump(p, 0.82, 0.88);
    return sun(170, 40, 10, p * TAU / 10, '#fbd38d') + shadow(100, 54) + hog({
      sq: -0.08 * st, bristle: 1 + 0.35 * st, eyes: y > 0.2 ? ['closed'] : ['open', { blink: bl }], mouth: ['yawn', { open: y }],
      arms: [[-1, lerp(-46, -56, st), lerp(-14, -88, st)], [1, lerp(46, 56, st), lerp(-14, -88, st)]],
    }) + op(drop(126, 124, 5, '#90cdf4'), bump(p, 0.45, 0.7));
  }),

  // Coffee: weekday morning. Sleepy, a sip from the steaming mug, then the spines spring up wide awake.
  coffee: mood(3, (p) => {
    const sip = curl(p, 0.2, 0.32, 0.45, 0.55);
    const zing = bump(p, 0.5, 0.75);
    const my = lerp(0, -12, sip);
    return shadow(100, 54) + hog({
      bristle: 0.85 + 0.6 * zing, ripple: 0.15 * zing, rph: p * TAU * 10, base: 178 - 6 * zing,
      eyes: zing > 0.2 ? ['wide', { pupil: 0.45 }] : sip > 0.3 ? ['closed'] : ['half', { lid: 0.6 }], mouth: zing > 0.2 ? ['grin', { open: 0.6 }] : ['flat'],
      arms: [[-1, -12, -8 + my], [1, 12, -8 + my]],
      front: () => mug(0, 4 + my, 0.7, '#f7fafc') + (sip > 0.5 ? '' : steam(p, 0, -16 + my, { k: 2 })),
    }) + op(burst(100, 70, 60, 74, 10, '#f6c945', 2.5), zing);
  }),

  // Santa: December. Santa hat, fairy lights strung along the spine tips blinking in turn, a gift, snow.
  santa: mood(4, (p) => {
    const cols = ['#f56565', '#f6c945', '#48bb78', '#63b3ed'];
    return gift(172, 188, 0.9) + shadow(96, 54) + hog({
      cx: 96, rot: 2 * wave(p, 1), eyes: ['happy'], mouth: ['grin', { open: 0.6 }], blushO: 0.7,
      tips: (sp) => line(`M${sp.tips.map(([x, y]) => `${x} ${y + 6}`).join(' L')}`, '#2f855a', 1.2) +
        sp.tips.map(([x, y], i) => lightBulb(x, y + 8, cols[i % 4], Math.floor(p * 8 + i) % 4 !== 0)).join(''),
      front: () => santaHat(0, -98, 0.9, wave(p, 2)),
    }) + snow(p, { n: 10, seed: 81 });
  }),

  // Pumpkin: Halloween. Holding a glowing jack-o'-lantern, autumn leaves in its spines; a bat swoops and it bristles.
  pumpkin: mood(4, (p) => {
    const boo = bump(p, 0.55, 0.72);
    const glow = 0.5 + 0.5 * wave(p, 7);
    const bx = 220 - fract(p) * 260;
    return op(circle(100, 160, 46, '#f6ad55'), 0.08 + 0.06 * glow) + bat(40, 40 + 6 * wave(p, 2), 1, wave(p, 8)) + shadow(100, 54) + hog({
      base: 178 - 10 * boo, bristle: 1 + 0.5 * boo, eyes: boo > 0.3 ? ['wide', { pupil: 0.4 }] : ['happy'], mouth: boo > 0.3 ? ['scream', { open: 0.7 }] : ['grin', { open: 0.5 }],
      arms: [[-1, -18, -4], [1, 18, -4]],
      tips: (sp) => leaf(sp.tips[2][0], sp.tips[2][1] + 8, 1.2, -40, '#dd6b20') + leaf(sp.tips[8][0], sp.tips[8][1] + 8, 1.2, 50, '#c05621'),
      front: () => pumpkin(0, 6, 0.75, glow),
    }) + bat(bx, 70 + 20 * Math.sin(TAU * fract(p)), 1.3, wave(p, 10));
  }),

  // Party: a birthday. Party hat, cake, a balloon drifts onto the spines and pops; startled, then laughing. Confetti.
  party: mood(4, (p) => {
    const drift = ease(seg(p, 0.1, 0.55));
    const popped = p >= 0.55 && p < 0.9;
    const back = seg(p, 0.9, 1);
    const pu = seg(p, 0.55, 0.65);
    const start = bump(p, 0.55, 0.7);
    const bx = lerp(176, 158, drift);
    const by = lerp(52, 78, drift);
    const ball = popped ? '' : op(balloon(bx, by, '#f56565', 186, 186), p >= 0.9 ? back : 1);
    return cake(40, 188, 0.85, 0.5 + 0.5 * wave(p, 6)) + shadow(100, 54) + hog({
      base: 178 - 10 * start, bristle: 1 + 0.4 * start, eyes: start > 0.3 ? ['wide', { pupil: 0.45 }] : ['happy'],
      mouth: start > 0.3 ? ['o', { open: 0.9 }] : ['grin', { open: 0.8 * (p > 0.7 && p < 0.9 ? 0.6 + 0.4 * wave(p, 16) : 0.7) }], blushO: 0.7,
      front: () => partyHat(-6, -98, 0.8, -8),
    }) + ball + op(burst(158, 78, 6, 22, 8, '#f56565', 2.5), pu > 0 && pu < 1 ? 1 - pu : 0) + confetti(p, { n: 14, seed: 91 });
  }),

  // New Year: fireworks bursting overhead, looking up in awe, a sparkler crackling in its paw.
  new_year: mood(4, (p) => {
    const f1 = seg(p, 0.05, 0.55);
    const f2 = seg(p, 0.4, 0.9);
    const f3 = fract(p + 0.3);
    const flash = 0.08 * (bump(p, 0.05, 0.25) + bump(p, 0.4, 0.6));
    return veil('#f6c945', flash) + firework(50, 46, 30, f1, '#f687b3', 12) + firework(150, 36, 34, f2, '#63b3ed', 14) + firework(104, 22, 20, f3, '#f6c945', 10) +
      shadow(100, 54) + hog({
      nod: -2, eyes: ['open', { look: [0, -3], scale: 1.1 }], mouth: ['o', { open: 0.7 }], blushO: 0.6, arms: [[1, 52, -30]],
      front: () => sparklerStick(52, -30, p),
    });
  }),

  // Prankster: April Fools'. A paper fish stuck on its own spines, a paw over a sly grin, shaking with giggles.
  prankster: mood(3, (p) => {
    const gig = bump(p, 0.3, 0.85);
    return shadow(100, 54) + hog({
      cx: 100 + 2 * gig * wave(p, 14), base: 178 - 3 * gig * hop(p, 7), rot: -4 * gig, bristle: 1 + 0.1 * gig * pos(wave(p, 7)),
      eyeL: ['happy'], eyeR: gig > 0.3 ? ['happy'] : ['open', { look: [-2, 0] }], mouth: ['grin', { open: 0.5 }], blushO: 0.7,
      arms: [[1, 8 + 4 * gig, -22]],
      tips: (sp) => paperFish(sp.tips[2][0] + 4, sp.tips[2][1] + 10, -40 + 8 * wave(p, 2)),
    }) + op(sparkle(150, 70, 5, '#f6c945') + sparkle(164, 94, 3.5, '#f6c945'), gig);
  }),

  // Lazy: Sunday afternoon. Sprawled in a deck chair, paws behind its head, a toe wiggling, a leaf drifting down.
  lazy: mood(4, (p) => {
    const u = fract(p);
    return sun(170, 28, 11, p * TAU / 10, '#f6e05e') + lounger(100, 186) + hog({
      base: 172, rot: -14, sq: 0.1 + 0.02 * wave(p, 1), eyes: ['half', { lid: 0.65 }], mouth: ['smile'], blushO: 0.4,
      arms: [[-1, -30, -82], [1, 30, -82]], footR: [6, -6 + 3 * wave(p, 4)],
    }) + leaf(40 + 30 * Math.sin(TAU * u * 2), -10 + u * 210, 1.4, 40 * Math.sin(TAU * u * 3), '#ed8936');
  }),

  // Hello: someone arrives in front of the tablet. Waving a paw while a wave ripples through its spines.
  hello: mood(3, (p) => {
    const b = hop(p, 2);
    const a = (-20 + 28 * wave(p, 3)) * Math.PI / 180;
    const hx = 58 + Math.sin(a) * 18;
    const hy = -82 + (1 - Math.cos(a)) * 8;
    return shadow(100, 54) + hog({
      base: 178 - 4 * b, ripple: 0.25, rph: -p * TAU * 3, eyes: ['open', { blink: bump(p, 0.7, 0.78) }], mouth: ['grin', { open: 0.9 }], blushO: 0.7,
      arms: [[1, hx, hy]],
    }) + op(line(`M${100 + hx + 10} ${178 + hy - 10} l6 -4 M${100 + hx + 12} ${178 + hy} l7 0`, '#e2e8f0', 2), 0.5 + 0.5 * wave(p, 6)) +
      twinkles(p, { n: 3, seed: 101, area: { x0: 20, x1: 60, y0: 30, y1: 80 }, col: '#f6c945' });
  }),

  // Bored: nobody all day. Flat on its belly, chin down, nudging an apple back and forth with its snout, sighing.
  bored: mood(4, (p) => {
    const r = wave(p, 1);
    const sigh = bump(p, 0.6, 0.9);
    const ax = 160 + 10 * r;
    const u = seg(p, 0.62, 0.9);
    return shadow(100, 64) + hog({
      sq: 0.14 + 0.03 * sigh, nod: 6, turn: 0.4, eyes: ['half', { lid: 0.6, look: [2, 2] }], mouth: ['flat'], blushO: 0.25,
      footL: [-8, 0], footR: [8, 0], droop: 0.3,
    }) + apple(ax, 172, 10, r * 60) + op(puff(130 + u * 16, 146 - u * 6, 3 + u * 4, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7);
  }),

  // Content: nothing to report. Gentle rocking, a sniff, a blink, a leaf twirling down behind.
  content: mood(3, (p) => {
    const u = fract(p);
    const sniff = bump(p, 0.25, 0.45);
    return leaf(150 + 16 * Math.sin(TAU * u * 2), -12 + u * 216, 1.3, 30 * Math.sin(TAU * u * 2), '#9ae6b4') + shadow(100, 55) + hog({
      rot: 3 * wave(p, 1), ripple: 0.05, rph: p * TAU, eyes: ['open', { blink: bump(p, 0.68, 0.76) }], mouth: ['smile'],
      nose: [0, -1.5 * sniff * pos(wave(p, 12)), 1 + 0.12 * sniff],
    }) + twinkles(p, { n: 3, seed: 111, area: { x0: 20, x1: 60, y0: 30, y1: 80 }, col: '#fefcbf', size: 5 });
  }),
};

export default { id: 'piquou', name: { fr: 'Piquou', en: 'Piquou' }, bg: BG, moods };
