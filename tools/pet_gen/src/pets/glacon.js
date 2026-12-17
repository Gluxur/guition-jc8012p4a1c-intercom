// Glaçon: a little penguin (2026-12-17 mock-up). He loves the cold and hates
// the heat; he waddles, flaps his flippers, belly-slides and talks with his beak.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphQuestion, note, heart, drop, bolt, puff, cloud,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  cake, pumpkin, bat, gift, thermometer, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#2f5d84';
const INK = '#2d3748';
const WHITE = '#f7fafc';
const ORANGE = '#ed8936';
const ORANGE_D = '#c05621';
const ICE = '#d6eaf8';
const ICE_D = '#a9cce3';
const SEA = '#1f4e79';
const NIGHT = '#16263a';

// ---------- the penguin ----------
// Body coordinates are the mock-up's: head top y 62, face patch around (100, 106),
// eyes y 104, beak 117..128, feet y 180, shoulders (56, 104) and (144, 104).

const shoulder = (side) => (side < 0 ? [56, 104] : [144, 104]);

// Flipper raise angle a (degrees): 0 hanging, 90 straight out, 180 straight up,
// negative = folded across the belly.
function flipper(side, a, col) {
  const cx = side < 0 ? 46 : 154;
  const [sx, sy] = shoulder(side);
  return g(ellipse(cx, 132, 12, 30, col, `transform="rotate(${-side * 20} ${cx} 132)"`), `rotate(${side < 0 ? a : -a} ${sx} ${sy})`);
}

// Tip of a flipper (body coordinates), f = fraction of its length.
function flipTip(side, a, f = 1) {
  const th = ((side < 0 ? a : -a) * Math.PI) / 180;
  const vx = 20.3 * side * f;
  const vy = 56.2 * f;
  const [sx, sy] = shoulder(side);
  return [sx + vx * Math.cos(th) - vy * Math.sin(th), sy + vx * Math.sin(th) + vy * Math.cos(th)];
}

// Beak, k = opening 0..1.
function beak(k = 0, col = ORANGE) {
  const o = 7 * k;
  return (k > 0.02 ? path(`M91 ${118 - o * 0.3} L109 ${118 - o * 0.3} L100 ${127 + o} Z`, '#742a2a') : '') +
    path(`M93 ${120 + o * 0.5} L107 ${120 + o * 0.5} L100 ${128 + o} Z`, ORANGE_D) +
    path(`M91 ${117 - o * 0.3} L109 ${117 - o * 0.3} L100 ${125 - o * 0.2} Z`, col);
}

// The whole penguin. Options:
//   x, lift, rot (about the feet), sx, sy (squash about the feet)
//   fl, fr: flipper angles; frontL / frontR: draw that flipper over the belly
//   footL, footR: foot lift; face: [dx, dy] shift; tilt: head tilt
//   eyes / eyeL / eyeR: [type, opts]; brows; beak; mouth (null = none); blush
//   body, faceCol, bellyCol, beakCol; head(), belly(), under(), over(): extra layers in body coordinates
function pingu(o = {}) {
  const { x = 100, lift = 0, rot = 0, sx = 1, sy = 1, fl = 0, fr = 0, body = INK, faceCol = WHITE, bellyCol = WHITE } = o;
  const [fx, fy] = o.face ?? [0, 0];
  const [et, eo = {}] = o.eyes ?? ['open'];
  const mo = o.mouth === undefined ? ['smile'] : o.mouth;
  let s = o.under ? o.under() : '';
  if (!o.frontL) s += flipper(-1, fl, body);
  if (!o.frontR) s += flipper(1, fr, body);
  s += ellipse(100, 122, 54, 60, body) + ellipse(100, 140, 38, 40, bellyCol);
  if (o.belly) s += o.belly();
  let face = ellipse(100, 106, 36, 24, faceCol);
  if (o.blush) face += blush(76, 124, 116, 5, o.blushCol ?? '#f687b3', o.blush);
  if (o.brows) face += brows(85, 115, 104, o.brows[0], { r: 7, ...(o.brows[1] ?? {}) });
  if (o.eyeL) {
    face += eyes(85, 85, 104, o.eyeL[0], { r: 7, skin: faceCol, ...(o.eyeL[1] ?? {}) });
    face += eyes(115, 115, 104, o.eyeR[0], { r: 7, skin: faceCol, ...(o.eyeR[1] ?? {}) });
  } else {
    face += eyes(85, 115, 104, et, { r: 7, skin: faceCol, ...eo });
  }
  if (mo) face += mouth(100, 137, 6, mo[0], mo[1] ?? {});
  face += beak(o.beak ?? 0, o.beakCol ?? ORANGE);
  if (o.head) face += o.head();
  const ftf = `${fx || fy ? `translate(${fx} ${fy})` : ''}${o.tilt ? ` rotate(${o.tilt} 100 118)` : ''}`;
  s += ftf ? g(face, ftf) : face;
  s += ellipse(80, 180 - (o.footL ?? 0), 14, 6, ORANGE) + ellipse(120, 180 - (o.footR ?? 0), 14, 6, ORANGE);
  if (o.frontL) s += flipper(-1, fl, body);
  if (o.frontR) s += flipper(1, fr, body);
  if (o.over) s += o.over();
  return g(s, `translate(${x - 100} ${-lift}) rotate(${rot} 100 180) translate(100 180) scale(${sx} ${sy}) translate(-100 -180)`);
}

// ---------- scenery and props only Glaçon uses ----------

const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));

function floe(x = 100, w = 84, y = 184) {
  return ellipse(x, y + 5, w, 11, ICE_D) + ellipse(x, y, w, 10, ICE);
}
function shadow(x = 100, rx = 44, o = 0.3, y = 184) {
  return ellipse(x, y, rx, 6, '#0b2540', `opacity="${o}"`);
}
// Sea from y0 down, with scrolling wave crests.
function sea(p, y0 = 150, col = SEA, k = 1) {
  let crests = '';
  for (let r = 0; r < 3; r++) {
    for (let i = -1; i < 6; i++) {
      const x = i * 44 + fract(p * k + r * 0.3) * 44 * (r % 2 ? -1 : 1);
      crests += line(`M${x} ${y0 + 12 + r * 16} q8 -4 16 0`, '#5b8fbf', 1.8);
    }
  }
  return rect(-10, y0, 220, 220 - y0, col) + crests;
}
function fish(x, y, s = 1, rot = 0, col = '#90cdf4') {
  return g(path('M-12 0 Q-2 -8 8 -2 L15 -8 L13 0 L15 8 L8 2 Q-2 8 -12 0 Z', col) + circle(-6, -1.5, 1.5, DARK) +
    line('M-1 -4 q2 4 0 8', '#4a90c2', 1.1), `translate(${x} ${y}) rotate(${rot}) scale(${s})`);
}
function iceBlock(x, y, s = 1, col = ICE) { // centre
  return rect(x - 12 * s, y - 8 * s, 24 * s, 16 * s, col, 2 * s) + line(`M${x - 8 * s} ${y - 4 * s} h${8 * s}`, '#ffffff', 1.5 * s);
}
function igloo(x, y, r, door = true) { // bottom centre
  let bricks = '';
  for (let i = 1; i < 4; i++) {
    const yy = y - (r * i) / 4;
    const hw = r * Math.sqrt(1 - (i / 4) ** 2);
    bricks += line(`M${x - hw} ${yy} H${x + hw}`, ICE_D, 1.6);
    for (let j = 0; j < 4; j++) {
      const bx = x - hw + ((j + (i % 2) * 0.5 + 0.5) * 2 * hw) / 4.5;
      bricks += line(`M${bx} ${yy} v${r / 4}`, ICE_D, 1.4);
    }
  }
  return path(`M${x - r} ${y} A${r} ${r} 0 0 1 ${x + r} ${y} Z`, ICE) + bricks +
    (door ? path(`M${x - r * 0.32} ${y} v${-r * 0.3} a${r * 0.32} ${r * 0.32} 0 0 1 ${r * 0.64} 0 v${r * 0.3} Z`, '#1a2a3d') : '');
}
function snowball(x, y, r = 7) {
  return circle(x, y, r, '#ffffff', 'stroke="#a9cce3" stroke-width="1.5"') + circle(x - r * 0.3, y - r * 0.3, r * 0.35, '#ebf8ff');
}
function battery(x, y, level, col) {
  return rect(x - 16, y - 8, 32, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 16, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (level ? rect(x - 13, y - 5, 7, 10, col, 1.5) : '');
}
function washer(x, y, s, light, spin) { // bottom-left corner
  const cx = x + 20 * s;
  const cy = y - 24 * s;
  let socks = '';
  for (let i = 0; i < 2; i++) {
    const a = spin * TAU + i * Math.PI;
    socks += ellipse(cx + Math.cos(a) * 5 * s, cy + Math.sin(a) * 5 * s, 4 * s, 2.5 * s, i ? '#f6e05e' : '#fc8181');
  }
  return rect(x, y - 48 * s, 40 * s, 48 * s, '#e2e8f0', 4 * s) + rect(x, y - 48 * s, 40 * s, 9 * s, '#cbd5e0', 4 * s) +
    circle(x + 32 * s, y - 43 * s, 2.2 * s, light) + circle(cx, cy, 13 * s, '#a0aec0') + circle(cx, cy, 10.5 * s, '#2c5282') + socks;
}
function phone(x, y, rot, badge) { // centre
  return g(rect(-9, -15, 18, 30, '#1a202c', 3) + rect(-7, -12, 14, 22, '#63b3ed', 1.5) +
    path('M-3 -4 q0 -3 3 -3 l1.5 2 l-1.5 1.5 q0.8 2 3 3 l1.5 -1.5 l2 1.5 q0 3 -3 3 q-6.5 -0.5 -6.5 -6.5 Z', '#fc8181') +
    op(circle(8, -14, 5, '#e53e3e') + line('M7.5 -16 v4', '#ffffff', 1.5), badge), `translate(${x} ${y}) rotate(${rot})`);
}
function bell(x, y, rot) {
  return g(path('M-11 6 Q-11 -13 0 -13 Q11 -13 11 6 L15 10 H-15 Z', '#f6c945') + circle(0, -15, 3, '#f6c945') + circle(0, 12, 3.2, '#d69e2e'),
    `translate(${x} ${y}) rotate(${rot} 0 -15)`);
}
function tv(x, y, glow) { // bottom centre
  return rect(x - 28, y - 40, 56, 40, '#1a202c', 4) + rect(x - 24, y - 36, 48, 32, glow, 2) + line(`M${x - 10} ${y} l-6 8 M${x + 10} ${y} l6 8`, '#1a202c', 2.5);
}
function stairs(x, y, n, w = 22, h = 18) { // bottom-left corner, going up to the right
  let d = `M${x} ${y}`;
  for (let i = 0; i < n; i++) d += ` v${-h} h${w}`;
  return path(`${d} V${y} Z`, '#8a6a4f') + line(d, '#c8a98a', 3);
}
function sparkler(x, y, p) { // stick from (x, y), spark at the top
  const sx = x;
  const sy = y - 30;
  let sp = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + p * TAU * 3;
    const r = 6 + 5 * (0.5 + 0.5 * Math.sin(TAU * (p * 6 + i * 0.37)));
    sp += line(`M${sx} ${sy} L${sx + Math.cos(a) * r} ${sy + Math.sin(a) * r}`, i % 2 ? '#fefcbf' : '#f6ad55', 1.2);
  }
  return line(`M${x} ${y} L${sx} ${sy}`, '#a0aec0', 1.8) + sp + circle(sx, sy, 2.5, '#ffffff');
}
function sled(x, y) { // bottom-left
  return line(`M${x - 4} ${y - 2} H${x + 54} q8 0 8 -8`, '#975a16', 3) + rect(x, y - 14, 52, 9, '#c05621', 2) +
    gift(x + 14, y - 14, 0.55, '#e53e3e', '#f6c945') + gift(x + 36, y - 14, 0.6, '#48bb78', '#f7fafc') + gift(x + 25, y - 31, 0.45, '#4299e1', '#f6c945');
}
function gull(x, y, s, flap) {
  return line(`M${x - 8 * s} ${y + flap * 2 * s} q${4 * s} ${-5 * s} ${8 * s} 0 q${4 * s} ${-5 * s} ${8 * s} ${flap * 2 * s}`, '#f7fafc', 1.6 * s);
}
function dndSign(x, y, rot) {
  return g(line('M-8 -14 L0 -22 L8 -14', '#a0aec0', 1.5) + circle(0, 0, 13, '#e53e3e') + rect(-8, -2.5, 16, 5, '#ffffff', 1.5),
    `translate(${x} ${y}) rotate(${rot} 0 -22)`);
}

// Ice-cream cone, bottom tip at (x, y).
function cone(x, y, scoop) {
  return path(`M${x} ${y} L${x - 7} ${y - 18} H${x + 7} Z`, '#d69e2e') + line(`M${x - 4} ${y - 12} l6 -4 M${x - 2} ${y - 6} l4 -3`, '#975a16', 1) +
    circle(x, y - 22, 8 * scoop, '#fbb6ce') + circle(x + 3, y - 25, 2, '#ffffff');
}

// ---------- the 40 moods ----------

const moods = {
  // Shiver: the garage is open and a draught blows. Even a penguin shivers: hugging his belly, frost cap, chattering beak.
  shiver: mood(3, (p) => {
    const j = 2 * wave(p, 24);
    let draft = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      const x = -40 + u * 260;
      draft += op(line(`M${x} ${38 + i * 30} q10 -5 20 0 q10 5 20 0`, '#bee3f8', 2), 0.7 * Math.sin(Math.PI * u));
    }
    const u = fract(p * 2);
    return draft + floe() + shadow(100 + j) +
      pingu({ x: 100 + j, sx: 0.95, sy: 0.95, fl: -30, fr: -30, frontL: true, frontR: true, eyes: ['squint'], beak: wave(p, 15) > 0 ? 0.3 : 0, mouth: null,
        faceCol: '#e6f3fb', head: () => ellipse(100, 66, 22, 7, '#ffffff') + path('M98 127 L100 137 L102 127 Z', '#e6f3fb') }) +
      op(puff(116 + j + u * 16, 124 - u * 12, 4 + u * 5, '#ebf8ff'), Math.sin(Math.PI * u) * 0.8) + snow(p, { n: 12, seed: 11 });
  }),

  // Sick: a scarf, a pale face and an ice pack; he wobbles, breathes in... and sneezes so hard the ice pack hops.
  sick: mood(4, (p) => {
    const inh = ease(seg(p, 0.4, 0.62)) * (1 - seg(p, 0.62, 0.66));
    const sn = bump(p, 0.62, 0.8);
    const o = {
      rot: 3 * wave(p, 1) * (1 - sn) - 5 * inh + 7 * sn, sy: 1 + 0.04 * inh - 0.05 * sn, body: '#3b4a5e', faceCol: '#e9f5dc',
      eyes: sn > 0.1 ? ['closed'] : ['half', { lid: 0.55 - 0.3 * inh }], beak: Math.max(0.5 * inh, sn), mouth: null,
      fl: -15 + 50 * sn, fr: -15 + 50 * sn, beakCol: '#f56565', blush: 0.6, blushCol: '#fc8181',
      head: () => g(rect(84, 54, 32, 12, '#90cdf4', 5) + line('M100 54 v-4', '#4299e1', 2), `translate(0 ${-14 * sn})`),
      over: () => scarf(100, 133, 36, 1, wave(p, 1)),
    };
    let spray = '';
    if (sn > 0) for (let i = 0; i < 5; i++) spray += drop(118 + i * 6 + sn * 14, 120 + (i - 2) * 5, 4, '#c6f6d5');
    return floe() + shadow() + pingu(o) + op(burst(112, 124, 14, 26, 7, '#e2e8f0', 2, -0.6) + spray, sn);
  }),

  // Panic: smoke in the house! He tries to fly away: frantic flapping, little hops that never take off, feathers flying.
  panic: mood(3, (p) => {
    const h = 10 * hop(p, 5);
    const x = 100 + 28 * wave(p, 1);
    const fa = 75 + 55 * wave(p, 10);
    let smoke = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + i / 5);
      smoke += op(puff(18 + i * 42 + u * 8, 196 - u * 80, 8 + u * 10, '#718096'), 0.6 * Math.sin(Math.PI * u));
    }
    let feathers = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      feathers += op(ellipse(x - 50 + i * 30 + 10 * Math.sin(TAU * u), 70 + u * 90, 2, 5, INK, `transform="rotate(${u * 360 + i * 40} ${x - 50 + i * 30} ${70 + u * 90})"`), 1 - u);
    }
    const flash = wave(p, 6) > 0;
    return veil('#e53e3e', flash ? 0.14 : 0) + smoke + floe() + shadow(x, 44 - h) +
      pingu({ x, lift: h, fl: fa, fr: fa, eyes: ['wide', { look: [0, -2] }], brows: ['worried', { lift: 2 }], beak: 0.8 + 0.2 * wave(p, 6), mouth: null,
        footL: 5 * hop(p, 10), footR: 5 * hop(p + 0.05, 10) }) + feathers;
  }),

  // Tired: low battery. Head droops, he slowly topples sideways... then jolts awake, flippers flared.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0, 0.6)) - ease(seg(p, 0.64, 0.76));
    const jolt = bump(p, 0.6, 0.74);
    return floe() + shadow() + battery(160, 36, true, wave(p, 4) > 0 ? '#f56565' : '#742a2a') +
      pingu({ rot: 14 * d, face: [0, 5 * d], fl: -5 + 70 * jolt, fr: -5 + 70 * jolt, mouth: null,
        eyes: jolt > 0.3 ? ['wide'] : ['half', { lid: 0.4 + 0.55 * d }], brows: jolt > 0.3 ? ['up', { lift: 3 }] : null });
  }),

  // Impatient: the washing is done and nobody comes. A foot slaps the ice, a flipper drums on the belly, a huff.
  impatient: mood(3, (p) => {
    const tap = hop(p, 6);
    const huff = seg(p, 0.45, 0.8);
    return washer(8, 184, 1.1, wave(p, 3) > 0 ? '#48bb78' : '#22543d', 0) + floe(118, 70) + shadow(118) +
      pingu({ x: 118, footR: 8 * tap, fl: -38 + 8 * wave(p, 12), frontL: true, fr: 8, face: [-3, 0], eyes: ['half', { lid: 0.35, look: [-3, 0] }],
        brows: ['angry'], mouth: ['pout'] }) +
      op(line('M150 178 l8 -4 M152 184 l9 0', '#e2e8f0', 2), tap < 0.3 ? 1 : 0) + hourglassClock(160, 40, 14, fract(p * 2)) +
      op(puff(102 - huff * 14, 122 - huff * 10, 4 + huff * 4, '#e2e8f0'), Math.sin(Math.PI * huff) * 0.8);
  }),

  // Dance: the washing machine spins and Glaçon tap-dances, flippers stiff out, feet tapping in turn.
  dance: mood(2, (p) => {
    const b = wave(p, 2);
    const w4 = wave(p, 4);
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(140 + i * 18 + Math.sin(TAU * u) * 6, 80 - u * 50, 11, ['#f6c945', '#fbb6ce', '#9ae6b4'][i]), Math.sin(Math.PI * u));
    }
    const tapL = Math.max(0, w4);
    const tapR = Math.max(0, -w4);
    return g(washer(6, 184, 0.9, '#f6c945', p * 2), `translate(${1.2 * wave(p, 16)} 0)`) + floe(112, 74) + shadow(112 + 8 * b) +
      pingu({ x: 112 + 8 * b, rot: 8 * b, fl: 85 + 15 * w4, fr: 85 - 15 * w4, footL: 9 * tapL, footR: 9 * tapR, eyes: ['happy'], beak: 0.3, mouth: null }) +
      op(burst(92 + 8 * b, 184, 4, 10, 5, '#fefcbf', 1.5), tapL < 0.1 && w4 < 0 ? 1 : 0) + notes;
  }),

  // Soaked: hot-water anomaly. Stuck under a steaming shower (he hates hot!), then shakes himself off like a wet dog.
  soaked: mood(3, (p) => {
    const sh = bump(p, 0.55, 0.85);
    let water = '';
    for (let i = 0; i < 20; i++) {
      const u = fract(p * 4 + rnd(i, 31));
      const x = 66 + rnd(i, 32) * 68;
      water += line(`M${x + (x - 100) * u * 0.3} ${30 + u * 140} v11`, '#bee3f8', 2);
    }
    let spray = '';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.3;
      const r = 50 + 30 * fract(p * 4 + i * 0.3);
      spray += drop(100 + Math.cos(a) * r, 118 + Math.sin(a) * r * 0.8, 5, '#bee3f8');
    }
    return line('M100 0 V16 q0 6 6 6 h8', '#a0aec0', 4) + path('M100 20 h30 l6 10 h-42 Z', '#cbd5e0') + floe() + shadow() +
      pingu({ rot: 12 * wave(p, 16) * sh, body: '#232d3d', faceCol: '#fde2e2', eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 2 }], blush: 0.8, blushCol: '#fc8181',
        fl: 20 + 40 * sh, fr: 20 + 40 * sh }) +
      op(water, 1 - sh) + op(spray, sh) + steam(p, 150, 80, { n: 2, h: 26 }) + steam(p, 50, 90, { n: 2, h: 22 });
  }),

  // Sweaty: upstairs is too hot. An ice cube on his head melts and drips, a new one drops in; the other flipper fans.
  sweaty: mood(3, (p) => {
    const m = seg(p, 0.05, 0.82);
    const fall = seg(p, 0.85, 1);
    const cy = p >= 0.85 ? lerp(-20, 54, fall * fall) : 54 + 4 * m;
    const cs = p >= 0.85 ? 1 : 1 - 0.65 * m;
    let heat = '';
    for (let i = 0; i < 3; i++) heat += line(`M${40 + i * 60} ${70 - 6 * wave(p, 2, i * 0.3)} q5 -6 0 -12 q-5 -6 0 -12`, '#fbd38d', 2, 'opacity="0.6"');
    return heat + floe(100, 84) + shadow() + thermometer(176, 150, 1, 0.95) +
      pingu({ fl: 50 + 35 * wave(p, 8), fr: 10, faceCol: '#fff5eb', eyes: ['half', { lid: 0.45 }], mouth: ['tongue', { open: 0.6 + 0.4 * wave(p, 6) }],
        blush: 0.7, blushCol: '#fc8181',
        over: () => g(iceBlock(0, 0, 0.75, '#bee3f8'), `translate(100 ${cy}) scale(${cs})`) +
          (p < 0.85 ? drop(92 + 16 * fract(p * 3), 56 + 30 * fract(p * 3), 4, '#bee3f8') : '') }) +
      sweat(p, 100, 96, { k: 3, spread: 34 });
  }),

  // Snack: the kitchen at night. In the fridge light he tosses a fish up, catches it in his beak and gulps it down.
  snack: mood(3, (p) => {
    const fly = seg(p, 0.1, 0.5);
    const [hx, hy] = flipTip(1, 70);
    let f = '';
    if (p < 0.1 || p > 0.88) f = fish(hx, hy - 4, 0.9, -20);
    else if (p < 0.5) f = fish(lerp(hx, 100, fly), lerp(hy, 116, fly) - 120 * fly * (1 - fly), 0.9, fly * 540 + 70);
    const gulp = seg(p, 0.5, 0.75);
    const catchB = bump(p, 0.3, 0.55);
    return path('M0 40 L34 40 L80 190 L0 190 Z', '#fefcbf', 'opacity="0.18"') + rect(-6, 30, 40, 150, '#e2e8f0', 4) + rect(-6, 30, 36, 150, '#fffbea', 3) +
      veil(NIGHT, 0.25) + floe(110, 70) + shadow(110) +
      pingu({ x: 110, tilt: -10 * catchB, fr: p > 0.85 || p < 0.12 ? 70 : 30, beak: catchB * 0.9,
        eyes: gulp > 0 && gulp < 1 ? ['closed'] : ['open', { look: [0, -3 * catchB] }], mouth: null,
        over: () => op(ellipse(100, 128 + gulp * 30, 8, 5, '#e2e8f0'), Math.sin(Math.PI * gulp)) }) + f +
      op(heart(150, 70 - 10 * seg(p, 0.75, 1), 12, '#fc8181'), bump(p, 0.75, 1));
  }),

  // Out of breath: one stair climb too many. Bent at the foot of the stairs, belly heaving, beak open, big puffs.
  out_of_breath: mood(3, (p) => {
    const br = 0.5 + 0.5 * wave(p, 3);
    const u = fract(p * 3);
    return stairs(120, 186, 4, 22, 24) + floe(80, 64) + shadow(80) +
      pingu({ x: 80, rot: 8, sx: 1 + 0.03 * br, sy: 0.96 + 0.04 * br, fl: -8, fr: -8 + 6 * br, eyes: ['half', { lid: 0.5 }], beak: 0.4 + 0.5 * br, mouth: null,
        blush: 0.6, blushCol: '#fc8181' }) +
      op(puff(110 + u * 18, 118 - u * 10, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.8) + sweat(p, 84, 90, { k: 3 });
  }),

  // Popcorn: TV night. Sitting by the bucket, he flicks kernels up and snaps them in mid-air, eyes on the screen.
  popcorn: mood(3, (p) => {
    const glow = ['#63b3ed', '#90cdf4', '#4299e1', '#bee3f8'][Math.floor(p * 12) % 4];
    let k = '';
    let snapB = 0;
    for (let i = 0; i < 2; i++) {
      const u = seg(fract(p * 2 + i * 0.5), 0, 0.6);
      if (u > 0 && u < 1) k += kernel(lerp(140, 102, u), lerp(146, 118, u) - 70 * u * (1 - u) * 2, 1);
      snapB = Math.max(snapB, bump(fract(p * 2 + i * 0.5), 0.45, 0.7));
    }
    return veil(NIGHT, 0.3) + tv(30, 150, glow) + path('M54 112 L90 90 L90 170 L54 150 Z', glow, 'opacity="0.12"') + floe(110, 74) + shadow(110) +
      pingu({ x: 104, sy: 0.92, face: [-3, 0], fr: 40 + 30 * bump(fract(p * 2), 0, 0.2), eyes: ['open', { look: [-4, 0] }], beak: 0.7 * snapB, mouth: null }) +
      popcornBucket(146, 184, 0.9) + k;
  }),

  // Homesick: holiday mode, nobody home. Alone on a tiny drifting floe, he gazes at the far-away house, a tear rolls.
  homesick: mood(4, (p) => {
    const bob = 3 * wave(p, 1);
    const tear = fract(p);
    return rect(-10, 132, 220, 2, '#5b8fbf') + g(path('M22 132 v-10 l8 -7 l8 7 v10 Z', '#f6ad55') + path('M20 123 l10 -9 l10 9 Z', '#e53e3e'), '') +
      sea(p, 134, SEA, 1) + g(floe(110, 46, 184) + pingu({ x: 110, sx: 0.85, sy: 0.85, face: [-4, 0], eyes: ['sad', { look: [-4, -1] }],
        brows: ['worried'], mouth: ['frown'], fl: 10, fr: 10,
        over: () => op(drop(86, 112 + tear * 30, 6, '#90cdf4'), 1 - tear) }), `translate(0 ${bob}) rotate(${2 * wave(p, 1, 0.25)} 110 184)`) +
      gull(150 + 10 * wave(p, 1), 50, 1, wave(p, 4));
  }),

  // Swimsuit: the pool is warm, far too warm for him. Striped swimsuit, under a parasol, sipping a slushie, fanning, sweating.
  swimsuit: mood(4, (p) => {
    const sip = bump(p, 0.45, 0.75);
    const fan = 100 + 30 * wave(p, 8);
    const [gx, gy] = flipTip(-1, lerp(15, -35, sip));
    const suit = () => `<clipPath id="glb"><ellipse cx="100" cy="140" rx="38" ry="40"/></clipPath>` +
      `<g clip-path="url(#glb)">${rect(60, 146, 80, 40, '#e53e3e')}${line('M60 156 H140 M60 166 H140 M60 176 H140', '#ffffff', 4)}</g>`;
    return rect(-10, 168, 220, 40, '#f6e05e', 0, 'opacity="0.9"') + rect(-10, 186, 220, 20, '#4fd1c5') +
      line('M44 168 L58 26', '#975a16', 3) + path('M0 44 Q58 -6 116 8 Q60 16 0 44 Z', '#f56565') + path('M30 28 Q58 4 86 8 Q60 14 30 28 Z', '#ffffff') +
      shadow(106, 44, 0.25, 182) +
      pingu({ x: 106, fl: lerp(15, -35, sip), frontL: true, fr: fan, belly: suit, faceCol: '#fff5eb', eyes: ['half', { lid: 0.4 }], mouth: null, blush: 0.6,
        blushCol: '#fc8181',
        over: () => rect(gx - 6, gy - 16, 12, 16, '#bee3f8', 2, 'opacity="0.9"') + rect(gx - 5, gy - 11, 10, 10, '#f687b3', 1.5) +
          line(`M${gx + 2} ${gy - 15} L${lerp(gx + 8, 103, sip)} ${lerp(gy - 32, 125, sip)}`, '#f56565', 1.8) }) +
      sweat(p, 106, 92, { k: 2, spread: 30 }) + sun(180, 22, 10, p * TAU / 10, '#f6e05e');
  }),

  // Penguin: pool frost protection is on, he is over the moon. Superman belly slide across the ice, pops up, happy flaps and hearts.
  penguin: mood(4, (p) => {
    let x;
    let rot;
    let lift;
    let happy = 0;
    if (p < 0.4) { const u = ease(seg(p, 0, 0.4)); x = lerp(-80, 70, u); rot = 90; lift = 52; }
    else if (p < 0.5) { const u = ease(seg(p, 0.4, 0.5)); x = 70; rot = lerp(90, 0, u); lift = lerp(52, 0, u) + 14 * Math.sin(Math.PI * u); }
    else if (p < 0.82) { happy = seg(p, 0.5, 0.82); x = 70; rot = 0; lift = 10 * hop(happy, 3); }
    else if (p < 0.88) { const u = ease(seg(p, 0.82, 0.88)); x = 70; rot = lerp(0, 90, u); lift = lerp(0, 52, u); }
    else { const u = seg(p, 0.88, 1); x = lerp(70, 300, u * u); rot = 90; lift = 52; }
    const sliding = rot > 45;
    let spray = '';
    if (sliding && (p < 0.4 || p > 0.88)) for (let i = 0; i < 5; i++) spray += op(snowball(x - 40 - i * 12, 182 - 4 * Math.sin(i + p * 40), 2 + i * 0.4), 1 - i / 5);
    let hearts = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(happy * 2 + i / 3);
      if (happy > 0 && happy < 1) hearts += op(heart(x - 30 + i * 30, 70 - u * 40, 10, '#fc8181'), Math.sin(Math.PI * u));
    }
    const fa = sliding ? 165 : 90 + 50 * wave(happy, 6);
    return rect(-10, 170, 220, 40, ICE) + line('M0 176 H200', '#ffffff', 2, 'opacity="0.6"') + twinkles(p, { n: 5, seed: 141, col: '#ffffff' }) +
      snow(p, { n: 10, seed: 142 }) + shadow(x, sliding ? 60 : 40, 0.25, 178) +
      pingu({ x, lift, rot, fl: fa, fr: fa, eyes: happy > 0 ? ['heart'] : ['happy'], beak: happy > 0 ? 0.5 : 0.2, mouth: null }) + spray + hearts;
  }),

  // Nauseous: pool pH out of range. Seasick on a rocking floe, green face, spiral eyes, a flipper over the beak.
  nauseous: mood(4, (p) => {
    const r = 9 * wave(p, 1);
    let bubbles = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      bubbles += op(circle(140 + 8 * Math.sin(TAU * u + i), 100 - u * 60, 3 + i, '#9ae6b4'), Math.sin(Math.PI * u) * 0.8);
    }
    return sea(p, 150, '#2c6e6a', 1) + g(floe(100, 70, 172) + pingu({ lift: 8, fl: -80, frontL: true, fr: 20, faceCol: '#dcf5d0', body: '#344a46',
      eyes: ['spiral', { rot: p * TAU * 2 }], mouth: null, blush: 0.6, blushCol: '#9ae6b4' }), `rotate(${r} 100 176) translate(0 ${3 * wave(p, 2)})`) + bubbles;
  }),

  // Worried: the pool pump failed. Pacing back and forth on the floe, biting his flipper, eyeing a stuttering gear.
  worried: mood(4, (p) => {
    const x = 100 + 26 * wave(p, 1);
    const dir = cwave(p, 1);
    const stut = p * TAU * 0.5 + 0.3 * Math.sin(p * TAU * 8);
    return gear(170, 40, 14, '#a0aec0', stut) + op(warning(170, 76, 0.8), wave(p, 4) > 0 ? 1 : 0.4) + floe(100, 90) + shadow(x) +
      pingu({ x, rot: 5 * wave(p, 8), footL: 5 * Math.max(0, wave(p, 8)), footR: 5 * Math.max(0, -wave(p, 8)), face: [4 * dir, 0],
        eyes: ['open', { look: [3 * dir, -1] }], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 3 }], fl: -35 + 12 * wave(p, 6), frontL: true, fr: -35 - 12 * wave(p, 6), frontR: true }) +
      drop(x + 30, 86 + 20 * fract(p * 2), 6, '#90cdf4');
  }),

  // Curious: someone in the street. He stretches his neck up tall, a flipper as a visor, head tilting left and right.
  curious: mood(3, (p) => {
    const up = ease(seg(p, 0, 0.25)) * (1 - ease(seg(p, 0.8, 1)));
    const tilt = 12 * wave(seg(p, 0.25, 0.8), 2) * up;
    return floe() + shadow() + pingu({ sy: 1 + 0.14 * up, sx: 1 - 0.05 * up, fr: lerp(5, 120, up), tilt, eyes: ['wide', { look: [3, -1], pupil: 0.5 }], mouth: ['o', { open: 0.5 }] }) +
      op(glyphQuestion(160, 40, 24, '#fefcbf'), up);
  }),

  // Excited: the doorbell rings! Rockhopper jumps with both feet, flippers flapping, star eyes, the bell swinging.
  excited: mood(2, (p) => {
    const h = 20 * hop(p, 2);
    const land = 1 - hop(p, 2);
    const fa = 110 + 40 * wave(p, 8);
    return floe() + shadow(100, 44 - h / 2) + bell(166, 36, 22 * wave(p, 4)) + burst(166, 40, 18, 26, 6, '#fefcbf', 2) +
      pingu({ lift: h, sy: 1 - 0.08 * land * land, sx: 1 + 0.05 * land * land, fl: fa, fr: fa, eyes: ['star', { rot: p * TAU }], beak: 0.7, mouth: null }) +
      twinkles(p, { n: 4, seed: 171, area: { x0: 20, x1: 80, y0: 30, y1: 90 }, col: '#f6c945' });
  }),

  // Sad: a missed call not seen yet. Head low over the phone in his flipper, tears dripping into little rings on the ice.
  sad: mood(4, (p) => {
    const sigh = bump(p, 0.5, 0.8);
    const [px, py] = flipTip(-1, -40, 0.95);
    let tears = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      tears += u < 0.6 ? drop(i ? 115 : 85, 112 + (u / 0.6) * 70, 6, '#90cdf4') :
        op(ellipse(i ? 115 : 85, 186, 6 + 20 * (u - 0.6), 2 + 3 * (u - 0.6), 'none', 'stroke="#90cdf4" stroke-width="1.5"'), (1 - u) / 0.4);
    }
    return floe() + shadow() + pingu({ sy: 0.96 - 0.03 * sigh, face: [0, 5], tilt: 6, fl: -40, frontL: true, fr: -5, eyes: ['sad', { look: [-2, 3] }], brows: ['worried'],
      mouth: ['frown'], over: () => phone(px + 4, py - 8, -15, wave(p, 2) > -0.3 ? 1 : 0.4) }) + tears;
  }),

  // Shush: do-not-disturb. Flipper on the beak, tiptoeing in place, eyes darting, soft hush waves; the DND sign swings.
  shush: mood(3, (p) => {
    const tip = hop(p, 2);
    const look = 3 * wave(p, 1);
    let waves = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      waves += op(line(`M${128 + u * 24} ${106 - 8 - u * 6} q${6 + u * 4} ${8 + u * 6} 0 ${16 + u * 12}`, '#e2e8f0', 2), 1 - u);
    }
    return veil(NIGHT, 0.2) + dndSign(36, 44, 10 * wave(p, 1)) + floe() + shadow() +
      pingu({ lift: 3 * tip, rot: 3 * wave(p, 2), footL: 4 * tip, footR: 4 * tip, fr: -75, frontR: true, fl: 5,
        eyes: ['open', { look: [look, 0] }], brows: ['up'], mouth: null }) + waves;
  }),

  // Building: firmware update. Hard hat on, he heaves ice blocks over his head onto the igloo he is building.
  building: mood(4, (p) => {
    const lift = ease(seg(p, 0.1, 0.4));
    const carry = ease(seg(p, 0.5, 0.72));
    let bx;
    let by;
    if (p < 0.1) { bx = 32; by = 176; }
    else if (p < 0.5) { bx = lerp(32, 76, lift); by = lerp(176, 44, lift) - 30 * Math.sin(Math.PI * lift); }
    else { bx = lerp(76, 150, carry); by = lerp(44, 116, carry) - 30 * Math.sin(Math.PI * carry); }
    const placed = p > 0.72;
    const up = p > 0.15 && p < 0.65;
    const pat = bump(p, 0.74, 0.86);
    const bar = (fract(p) * 0.6 + 0.2);
    return rect(40, 14, 120, 10, '#1a2a3d', 5) + rect(42, 16, 116 * bar, 6, '#68d391', 3) +
      igloo(150, 186, 46, true) + iceBlock(26, 180, 1) + iceBlock(38, 180, 1) + floe(80, 60) + shadow(80) +
      pingu({ x: 76, fl: up ? 170 : 20 + 40 * pat, fr: up ? 170 : 20 + 60 * pat, eyes: ['open', { look: [up ? 0 : 3, up ? -3 : 0] }], brows: up ? ['worried'] : null,
        mouth: up ? ['flat'] : ['smile'], head: () => hardHat(100, 72, 0.75) }) +
      (placed ? op(iceBlock(150, 132, 1), 1 - seg(p, 0.9, 1)) : iceBlock(bx, by, 1)) + op(burst(150, 132, 14, 22, 6, '#fefcbf', 2), pat);
  }),

  // Lost: weak Wi-Fi. He turns his map round and round, looking left and right, the Wi-Fi bars flickering.
  lost: mood(4, (p) => {
    const turn = 90 * (ease(seg(p, 0.15, 0.25)) + ease(seg(p, 0.4, 0.5)) + ease(seg(p, 0.65, 0.75)) + ease(seg(p, 0.9, 1)));
    const look = 4 * wave(p, 2);
    const bars = Math.floor(fract(p * 3) * 3) % 3;
    const map = g(rect(-20, -14, 40, 28, '#fefcbf', 2) + line('M-14 -6 q8 -6 14 2 t14 -2 M-12 8 l8 -4 l6 4', '#c05621', 1.5) + line('M8 -8 l4 4 m0 -4 l-4 4', '#e53e3e', 1.5),
      `translate(100 152) rotate(${turn})`);
    return floe() + shadow() + wifi(166, 56, 1, bars, '#f7fafc', '#4a5568') +
      pingu({ face: [look, 0], tilt: 4 * wave(p, 2), fl: -45, fr: -45, frontL: true, frontR: true, eyes: ['open', { look: [look, 1] }], brows: ['worried'], mouth: ['flat'],
        over: () => map }) + glyphQuestion(40, 40, 22, '#fefcbf');
  }),

  // Umbrella: it is raining. Under the umbrella he can't resist: he jumps into the puddle, splash, twice per loop.
  umbrella: mood(3, (p) => {
    const h = 16 * hop(p, 2);
    const land = 1 - hop(p, 2);
    let splash = '';
    for (let i = 0; i < 6; i++) {
      const a = Math.PI + (i / 5) * Math.PI;
      splash += drop(100 + Math.cos(a) * 34 * (1 - land), 180 + Math.sin(a) * 20 * (1 - land), 5, '#90cdf4');
    }
    return rain(p, { n: 28, seed: 221 }) + ellipse(100, 186, 70, 9, '#2b6cb0') + op(ellipse(100, 186, 40 + 30 * (1 - land), 6, 'none', 'stroke="#bee3f8" stroke-width="2"'), land) +
      pingu({ lift: h, fr: 150, fl: 60 + 40 * hop(p, 2), eyes: ['happy'], beak: 0.4, mouth: null,
        under: () => umbrella(116, 20, 0.9, '#ecc94b', '#f7fafc', 6) }) + op(splash, land > 0.9 ? 1 : 0);
  }),

  // Beanie: frosty outside. Beanie and scarf on, he skates figure arcs on the ice, gliding on one foot, cheeks rosy.
  beanie: mood(4, (p) => {
    const x = 100 + 46 * wave(p, 1);
    const lean = 12 * cwave(p, 1);
    return rect(-10, 160, 220, 50, ICE) + line('M20 178 q80 14 160 0 M30 190 q70 -10 140 0', '#ffffff', 1.5, 'opacity="0.7"') + snow(p, { n: 10, seed: 231 }) +
      shadow(x, 40, 0.25, 180) +
      pingu({ x, rot: lean, fl: 80 + 20 * wave(p, 2), fr: 80 - 20 * wave(p, 2), footL: cwave(p, 1) > 0 ? 8 : 0, footR: cwave(p, 1) > 0 ? 0 : 8,
        eyes: ['happy'], blush: 0.7, head: () => beanie(100, 74, 0.95), over: () => scarf(100, 131, 34, 1, -cwave(p, 1)) });
  }),

  // Sunglasses: sunny and hot. Shades on, a cool head-bob, licking an ice cream that drips faster than he eats.
  sunglasses: mood(3, (p) => {
    const lick = bump(p, 0.55, 0.8);
    const [cx, cy] = flipTip(-1, lerp(30, -20, lick));
    return sun(170, 30, 12, p * TAU / 6) + floe() + shadow() +
      pingu({ rot: 3 * wave(p, 2), tilt: 6 * wave(p, 2), lift: 2 * hop(p, 2), fl: lerp(30, -20, lick), frontL: true, fr: 10, beak: 0.4 * lick, mouth: ['smirk'],
        head: () => sunglasses(100, 103, 0.62, seg(p, 0.1, 0.4) * 1.2 - 0.1),
        over: () => cone(cx + 2, cy, 1 - 0.15 * fract(p)) + drop(cx + 2 + 6, cy - 14 + 18 * fract(p * 2), 4, '#fbb6ce') });
  }),

  // Windswept: strong wind. Leaning into the gusts, feet skidding on the ice, flippers blown back, snow streaking past.
  windswept: mood(3, (p) => {
    const gust = 0.5 + 0.5 * wave(p, 2);
    const x = 104 + 8 * wave(p, 1);
    let streaks = '';
    for (let i = 0; i < 12; i++) {
      const u = fract(p * 3 + rnd(i, 251));
      const y = 20 + rnd(i, 252) * 150;
      streaks += line(`M${-20 + u * 260} ${y} h${-14 - 10 * gust}`, '#ebf8ff', 1.6, 'opacity="0.7"');
    }
    return floe() + shadow(x) + streaks +
      pingu({ x, rot: -14 - 6 * gust, fl: 30 + 20 * gust, fr: 110 + 20 * wave(p, 6), eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 4 }],
        head: () => line(`M96 63 q${6 + 4 * gust} -6 ${12 + 6 * gust} -2 M100 63 q${8 + 4 * gust} -2 ${14 + 6 * gust} 3`, INK, 2.5) }) +
      op(line(`M${x - 50} 186 l-10 0 M${x - 46} 180 l-8 -2`, '#ffffff', 1.5), gust);
  }),

  // Hiding: thunderstorm. Tucked inside his igloo, only his eyes and beak peek out; at each flash he ducks.
  hiding: mood(4, (p) => {
    const fl = Math.max(bump(p, 0.3, 0.36), bump(p, 0.4, 0.46));
    const duck = ease(seg(p, 0.3, 0.38)) * (1 - ease(seg(p, 0.6, 0.8)));
    const tr = 1.2 * wave(p, 20);
    const ey = 142 + 14 * duck;
    return veil(NIGHT, 0.4) + cloud(60, 30, 26, '#4a5568') + cloud(150, 24, 22, '#4a5568') + rain(p, { n: 22, seed: 261 }) +
      op(bolt(120, 40, 50, '#fefcbf'), fl) + igloo(100, 186, 70, false) + path('M72 186 v-26 a28 28 0 0 1 56 0 v26 Z', '#0d1622') +
      g(eyes(91, 109, ey, 'wide', { r: 5, look: [0, -1] }) + g(beak(0), `translate(100 ${ey + 14}) scale(0.6) translate(-100 -122)`), `translate(${tr} 0)`) +
      veil('#ffffff', 0.5 * fl);
  }),

  // Sunset: on the floe at sea, he watches the sun sink, swaying gently, waving to a passing gull.
  sunset: mood(4, (p) => {
    const sway = 4 * wave(p, 1);
    let refl = '';
    for (let i = 0; i < 4; i++) refl += line(`M${150 - 14 + 4 * wave(p, 2, i * 0.25)} ${146 + i * 8} h${28 - i * 5}`, '#fbd38d', 2, 'opacity="0.7"');
    const gx = lerp(-20, 220, p);
    return rect(-10, -10, 220, 70, '#9c4221') + rect(-10, 60, 220, 45, '#dd6b20') + rect(-10, 105, 220, 40, '#f6ad55') +
      circle(150, 140, 22, '#f6ad55') + sea(p, 140, '#2c4a6e', 1) + refl + gull(gx, 50 + 6 * wave(p, 2), 1, wave(p, 6)) +
      floe(80, 64, 184) + pingu({ x: 80, rot: sway, sy: 0.94, face: [4, 0], fr: 20 + 60 * bump(p, 0.35, 0.65) * (0.6 + 0.4 * wave(p, 6)),
        eyes: ['half', { lid: 0.35, look: [4, -1] }], blush: 0.6, blushCol: '#fbb6ce' });
  }),

  // Asleep: night. He sleeps standing, beak tucked into his flipper, slowly breathing and swaying, z's rising.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    return veil(NIGHT, 0.55) + moon(170, 34, 16, '#fefcbf', '#1f3550') + twinkles(p, { n: 6, seed: 281, area: { x0: 10, x1: 140, y0: 10, y1: 70 } }) +
      floe() + shadow() + pingu({ rot: 2 * br, sy: 1 + 0.02 * br, sx: 1 - 0.01 * br, face: [0, 4], tilt: 8, fl: -78, frontL: true, fr: 0,
        eyes: ['closed'], mouth: null }) + zzz(p, 130, 74);
  }),

  // Yawn: morning. A big stretch, flippers up, beak wide open; then he shakes his feathers out and blinks.
  yawn: mood(4, (p) => {
    const st = ease(seg(p, 0.05, 0.3)) * (1 - ease(seg(p, 0.45, 0.6)));
    const sh = bump(p, 0.62, 0.84);
    return sun(28, 40, 12, p * TAU / 8, '#fbd38d') + floe() + shadow() +
      pingu({ sy: 1 + 0.07 * st, rot: 7 * wave(p, 14) * sh, fl: lerp(5, 165, st), fr: lerp(5, 165, st), beak: 1.1 * st,
        eyes: st > 0.3 ? ['closed'] : ['open', { blink: bump(p, 0.88, 0.96) }], mouth: null }) +
      op(burst(100, 120, 62, 72, 10, '#e2e8f0', 2), sh);
  }),

  // Coffee: weekday morning. He blows on the steaming mug in his flippers, sips, and his feathers puff up wide awake.
  coffee: mood(4, (p) => {
    const blow = bump(p, 0.1, 0.4);
    const sip = bump(p, 0.45, 0.65);
    const wake = bump(p, 0.65, 0.95);
    const u = seg(p, 0.1, 0.4);
    return floe() + shadow() +
      pingu({ sx: 1 + 0.07 * wake, sy: 1 + 0.03 * wake, fl: -40 + 10 * sip, fr: -40 + 10 * sip, frontL: true, frontR: true, beak: 0.2 * blow,
        eyes: wake > 0.3 ? ['wide'] : ['half', { lid: 0.5 }], mouth: null,
        over: () => g(mug(0, 0, 0.8, '#4299e1'), `translate(100 ${158 - 22 * sip}) rotate(${-25 * sip})`) + steam(p, 100, 132 - 22 * sip, { n: 2, h: 18 }) +
          op(line(`M100 ${130 + u * 6} q-4 4 0 8`, '#e2e8f0', 1.5), blow) }) +
      op(burst(100, 110, 66, 76, 10, '#fefcbf', 2), wake);
  }),

  // Santa: December. Santa hat on, he waddles along pulling a sled full of gifts across the snow.
  santa: mood(3, (p) => {
    const w = wave(p, 4);
    let ticks = '';
    for (let i = 0; i < 6; i++) ticks += line(`M${fract(-p * 2 + i / 6) * 240 - 20} 190 h10`, ICE_D, 2);
    const [hx, hy] = flipTip(-1, 60);
    return rect(-10, 170, 220, 40, ICE) + ticks + snow(p, { n: 12, seed: 311 }) + sled(10, 186 + 2 * Math.abs(w)) +
      line(`M68 176 Q${90 + 10} 160 ${hx + 30} ${hy + 4}`, '#975a16', 2) + shadow(130, 40, 0.25, 182) +
      pingu({ x: 130, rot: 6 * w, lift: 2 * Math.abs(w), footL: 5 * Math.max(0, w), footR: 5 * Math.max(0, -w), fl: 60, fr: 20 + 10 * w, face: [-2, 0],
        eyes: ['happy'], beak: 0.3, mouth: null, blush: 0.6, head: () => santaHat(100, 74, 0.85, -wave(p, 4)) });
  }),

  // Pumpkin: Halloween. A glowing jack-o'-lantern on his head as a helmet; he jumps out with flippers up to say "boo", bats about.
  pumpkin: mood(3, (p) => {
    const boo = bump(p, 0.4, 0.75);
    let bats = '';
    for (let i = 0; i < 3; i++) {
      const a = TAU * (p + i / 3);
      bats += bat(100 + 76 * Math.cos(a), 54 + 20 * Math.sin(a), 1, wave(p, 8, i * 0.3));
    }
    const glow = 0.5 + 0.5 * wave(p, 6);
    return veil('#44337a', 0.35) + floe() + shadow() +
      pingu({ lift: 14 * boo, fl: 10 + 140 * boo, fr: 10 + 140 * boo, mouth: null, beak: 0.6 * boo,
        head: () => op(circle(100, 96, 36, '#f6ad55'), 0.25 * glow) + pumpkin(100, 122, 1.45, glow) }) + bats;
  }),

  // Party: a birthday. Party hat on, he blows a party horn that unrolls twice, confetti rains, the cake glows.
  party: mood(3, (p) => {
    const ext = Math.max(bump(p, 0.1, 0.4), bump(p, 0.55, 0.85));
    const L = 6 + 40 * ext;
    const horn = ext > 0.15 ?
      line(`M106 124 L${106 + L} ${124 + 4 * ext}`, '#ed64a6', 5) + line(`M112 124 L${106 + L} ${124 + 4 * ext}`, '#f6c945', 2, 'stroke-dasharray="3 3"') :
      circle(110, 126, 5, 'none', 'stroke="#ed64a6" stroke-width="3"');
    return confetti(p, { n: 20, seed: 341 }) + floe(96, 90) + shadow(90) + cake(160, 184, 0.9, 0.5 + 0.5 * wave(p, 6)) +
      pingu({ x: 90, lift: 4 * hop(p, 3), fl: 40 + 30 * hop(p, 3), fr: 30, eyes: ['happy'], blush: 0.7, mouth: null,
        head: () => partyHat(100, 68, 0.85, 8 * wave(p, 3)), over: () => line('M104 122 L108 124', '#ed64a6', 4) + horn });
  }),

  // New Year: rockets burst in the sky; he waves a sparkler in figure-eights, looking up in awe.
  new_year: mood(4, (p) => {
    const a = 130 + 35 * wave(p, 2);
    const [sx, sy] = flipTip(1, a, 0.95);
    let fw = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      const fx = 30 + i * 60 + 10 * rnd(i, 351);
      fw += u < 0.25 ? op(line(`M${fx} ${180 - u * 480} v10`, '#fefcbf', 2), 0.8) : firework(fx, 60 - i * 6, 30, (u - 0.25) / 0.6, ['#f56565', '#f6c945', '#9f7aea'][i]);
    }
    return veil(NIGHT, 0.5) + fw + floe() + shadow() +
      pingu({ fr: a, fl: 20, face: [0, -3], eyes: ['wide', { look: [2, -3] }], mouth: ['o', { open: 0.7 }], over: () => sparkler(sx, sy + 26, p) });
  }),

  // Prankster: April Fools'. He packs a snowball, winds up, throws it off-screen... and giggles with a wink.
  prankster: mood(3, (p) => {
    const pack = p < 0.3;
    const wind = ease(seg(p, 0.3, 0.45));
    const thr = seg(p, 0.45, 0.52);
    const gig = seg(p, 0.55, 1);
    const fr = pack ? -40 + 8 * wave(p, 10) : lerp(-40, 220, wind) - 180 * ease(thr);
    const fl = pack ? -40 - 8 * wave(p, 10) : 0;
    const [bx, by] = pack ? [100, 150] : flipTip(1, fr, 0.9);
    const fly = seg(p, 0.5, 0.75);
    const ball = p < 0.5 ? snowball(bx, by, 7) : fly < 1 ? snowball(lerp(160, 260, fly), 120 - 40 * Math.sin(Math.PI * fly), 7) : '';
    return floe() + shadow() +
      pingu({ fl, fr, frontL: pack, frontR: pack, rot: 4 * wave(gig, 8) * (gig > 0 ? 1 : 0) - 6 * wind * (1 - thr),
        eyeL: gig > 0 ? ['happy'] : ['open', { look: [2, 0] }], eyeR: gig > 0 ? ['closed'] : ['open', { look: [2, 0] }], brows: gig > 0 ? null : ['angry'],
        mouth: gig > 0 ? ['grin', { open: 0.6 + 0.3 * wave(p, 10) }] : ['smirk'] }) + ball;
  }),

  // Lazy: Sunday afternoon. Lying on his side on the floe, head propped, feet swinging, patting his full belly.
  lazy: mood(4, (p) => {
    const kick = wave(p, 2);
    return floe(100, 92) + shadow(100, 70) +
      pingu({ x: 158, lift: 42, rot: -90, fl: 160, fr: -30 + 15 * hop(p, 4), frontR: true, footL: 6 + 6 * kick, footR: 6 - 6 * kick,
        eyes: ['half', { lid: 0.6 }], mouth: ['smile'] }) + fish(176, 178, 0.8, 10, '#a0aec0') +
      op(puff(64 + 10 * seg(p, 0.6, 0.9), 104 - 10 * seg(p, 0.6, 0.9), 4, '#e2e8f0'), bump(p, 0.6, 0.9) * 0.7);
  }),

  // Hello: someone arrives. He waddles happily in place, waves a big flipper and ends with a little bow.
  hello: mood(3, (p) => {
    const w = wave(p, 4);
    const bow = bump(p, 0.72, 0.95);
    return floe() + shadow() +
      pingu({ rot: 4 * w * (1 - bow), footL: 4 * Math.max(0, w) * (1 - bow), footR: 4 * Math.max(0, -w) * (1 - bow), sy: 1 - 0.05 * bow, face: [0, 6 * bow], tilt: 0,
        fr: 150 + 25 * wave(p, 3) * (1 - bow), fl: 10, eyes: ['open', { blink: bump(p, 0.55, 0.62) }], beak: 0.4, mouth: null, blush: 0.6 }) +
      twinkles(p, { n: 3, seed: 381, area: { x0: 150, x1: 190, y0: 30, y1: 80 }, col: '#fefcbf' });
  }),

  // Bored: nobody all day. He nudges a snowball back and forth with one foot, eyes following it, and lets out a long sigh.
  bored: mood(4, (p) => {
    const bx = 140 + 14 * wave(p, 1);
    const sigh = bump(p, 0.55, 0.85);
    const u = seg(p, 0.55, 0.85);
    return floe(110, 90) + shadow(100) + snowball(bx, 180, 8) +
      pingu({ sy: 1 - 0.04 * sigh, footR: 6 * Math.max(0, cwave(p, 1)), face: [2, 2], eyes: ['half', { lid: 0.55, look: [(bx - 140) / 5 + 3, 2] }], mouth: ['flat'], fl: 0, fr: 0 }) +
      op(puff(110 + u * 16, 124 - u * 6, 3 + u * 4, '#e2e8f0'), Math.sin(Math.PI * u) * 0.7);
  }),

  // Content: nothing to report. A gentle side-to-side waddle, a little flipper flap, a blink, soft snow.
  content: mood(3, (p) => {
    const w = wave(p, 2);
    const flap = bump(p, 0.3, 0.5);
    return snow(p, { n: 6, seed: 401, k: 1 }) + floe() + shadow() +
      pingu({ rot: 4 * w, footL: 3 * Math.max(0, w), footR: 3 * Math.max(0, -w), fl: 10 + 30 * flap, fr: 10 + 30 * flap,
        eyes: ['open', { blink: bump(p, 0.7, 0.78) }] });
  }),
};

export default { id: 'glacon', name: { fr: 'Glaçon', en: 'Glaçon' }, bg: BG, moods };
