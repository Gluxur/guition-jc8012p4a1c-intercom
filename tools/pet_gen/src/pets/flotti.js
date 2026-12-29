// Flotti: a kind little ghost (2026-12-17 mock-up). It floats, its zig-zag hem
// ripples, it fades, glows and passes through things... Each mood is a function
// of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphBang, glyphQuestion, note, heart, sparkle, drop, bolt, puff, bubble,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  cake, pumpkin, bat, gift, swimRing, thermometer, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#1e1b2e';
const WHITE = '#f7fafc';
const SHADE = '#cbd5e0';
const ICE = '#bee3f8';
const ICE_D = '#90cdf4';
const MINT = '#c6f6d5';
const MINT_D = '#9ae6b4';

// ---------- the ghost ----------

// Key points of the ghost. cx, cy: centre of the round head; w: half-width;
// h: from the head centre down to the hem tips; lean: shift of the hem.
function geo(o) {
  const cx = o.cx ?? 100;
  const cy = o.cy ?? 102;
  const w = o.w ?? 50;
  const h = o.h ?? 70;
  const lean = o.lean ?? 0;
  const fx = cx + (o.fx ?? 0) + lean * 0.1;
  const fy = cy + (o.fy ?? 0);
  const gap = 18 * (w / 50);
  return { cx, cy, w, h, lean, B: cy + h, fx, fy, elx: fx - gap, erx: fx + gap, ey: fy + 10, mx: fx, my: fy + 32, top: cy - (o.hr ?? w) };
}

// The 9 points of the zig-zag hem, right to left (even index = tip).
// ph: wave phase (radians), amp: ripple height, notch: depth of the notches, hemOff(i): extra dy.
function hemPts(o) {
  const { cx, w, lean, B } = geo(o);
  const ph = o.ph ?? 0;
  const amp = o.amp ?? 3;
  const notch = o.notch ?? 12;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const wv = Math.sin(ph + i * 0.8);
    const y = i % 2 ? B - notch + amp * 0.5 * wv : B + amp * wv;
    pts.push([cx + w + lean - (i * w) / 4, y + (o.hemOff ? o.hemOff(i) : 0)]);
  }
  return pts;
}

function bodyPath(o) {
  const { cx, cy, w, h, lean } = geo(o);
  const hr = o.hr ?? w;
  const pts = hemPts(o);
  let d = `M${cx - w} ${cy} A${w} ${hr} 0 0 1 ${cx + w} ${cy} Q${cx + w + lean * 0.2} ${cy + h * 0.6} ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i <= 8; i++) d += ` L${pts[i][0]} ${pts[i][1]}`;
  return d + ` Q${cx - w + lean * 0.2} ${cy + h * 0.6} ${cx - w} ${cy} Z`;
}

// Full Flotti. o.eyes / o.mouth / o.brows = [type, opts]; o.al / o.ar = arm [dx, dy, rot] from the head centre;
// o.alpha = opacity of the whole ghost; o.inner(G) is drawn on the body under the face, o.over(G) on top.
function ghost(o = {}) {
  const G = geo(o);
  const col = o.col ?? WHITE;
  const shade = o.shade ?? SHADE;
  const er = o.er ?? 9;
  const arm = ([dx, dy, r]) => ellipse(G.cx + dx, G.cy + dy, 14, 8, col, `stroke="${shade}" stroke-width="1.4" transform="rotate(${r} ${G.cx + dx} ${G.cy + dy})"`);
  const arms = (o.al === null ? '' : arm(o.al ?? [-62, 22, -30])) + (o.ar === null ? '' : arm(o.ar ?? [62, 22, 30]));
  const [et, eo = {}] = o.eyes ?? ['open'];
  const [mt, mo = {}] = o.mouth ?? ['smile'];
  let s = o.armsFront ? '' : arms;
  s += path(bodyPath(o), col);
  // Soft shading inside the hem gives the sheet some volume.
  s += path(`M${G.cx + G.w * 0.55 + G.lean * 0.6} ${G.cy + G.h * 0.35} Q${G.cx + G.w * 0.8 + G.lean * 0.8} ${G.cy + G.h * 0.7} ${G.cx + G.w * 0.62 + G.lean} ${G.B - 10}`, 'none', `stroke="${shade}" stroke-width="3" stroke-linecap="round" opacity="0.7"`);
  if (o.inner) s += o.inner(G);
  if (o.armsFront) s += arms;
  if (o.blush !== false) s += blush(G.fx - 30 * (G.w / 50), G.fx + 30 * (G.w / 50), G.fy + 30, 7, o.blushCol ?? '#f687b3', o.blushO ?? 0.5);
  if (o.brows) s += brows(G.elx, G.erx, G.ey, o.brows[0], { r: er, ...(o.brows[1] ?? {}) });
  if (o.eyeL) {
    s += eyes(G.elx, G.elx, G.ey, o.eyeL[0], { r: er, skin: col, ...(o.eyeL[1] ?? {}) });
    s += eyes(G.erx, G.erx, G.ey, o.eyeR[0], { r: er, skin: col, ...(o.eyeR[1] ?? {}) });
  } else if (et !== 'none') {
    s += eyes(G.elx, G.erx, G.ey, et, { r: er, skin: col, ...eo });
  }
  s += mouth(G.mx, G.my, o.mw ?? 10, mt, mo);
  if (o.over) s += o.over(G);
  let tf = '';
  if (o.scale && o.scale !== 1) tf += `translate(${G.cx} ${G.B}) scale(${o.scale}) translate(${-G.cx} ${-G.B}) `;
  if (o.rot) {
    const [px, py] = o.pivot ?? [G.cx, G.cy + G.h * 0.4];
    tf = `rotate(${o.rot} ${px} ${py}) ` + tf;
  }
  const a = o.alpha ?? 0.95;
  return a <= 0.001 ? '' : g(s, tf.trim(), a < 0.999 ? `opacity="${a}"` : '');
}

function shadow(cx = 100, rx = 40, o = 0.4, y = 184) {
  return ellipse(cx, y, Math.max(rx, 4), 6, '#000000', `opacity="${o}"`);
}
// Shadow shrinking with the height of the hem above the floor.
const floatShadow = (o, y = 184) => {
  const G = geo(o);
  const lift = clamp((y - G.B) / 60, 0, 1);
  return shadow(G.cx + G.lean, (G.w - 10) * (1 - 0.5 * lift) * (o.scale ?? 1), 0.4 * (1 - 0.6 * lift) * Math.min(1, (o.alpha ?? 0.95) + 0.2), y);
};

// ---------- props only Flotti uses ----------

function washer(x, y, p, drum) { // front-loader, bottom-left corner (x, y)
  return rect(x, y - 56, 46, 56, '#e2e8f0', 5) + rect(x, y - 56, 46, 11, '#cbd5e0', 5) +
    circle(x + 36, y - 50, 2.4, p) + circle(x + 23, y - 24, 15, '#a0aec0') + circle(x + 23, y - 24, 12, '#2a4365') +
    circle(x + 23 + Math.cos(drum * TAU) * 5, y - 24 + Math.sin(drum * TAU) * 5, 4, '#f6ad55');
}

function fridge(x, y, glow) { // closed fridge, left edge x, floor y; glow 0..1 light leaking from the door
  return op(rect(x - 3, y - 124, 60, 128, '#fefcbf', 8), 0.35 * glow) +
    rect(x, y - 120, 54, 120, '#e2e8f0', 7) + line(`M${x} ${y - 78} H${x + 54}`, '#a0aec0', 2) +
    rect(x + 44, y - 108, 4, 22, '#a0aec0', 2) + rect(x + 44, y - 66, 4, 26, '#a0aec0', 2) +
    circle(x + 14, y - 100, 4, '#f56565') + rect(x + 10, y - 58, 12, 9, '#f6e05e', 1.5);
}

function drumstick(x, y, s, left = 1) { // meat end at (x, y); left = share of the meat still there
  return line(`M${x} ${y} l${10 * s} ${10 * s}`, '#f7fafc', 4 * s) + circle(x + 11 * s, y + 11 * s, 2.6 * s, '#f7fafc') +
    op(ellipse(x - 3 * s, y - 3 * s, 8 * s * (0.4 + 0.6 * left), 6 * s, '#c05621', `transform="rotate(45 ${x - 3 * s} ${y - 3 * s})"`), left > 0.05 ? 1 : 0);
}

function tv(x, y, glow) { // TV on a stand, bottom-left (x, y)
  return rect(x + 4, y - 62, 6, 62, '#4a5568') + rect(x - 6, y - 112, 60, 52, '#2d3748', 5) + rect(x - 1, y - 107, 50, 42, glow, 2);
}

function stairs(x, y) { // five steps going up to the left from (x, y)
  let s = '';
  for (let i = 0; i < 5; i++) s += rect(x - (i + 1) * 16, y - (i + 1) * 15, (i + 1) * 16, 15, i % 2 ? '#3c3a52' : '#47455e');
  return s;
}

function phone(x, y, on) { // phone lying on the floor with its red badge, bottom centre
  return rect(x - 20, y - 8, 40, 8, '#2d3748', 3) + rect(x - 16, y - 7, 32, 5, '#4a5568', 1.5) +
    op(circle(x + 18, y - 9, 6, '#e53e3e') + line(`M${x + 17} ${y - 11} l1.5 -1.5 v6`, '#ffffff', 1.5), on ? 1 : 0.4);
}

function hauntedHouse(x, y, s) { // small crooked house, bottom centre
  return path(`M${x - 17 * s} ${y - 20 * s} L${x + 2 * s} ${y - 36 * s} L${x + 18 * s} ${y - 19 * s} Z`, '#6b46c1') +
    rect(x - 13 * s, y - 21 * s, 26 * s, 21 * s, '#9f7aea') + rect(x - 3 * s, y - 11 * s, 7 * s, 11 * s, '#44337a') +
    rect(x + 5 * s, y - 17 * s, 5 * s, 5 * s, '#faf089') + rect(x - 10 * s, y - 17 * s, 5 * s, 5 * s, '#faf089') +
    rect(x + 8 * s, y - 34 * s, 4 * s, 9 * s, '#44337a');
}

function suitcase(x, y, s = 1) { // bottom centre
  return rect(x - 20 * s, y - 34 * s, 40 * s, 34 * s, '#805ad5', 5 * s) + rect(x - 7 * s, y - 41 * s, 14 * s, 8 * s, 'none', 3 * s, `stroke="#44337a" stroke-width="${3 * s}"`) +
    rect(x - 20 * s, y - 22 * s, 40 * s, 4 * s, '#44337a') + circle(x + 9 * s, y - 10 * s, 4 * s, '#f6e05e');
}

function battery(x, y, level, col) { // centre (x, y), level 0..1
  return rect(x - 16, y - 8, 32, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 16, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (level > 0.02 ? rect(x - 13, y - 5, 26 * clamp(level), 10, col, 1.5) : '');
}

function windowFrame(x, y, w, h, sky) { // top-left (x, y)
  return rect(x - 4, y - 4, w + 8, h + 8, '#4a5568', 4) + rect(x, y, w, h, sky, 2) +
    line(`M${x + w / 2} ${y} V${y + h} M${x} ${y + h / 2} H${x + w}`, '#4a5568', 3);
}

function dndSign(x, y, r) {
  return circle(x, y, r, '#e53e3e') + rect(x - r * 0.6, y - r * 0.16, r * 1.2, r * 0.32, '#ffffff', r * 0.1);
}

function hammer(x, y, rot) { // handle end at (x, y)
  return g(rect(-2, -26, 4, 26, '#975a16', 1.5) + rect(-9, -32, 18, 8, '#718096', 2), `translate(${x} ${y}) rotate(${rot})`);
}

function lampPost(x, y) { // foot at (x, y)
  return rect(x - 3, y - 150, 6, 150, '#4a5568', 2) + rect(x - 9, y - 6, 18, 6, '#4a5568', 2) +
    path(`M${x - 12} ${y - 150} h24 l-5 -14 h-14 Z`, '#2d3748') + circle(x, y - 148, 5, '#faf089');
}

function leaf(x, y, rot, col) {
  return path('M-6 0 Q0 -5 6 0 Q0 5 -6 0 Z', col, `transform="translate(${x} ${y}) rotate(${rot})"`);
}

function chimney(x, y) { // roof edge y, chimney centred at x
  return path(`M-10 ${y} L100 ${y - 26} L210 ${y} V210 H-10 Z`, '#742a2a') +
    rect(x - 22, y - 70, 44, 66, '#9b2c2c') + rect(x - 27, y - 76, 54, 10, '#c53030', 2) +
    line(`M${x - 22} ${y - 50} H${x + 22} M${x - 22} ${y - 30} H${x + 22} M${x} ${y - 66} V${y - 50} M${x - 11} ${y - 50} V${y - 30} M${x + 11} ${y - 50} V${y - 30}`, '#742a2a', 1.5);
}

function balloon(x, y, col, sway) { // balloon centre (x, y), string hanging down
  return line(`M${x} ${y + 18} q${4 + sway * 4} 14 0 28 q${-4} 14 ${sway * 6} 28`, '#e2e8f0', 1.3) +
    ellipse(x, y, 14, 17, col) + path(`M${x - 3} ${y + 17} h6 l-3 4 Z`, col) + ellipse(x - 5, y - 6, 3.5, 6, '#ffffff', 'opacity="0.45"');
}

function horn(x, y, u) { // party horn from the mouth at (x, y), u 0..1 unrolled
  const L = 8 + 30 * u;
  const curl = (1 - u) * 8;
  return rect(x, y - 3, 10, 6, '#ed64a6', 1.5) +
    line(`M${x + 10} ${y} h${L * 0.7} q${L * 0.3} 0 ${L * 0.3} ${-curl} q0 ${-curl} ${-curl} ${-curl}`, '#f6c945', 5) +
    op(burst(x + 10 + L, y, 4, 9, 3, '#f6c945', 1.8, -0.8), u > 0.8 ? 1 : 0);
}

function dustBall(x, y, r, rot) {
  return g(circle(0, 0, r, '#a0aec0') + line(`M${-r} 0 l-3 -2 M${r} 0 l3 2 M0 ${-r} l2 -3 M${-r * 0.7} ${-r * 0.7} l-3 -2`, '#a0aec0', 1.2), `translate(${x} ${y}) rotate(${rot})`);
}

function bird(x, y, s, flap) {
  return line(`M${x - 8 * s} ${y - 3 * flap * s} q${4 * s} ${-2 * s} ${8 * s} ${3 * s} q${4 * s} ${-5 * s} ${8 * s} ${-3 * s * flap}`, '#4a3b5a', 1.8 * s);
}

// Faded copies of the ghost a little earlier in the loop (motion trail).
function trail(st, p, steps, cols = []) {
  let s = '';
  for (let i = steps.length - 1; i >= 0; i--) {
    const [dp, a] = steps[i];
    s += ghost({ ...st(p - dp), alpha: a, col: cols[i] ?? WHITE, shade: cols[i] ?? SHADE, blush: false, over: null, eyes: ['none'], mouth: ['none'] });
  }
  return s;
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage draught. Pale blue, hugging itself, hem frozen into icicles that drip, teeth chattering, flickering.
  shiver: mood(3, (p) => {
    const jx = 2.2 * wave(p, 30);
    const o = { cx: 112 + jx, cy: 100, h: 64, col: ICE, shade: ICE_D, alpha: 0.82 + 0.12 * wave(p, 6), amp: 0, notch: 10,
      armsFront: true, al: [-24, 50, 25], ar: [24, 50, -25], blushCol: ICE_D,
      eyes: ['open', { scale: 0.85 }], brows: ['worried'], mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 15) }] };
    const G = geo(o);
    const tips = hemPts(o).filter((_, i) => i % 2 === 0);
    let ice = '';
    for (const [x, y] of tips) ice += path(`M${x - 3.5} ${y - 1} L${x} ${y + 10} L${x + 3.5} ${y - 1} Z`, '#ebf8ff');
    const u = fract(p * 2);
    const [dx, dy] = tips[2 + Math.floor(fract(p) * 2)];
    let wind = '';
    for (let i = 0; i < 4; i++) {
      const v = fract(p * 2 + i / 4);
      wind += op(line(`M${8 + v * 40} ${70 + i * 24} q10 -5 20 0 t20 0`, ICE, 2.2), Math.sin(Math.PI * v) * 0.7);
    }
    return wind + floatShadow(o) + ghost(o) + ice + op(drop(dx, dy + 10 + u * 22, 5, '#ebf8ff'), 1 - u) +
      op(puff(G.mx + 20 + u * 12, G.my - 4 - u * 10, 3 + u * 3, '#ebf8ff'), 0.6 * (1 - u)) +
      snow(p, { n: 12, seed: 211, area: { x0: 20, x1: 195 } });
  }),

  // Sick: mint green, sagging hem, thermometer; it sneezes itself see-through and slowly comes back.
  sick: mood(3, (p) => {
    const pre = bump(p, 0.4, 0.58);
    const sn = bump(p, 0.58, 0.76);
    const fade = bump(p, 0.6, 0.98);
    const o = { cy: 108 + 2 * wave(p, 1) - 6 * pre + 4 * sn, h: 72, amp: 2, ph: p * TAU, notch: 9, col: MINT, shade: MINT_D,
      alpha: 0.95 - 0.75 * fade, lean: -10 * sn, al: [-60, 30, -60], ar: [60, 30, 60], blushCol: '#fc8181',
      eyes: sn > 0.2 ? ['squint'] : ['half', { lid: 0.5 }], brows: ['worried'], mouth: sn > 0.2 ? ['o', { open: 0.8 }] : ['flat'] };
    const G = geo(o);
    const therm = sn > 0.2 || pre > 0.6 ? '' : g(thermometer(0, 0, 0.6, 0.55 + 0.35 * bump(p, 0, 0.4), '#f56565'), `translate(${G.mx + 16} ${G.my + 4}) rotate(-62)`);
    let spray = '';
    for (let i = 0; i < 8; i++) spray += circle(G.mx - 14 - sn * (10 + rnd(i, 25) * 30), G.my + (rnd(i, 26) - 0.5) * 26 * sn, 1.8, MINT_D);
    return floatShadow(o) + ghost(o) + therm + op(spray + burst(G.mx - 4, G.my, 16, 22, 5, '#e2e8f0', 2, 2.4), sn) +
      op(drop(G.erx + 10, G.ey - 14 + fract(p * 2) * 10, 7, ICE_D), 1 - fade);
  }),

  // Panic: smoke! Zooming around in a figure eight, arms flailing, leaving a trail of afterimages.
  panic: mood(2, (p) => {
    const st = (q) => ({ cx: 100 + 46 * wave(q, 1), cy: 92 + 16 * wave(q, 2), lean: -22 * cwave(q, 1), amp: 6, ph: q * TAU * 6, h: 66,
      al: [-58, -4 + 10 * wave(q, 8), -70], ar: [58, -4 - 10 * wave(q, 8), 70] });
    const o = { ...st(p), blush: false, eyes: ['wide', { look: [3 * cwave(p, 1), -1] }], brows: ['worried', { lift: 3 }], mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 8) }] };
    let smoke = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p + i / 5);
      smoke += op(puff(20 + i * 40 + u * 8, 196 - u * 70, 8 + u * 10, '#718096'), 0.5 * Math.sin(Math.PI * u));
    }
    const led = wave(p, 4) > 0;
    return veil('#e53e3e', led ? 0.1 : 0) + smoke + rect(76, -2, 48, 12, '#e2e8f0', 6) + circle(100, 12, 5, led ? '#f56565' : '#742a2a') +
      op(line('M80 24 q20 10 40 0 M72 30 q28 14 56 0', '#fc8181', 2.2), led ? 1 : 0.2) +
      floatShadow(o) + trail(st, p, [[0.05, 0.3], [0.1, 0.15]]) + ghost(o) + op(glyphBang(o.cx + 40, 30, 22, '#fc8181'), led ? 1 : 0);
  }),

  // Tired: the battery drains and Flotti fades away, sinking to the floor; a flicker of power and it is back.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0, 0.7)) - ease(seg(p, 0.8, 0.95));
    const flick = p > 0.7 && p < 0.8 ? (wave(p, 60) > 0 ? 0.3 : 0) : 0;
    const o = { cy: 102 + 22 * d + 3 * wave(p, 1), h: 70 - 10 * d, amp: 3 * (1 - d), ph: p * TAU * 2, alpha: 0.95 - 0.65 * d + flick,
      al: [-60, 30 + 10 * d, -40 - 30 * d], ar: [60, 30 + 10 * d, 40 + 30 * d],
      eyes: ['half', { lid: 0.4 + 0.5 * d }], mouth: ['wavy', { k: p * TAU }], mw: 8 };
    const G = geo(o);
    return floatShadow(o) + ghost(o) + battery(100, Math.min(G.top - 16, 40), 1 - d, d > 0.6 ? (wave(p, 6) > 0 ? '#f56565' : '#742a2a') : '#68d391') +
      op(bolt(126, 26, 16, '#f6e05e'), bump(p, 0.72, 0.85));
  }),

  // Impatient: the washing is done. Arms crossed, one hem tip tapping, rolling its eyes at the clock, huffing.
  impatient: mood(3, (p) => {
    const tap = Math.abs(Math.sin(Math.PI * 6 * p));
    const huff = seg(p, 0.45, 0.85);
    const o = { cx: 128, cy: 100, h: 70, amp: 1, armsFront: true, al: [-20, 44, 15], ar: [20, 48, -15], hemOff: (i) => (i === 0 ? -9 * tap : 0),
      eyes: ['half', { lid: 0.35, look: [3, -4 * bump(p, 0.1, 0.4)] }], brows: ['angry'], mouth: ['pout'], blushO: 0.3, alpha: 0.95 - 0.25 * bump(p, 0.5, 0.8) };
    const G = geo(o);
    return washer(6, 184, wave(p, 3) > 0 ? '#48bb78' : '#22543d', 0) + floatShadow(o) + ghost(o) +
      op(line(`M${G.cx + G.w + 6} ${G.B - 8} l7 -4 M${G.cx + G.w + 8} ${G.B} l8 0`, '#e2e8f0', 2), tap > 0.7 ? 1 : 0) +
      hourglassClock(160, 28, 13, fract(p * 2)) +
      op(puff(G.mx - 16 - huff * 12, G.my - huff * 14, 4 + huff * 4, '#e2e8f0'), Math.sin(Math.PI * huff) * 0.8);
  }),

  // Dance: the washer spins and Flotti sways and twirls, followed by two coloured echoes of itself.
  dance: mood(2, (p) => {
    const st = (q) => {
      const b = Math.abs(Math.sin(Math.PI * 4 * q));
      return { cx: 112 + 10 * wave(q, 1), cy: 96 - 8 * b, lean: 24 * wave(q, 1), amp: 5, ph: q * TAU * 4, h: 68 + 4 * b,
        al: [-58, 4 + 22 * wave(q, 2), -50 - 30 * wave(q, 2)], ar: [58, 4 - 22 * wave(q, 2), 50 - 30 * wave(q, 2)] };
    };
    const o = { ...st(p), eyes: ['happy'], mouth: ['grin', { open: 0.8 }] };
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(70 + i * 45 + Math.sin(TAU * u) * 8, 64 - u * 46, 12, ['#f6c945', '#fbb6ce', '#90cdf4'][i]), Math.sin(Math.PI * u));
    }
    return g(washer(2, 184, '#f6c945', p * 2), `translate(${1.2 * wave(p, 16)} 0)`) + floatShadow(o) +
      trail(st, p, [[0.08, 0.35], [0.16, 0.2]], ['#fbb6ce', '#90cdf4']) + ghost(o) + notes;
  }),

  // Soaked: hot shower anomaly. The water falls straight through Flotti, who looks up puzzled, shrugging, steam around.
  soaked: mood(3, (p) => {
    const sh = bump(p, 0.3, 0.6);
    const o = { cy: 104 + 2 * wave(p, 2), h: 70, alpha: 0.8, amp: 2, ph: p * TAU * 2, al: [-60, 14 - 16 * sh, -60 - 30 * sh], ar: [60, 14 - 16 * sh, 60 + 30 * sh],
      eyes: ['wide', { look: [0, -4] }], brows: ['up', { lift: 2 * sh }], mouth: ['o', { open: 0.5 }] };
    let water = '';
    for (let i = 0; i < 24; i++) {
      const u = fract(p * 3 + rnd(i, 31));
      const x = 62 + rnd(i, 32) * 76;
      water += line(`M${x} ${30 + u * 150} v12`, '#90cdf4', 2.2, 'opacity="0.75"');
    }
    let ripples = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      ripples += op(ellipse(100, 186, 36 + 36 * u, 4 + 4 * u, 'none', `stroke="${ICE_D}" stroke-width="2"`), 1 - u);
    }
    return line('M100 0 V16 q0 6 6 6 h8', '#a0aec0', 4) + path('M100 20 h30 l6 10 h-42 Z', '#cbd5e0') +
      ellipse(100, 186, 66, 7, '#3182ce', 'opacity="0.45"') + ripples + floatShadow(o) + ghost(o) + water +
      op(glyphQuestion(150, 46, 22, '#e2e8f0'), sh) + steam(p, 160, 80, { n: 2, h: 26 }) + steam(p, 38, 96, { n: 2, h: 22 });
  }),

  // Sweaty: upstairs is too hot. Flotti evaporates in wisps from the head, shrinks, drips from the hem and fans itself.
  sweaty: mood(3, (p) => {
    const m = 0.5 - 0.5 * cwave(p, 1);
    const o = { cy: 104 + 6 * m, w: 50 - 4 * m, h: 70 - 8 * m, alpha: 0.9 - 0.2 * m, amp: 2, ph: p * TAU,
      ar: [56, -6 + 8 * wave(p, 6), 60 + 30 * wave(p, 6)], blushCol: '#fc8181', blushO: 0.7,
      eyes: ['half', { lid: 0.4 + 0.2 * m }], mouth: ['tongue', { open: 0.6 + 0.4 * wave(p, 6) }] };
    const G = geo(o);
    const tips = hemPts(o).filter((_, i) => i % 2 === 0);
    let drips = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      const [x, y] = tips[1 + i];
      drips += op(drop(x, y + u * 18, 6, ICE), 1 - u);
    }
    let heat = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      heat += op(line(`M${30 + i * 70} ${80 - u * 40} q5 -6 0 -12 q-5 -6 0 -12`, '#fbd38d', 2.5), Math.sin(Math.PI * u) * 0.8);
    }
    return sun(176, 22, 11, p * TAU / 10, '#f6ad55') + heat + floatShadow(o) + ghost(o) + drips +
      steam(p, G.cx, G.top - 2, { n: 3, h: 26, k: 2, col: '#f7fafc' });
  }),

  // Snack: night kitchen. Flotti glides straight through the closed fridge door, comes back out with a drumstick and munches it.
  snack: mood(4, (p) => {
    const inn = ease(seg(p, 0.12, 0.32));
    const out = ease(seg(p, 0.5, 0.68));
    const hold = p > 0.5 && p < 0.95;
    const munch = p > 0.7 || p < 0.1;
    const x = 66 + 76 * inn - 76 * out;
    const o = { cx: x, cy: 104 + 3 * wave(p, 2), h: 66, amp: 3, ph: p * TAU * 2, lean: -14 * bump(p, 0.12, 0.32) + 14 * bump(p, 0.5, 0.68),
      ar: hold ? [40, 34, -20] : [60, 24, 30], armsFront: hold,
      eyes: ['open', { look: [munch ? -4 * Math.max(0, wave(p, 2)) : 3, 0] }], mouth: munch ? ['chew', { open: 0.5 + 0.5 * wave(p, 8) }] : ['smile'] };
    const G = geo(o);
    const left = 1 - seg(p, 0.72, 0.95);
    const food = hold ? drumstick(G.cx + 44, G.cy + 22, 1.2, left) : '';
    const glow = bump(p, 0.25, 0.55);
    return veil('#000000', 0.25) + floatShadow(o) + ghost(o) + food + fridge(124, 184, glow) +
      op(burst(178, 70, 8, 14, 5, '#fefcbf', 2), glow) + op(glyphQuestion(30, 40, 18, '#e2e8f0'), bump(p, 0.78, 0.98));
  }),

  // Out of breath: it floated up the stairs and still pants. Bent over, the hem dragging, heaving, tongue out, puffs.
  out_of_breath: mood(3, (p) => {
    const br = wave(p, 3);
    const o = { cx: 128, cy: 116 + 2 * br, w: 50 + 3 * br, hr: 48 - 2 * br, h: 60, lean: -18, rot: 14, amp: 1, notch: 8,
      al: [-54, 34, -80], ar: [56, 30, 50],
      eyes: ['squint'], brows: ['worried'], mouth: ['tongue', { open: 0.7 + 0.3 * br }], blushCol: '#fc8181', blushO: 0.7 };
    const G = geo(o);
    const u = fract(p * 3);
    return stairs(70, 184) + floatShadow(o) + ghost(o) + op(puff(G.mx - 32 - u * 14, G.my + 4 - u * 8, 4 + u * 5, '#e2e8f0'), 0.7 * (1 - u)) +
      sweat(p, G.cx, G.top + 8, { k: 3, spread: 34 });
  }),

  // Popcorn: TV night. Kernels tossed into the mouth; one falls right through the body and out of the hem, Flotti looks down.
  popcorn: mood(3, (p) => {
    const look = bump(p, 0.8, 1);
    const glow = ['#63b3ed', '#9f7aea', '#4fd1c5'][Math.floor(fract(p * 3) * 3)];
    const o = { cx: 124, cy: 100 + 2 * wave(p, 2), h: 68, amp: 2, ph: p * TAU, ar: [46, 44, -10], armsFront: true,
      eyes: look > 0.3 ? ['wide', { look: [0, 4] }] : ['open', { look: [-4, 0] }], mouth: look > 0.3 ? ['o', { open: 0.6 }] : ['chew', { open: 0.5 + 0.5 * wave(p, 6) }] };
    const G = geo(o);
    const bx = G.cx + 44;
    const by = G.cy + 66;
    let k = '';
    const toss = (a, b) => {
      const u = seg(p, a, b);
      return u <= 0 || u >= 1 ? '' : kernel(lerp(bx, G.mx, u), lerp(by - 30, G.my, u) - Math.sin(Math.PI * u) * 34, 1.2);
    };
    k += toss(0.05, 0.3) + toss(0.4, 0.62);
    const f = seg(p, 0.62, 0.95);
    if (f > 0 && f < 1) {
      const y = lerp(G.my + 4, 182, f);
      k += op(kernel(G.mx, y, 1.2), y < G.B ? 0.55 : 1);
    }
    return veil(glow, 0.06) + tv(10, 184, glow) + floatShadow(o) + ghost(o) + k + popcornBucket(bx, by, 0.8) + (p > 0.95 ? kernel(G.mx, 182, 1.2) : '');
  }),

  // Homesick: holiday mode. Next to its suitcase, dreaming of its little haunted house, fading in and out with longing, a tear.
  homesick: mood(4, (p) => {
    const o = { cx: 92, cy: 106 + 3 * wave(p, 1), h: 66, amp: 2, ph: p * TAU, alpha: 0.78 + 0.17 * cwave(p, 1),
      al: [-58, 34, -70], ar: [58, 34, 70], eyes: ['sad'], brows: ['worried'], mouth: ['frown'], mw: 8 };
    const G = geo(o);
    const u = fract(p * 2);
    return suitcase(160, 184, 1) + floatShadow(o) + ghost(o) +
      op(drop(G.elx - 2, G.ey + 8 + u * 30, 7, ICE_D), 1 - u) +
      g(bubble(0, 0, 26, '#edf2f7') + hauntedHouse(0, 12, 1) + op(moon(14, -10, 4, '#faf089', '#edf2f7'), 1), `translate(150 46)`);
  }),

  // Swimsuit: warm pool. In a swim ring, Flotti floats ABOVE the water, dipping only its hem in, making ripples.
  swimsuit: mood(3, (p) => {
    const dip = bump(p, 0.3, 0.7);
    const o = { cy: 92 + 26 * dip + 2 * wave(p, 3), h: 62, amp: 4, ph: p * TAU * 3, al: [-58, 26, -50 + 30 * wave(p, 4)], ar: [58, 26, 50 - 30 * wave(p, 4)],
      eyes: ['happy'], mouth: ['grin', { open: 0.5 + 0.4 * dip }] };
    const G = geo(o);
    let rip = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      rip += op(ellipse(100, 160, 30 + 50 * u, 4 + 4 * u, 'none', 'stroke="#bee3f8" stroke-width="2"'), (1 - u) * (0.3 + dip));
    }
    return rect(-10, 156, 220, 60, '#2b6cb0') + ghost(o) + swimRing(G.cx, G.cy + 46, 0.85) +
      rect(-10, 158, 220, 60, '#3182ce', 0, 'opacity="0.6"') + line(`M-10 158 q25 ${-4 * wave(p, 2)} 50 0 t50 0 t50 0 t50 0 t50 0`, '#90cdf4', 2.5) + rip +
      sun(30, 26, 10, p * TAU / 10, '#f6e05e');
  }),

  // Penguin: pool frost guard. The pool is ice and Flotti skates across it, waddling like a penguin, hem frozen stiff.
  penguin: mood(3, (p) => {
    const x = 100 + 44 * wave(p, 1);
    const o = { cx: x, cy: 104 + 2 * Math.abs(wave(p, 2)), h: 62, amp: 0, notch: 9, col: ICE, shade: ICE_D, lean: -14 * cwave(p, 1),
      rot: 9 * wave(p, 4), pivot: [x, 166], al: [-54, 40, -100], ar: [54, 40, 100], blushCol: '#f687b3',
      eyes: ['open', { look: [4 * cwave(p, 1), 0] }], mouth: ['o', { open: 0.4 }], er: 8 };
    let scratch = '';
    for (let i = 1; i <= 6; i++) {
      const xx = 100 + 44 * wave(p - i * 0.03, 1);
      scratch += op(line(`M${xx - 6} ${176 + (i % 2) * 3} h12`, '#ebf8ff', 1.6), 1 - i / 7);
    }
    const tips = hemPts(o).filter((_, i) => i % 2 === 0);
    let ice = '';
    for (const [tx, ty] of tips) ice += path(`M${tx - 3} ${ty - 1} L${tx} ${ty + 7} L${tx + 3} ${ty - 1} Z`, '#ebf8ff');
    return ellipse(100, 178, 96, 16, '#bee3f8', 'opacity="0.55"') + ellipse(80, 175, 30, 4, '#ffffff', 'opacity="0.4"') + scratch +
      floatShadow(o, 178) + g(ghost({ ...o, rot: 0 }) + ice, `rotate(${o.rot} ${x} 166)`) + snow(p, { n: 10, seed: 141 });
  }),

  // Nauseous: pool pH off. Green and swaying like a flag at sea, body wobbling, spiral eyes, bubbles rising.
  nauseous: mood(4, (p) => {
    const o = { cx: 100 + 10 * wave(p, 1), cy: 102, w: 50 + 4 * wave(p, 3), h: 70 - 3 * wave(p, 3), rot: 18 * wave(p, 1), pivot: [100, 150],
      lean: -16 * wave(p, 1), amp: 7, ph: p * TAU * 2, col: MINT, shade: MINT_D, blushCol: '#68d391',
      al: [-56, 34, -70], ar: [56, 34, 70], eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['wavy', { k: p * TAU * 2 }] };
    let bub = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 2 + rnd(i, 61));
      bub += op(circle(30 + rnd(i, 62) * 140 + 4 * Math.sin(TAU * u * 2), 190 - u * 150, 3 + rnd(i, 63) * 4, 'none', `stroke="${MINT_D}" stroke-width="1.6"`), 1 - u);
    }
    return bub + floatShadow(o) + ghost(o);
  }),

  // Worried: pump error. Nibbling the edge of its hem with both hands, eyes darting, trembling, the warning sign blinking.
  worried: mood(3, (p) => {
    const look = 4 * clamp(3 * wave(p, 2), -1, 1);
    const o = { cx: 106 + 0.8 * wave(p, 24), cy: 100, h: 70, amp: 1.5, ph: p * TAU * 12, alpha: 0.82 + 0.1 * wave(p, 3),
      armsFront: true, al: [-12, 40, 70], ar: [12, 40, -70], eyes: ['open', { look: [look, 0] }], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 3 }], mw: 7 };
    const G = geo(o);
    return op(warning(36, 40, 1.1), wave(p, 3) > -0.3 ? 1 : 0.3) + floatShadow(o) + ghost(o) +
      op(drop(G.erx + 18, G.ey - 18 + seg(p, 0.2, 0.6) * 12, 8, ICE_D), bump(p, 0.15, 0.7));
  }),

  // Curious: someone in the street. Flotti stretches its neck like a long sheet towards the window, a "?" pops.
  curious: mood(3, (p) => {
    const s = ease(seg(p, 0.1, 0.4)) - ease(seg(p, 0.75, 0.95));
    const o = { cx: 84 + 30 * s, cy: 104 - 30 * s, h: 70 + 30 * s, w: 50 - 6 * s, lean: -30 * s, amp: 3, ph: p * TAU * 2,
      al: [-58, 24, -40], ar: [52, 14 - 10 * s, 50 - 50 * s], eyes: ['open', { look: [4 * s, -2 * s], scale: 1 + 0.15 * s }], mouth: ['o', { open: 0.3 + 0.3 * s }] };
    const walker = fract(p) * 50;
    return `<clipPath id="flw"><rect x="146" y="40" width="46" height="56"/></clipPath>` +
      windowFrame(146, 40, 46, 56, '#2c5282') + g(circle(146 + walker, 76, 6, '#1a202c') + rect(140 + walker, 82, 12, 14, '#1a202c', 4), '', 'clip-path="url(#flw)"') +
      floatShadow(o) + ghost(o) + op(glyphQuestion(130, 6, 24, '#f6c945'), bump(p, 0.35, 0.75));
  }),

  // Excited: the doorbell! A full loop-the-loop in the air, star eyes, a sparkle trail, the bell swinging.
  excited: mood(2, (p) => {
    const a = p * TAU;
    const st = (q) => ({ cx: 100 + 30 * Math.sin(q * TAU), cy: 98 - 26 * (1 - Math.cos(q * TAU)) + 10, h: 64, amp: 5, ph: q * TAU * 4, rot: q * 360, pivot: [100 + 30 * Math.sin(q * TAU), 120 - 26 * (1 - Math.cos(q * TAU))],
      al: [-58, -6, -80], ar: [58, -6, 80] });
    const o = { ...st(p), eyes: ['star', { rot: a * 2 }], mouth: ['grin', { open: 1 }], blushO: 0.7 };
    let spark = '';
    for (let i = 1; i <= 5; i++) {
      const q = p - i * 0.05;
      spark += op(sparkle(100 + 40 * Math.sin(q * TAU), 150 - 30 * (1 - Math.cos(q * TAU)), 5, '#f6c945'), 1 - i / 6);
    }
    const rot = 26 * wave(p, 4);
    const bell = g(path('M-12 6 Q-12 -14 0 -14 Q12 -14 12 6 L16 10 H-16 Z', '#f6c945') + circle(0, -16, 3, '#f6c945') + circle(0, 12, 3.5, '#d69e2e'),
      `translate(170 30) rotate(${rot} 0 -16)`);
    return bell + op(burst(170, 26, 20, 28, 6, '#f6c945', 2), wave(p, 4) > 0.5 ? 1 : 0) + shadow(100, 30, 0.25) + spark + ghost(o);
  }),

  // Sad: a missed call. Flotti slowly sinks through the floor up to its cheeks, tears streaming, the phone blinking.
  sad: mood(4, (p) => {
    const s = 0.5 - 0.5 * cwave(p, 1);
    const o = { cx: 106, cy: 104 + 34 * s, h: 72, amp: 2, ph: p * TAU, alpha: 0.85, al: [-56, 36, -80], ar: [56, 36, 80],
      eyes: ['sad'], brows: ['worried'], mouth: ['frown'], mw: 8 };
    const G = geo(o);
    let tears = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 3 + i / 2);
      const x = i ? G.erx + 6 : G.elx - 6;
      tears += op(drop(x, G.ey + 6 + u * 22, 6, ICE_D), 1 - u);
    }
    return ghost(o) + tears + rect(-10, 172, 220, 40, '#2a2740') + line('M-10 172 H210', '#3c3956', 2) +
      ellipse(G.cx, 172, 52, 4, '#000000', 'opacity="0.35"') + phone(36, 190, wave(p, 4) > 0);
  }),

  // Shush: do not disturb. Turning almost invisible, a finger on the lips, gliding on tiptoe, the DND sign.
  shush: mood(3, (p) => {
    const o = { cx: 100 + 22 * wave(p, 1), cy: 100 + 3 * wave(p, 2), h: 70, amp: 2, ph: p * TAU, alpha: 0.5 + 0.12 * wave(p, 2),
      lean: -10 * cwave(p, 1), armsFront: true, ar: [10, 24, -84], eyes: ['closed'], mouth: ['o', { open: 0.3 }], mw: 7 };
    const G = geo(o);
    let sh = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      sh += op(line(`M${G.mx + 22 + u * 14} ${G.my - 8 - i * 6} q6 6 0 12`, '#a3bffa', 2), Math.sin(Math.PI * u));
    }
    return dndSign(30, 30, 14) + floatShadow(o) + ghost(o) + sh;
  }),

  // Building: firmware update. Hard hat, hammering; the gears turn behind it and show through its body; a progress bar fills.
  building: mood(3, (p) => {
    const hit = Math.abs(Math.sin(Math.PI * 3 * p));
    const o = { cy: 104, h: 66, amp: 2, ph: p * TAU, alpha: 0.75, ar: [56, -2 + 20 * hit, 30 + 40 * hit],
      eyes: ['open', { look: [3, 2] }], brows: ['angry'], mouth: ['smirk'] };
    const G = geo(o);
    const ax = G.cx + 56;
    const ay = G.cy - 2 + 20 * hit;
    const impact = hit < 0.15;
    return gear(78, 110, 26, '#718096', p * TAU) + gear(124, 140, 18, '#a0aec0', -p * TAU * 1.5, 6) + floatShadow(o) + ghost(o) +
      hardHat(G.cx, G.top + 16, 0.95) + hammer(ax + 4, ay, 40 - 60 * hit) + op(burst(ax + 30, ay + 18, 5, 12, 6, '#f6e05e', 2), impact ? 1 : 0) +
      rect(30, 190, 140, 6, '#2d3748', 3) + rect(30, 190, 140 * fract(p), 6, '#68d391', 3);
  }),

  // Lost: weak Wi-Fi. Holding the signal icon up, rising and sinking to catch it; when it drops, Flotti glitches in colour.
  lost: mood(3, (p) => {
    const hgt = 0.5 + 0.5 * wave(p, 1);
    const bars = Math.round(hgt * 3);
    const st = { cy: 112 - 22 * hgt, h: 68, amp: 3, ph: p * TAU, ar: [50, -24, 100], eyes: ['open', { look: [2, -4] }], brows: ['worried'], mouth: ['flat'] };
    const G = geo(st);
    const glitch = bars < 2 ? 1 : 0;
    const j = 4 * wave(p, 20);
    return floatShadow(st) + op(ghost({ ...st, cx: 100 + j, col: '#76e4f7', shade: '#76e4f7', alpha: 0.45, blush: false }) +
      ghost({ ...st, cx: 100 - j, col: '#fbb6ce', shade: '#fbb6ce', alpha: 0.45, blush: false }), glitch) +
      ghost({ ...st, alpha: glitch ? 0.7 : 0.95 }) + wifi(G.cx + 60, G.cy - 46, 0.8, bars, '#f7fafc', '#4a5568') +
      op(glyphQuestion(40, 30, 20, '#e2e8f0'), glitch);
  }),

  // Umbrella: rain. Twirling its umbrella and swinging it like a dancer, drops bouncing off the canopy.
  umbrella: mood(3, (p) => {
    const tilt = 14 * wave(p, 1);
    const o = { cx: 96, cy: 108 + 3 * wave(p, 2), h: 66, amp: 4, ph: p * TAU * 2, lean: 8 * wave(p, 1), ar: [44, 22, -70],
      eyes: ['happy'], mouth: ['smile'] };
    const G = geo(o);
    let splash = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 3 + i / 4);
      const x = G.cx + 40 + (i - 1.5) * 18;
      splash += op(circle(x + (i % 2 ? 1 : -1) * u * 10, 44 - Math.sin(Math.PI * u) * 10, 1.8, '#bee3f8'), 1 - u);
    }
    let rings = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 1.0 * 2 + i / 3);
      rings += op(ellipse(30 + i * 70, 186, 6 + 12 * u, 2 + 2 * u, 'none', `stroke="${ICE_D}" stroke-width="1.5"`), 1 - u);
    }
    return rain(p, { n: 26, seed: 231, area: { y1: 186 } }) + rings + floatShadow(o) + ghost(o) +
      umbrella(G.cx + 46, 18, 0.95, '#805ad5', '#f6c945', tilt) + splash;
  }),

  // Beanie: frosty outside. Beanie and a long scarf flapping, rosy cheeks, puffing breath clouds, light snow.
  beanie: mood(3, (p) => {
    const o = { cy: 106 + 3 * wave(p, 1), h: 66, amp: 3, ph: p * TAU * 2, al: [-58, 30, -40], ar: [58, 30, 40],
      eyes: ['happy'], mouth: ['smile'], blushO: 0.85, blushCol: '#f56565' };
    const G = geo(o);
    const u = fract(p * 2);
    return floatShadow(o) + ghost(o) + scarf(G.cx, G.cy + 46, 48, 1, wave(p, 2), '#3182ce', '#f7fafc') +
      beanie(G.cx, G.top + 20, 1.1, '#3182ce', '#f7fafc') + op(puff(G.mx + 24 + u * 12, G.my - 6 - u * 8, 4 + u * 4, '#ebf8ff'), 0.7 * (1 - u)) +
      snow(p, { n: 12, seed: 241 });
  }),

  // Sunglasses: sunny. Lounging back in the air, arms behind the head, shades with a glint, sunbeams shining through it.
  sunglasses: mood(3, (p) => {
    const o = { cy: 104 + 3 * wave(p, 1), h: 68, amp: 3, ph: p * TAU, rot: -10 + 3 * wave(p, 1), al: [-46, -36, -130], ar: [46, -36, 130],
      eyes: ['none'], mouth: ['smirk'] };
    const G = geo(o);
    let beams = '';
    for (let i = 0; i < 3; i++) beams += op(path(`M${168 - i * 6} ${30 + i * 4} L${30 + i * 34} 190 L${52 + i * 34} 190 Z`, '#fefcbf'), 0.1 + 0.06 * wave(p, 1, i / 3));
    return sun(176, 24, 13, p * TAU / 6) + floatShadow(o) +
      ghost({ ...o, over: (H) => sunglasses(H.fx, H.ey, 0.9, fract(p * 1.5) < 0.5 ? fract(p * 1.5) * 2 : -1) }) + beams;
  }),

  // Windswept: gale. Clinging to a lamp post with one hand, Flotti flaps straight out like a sheet on a line.
  windswept: mood(2, (p) => {
    const o = { cx: 46, cy: 86, h: 84, w: 40, amp: 10, ph: -p * TAU * 4, rot: -78 + 8 * wave(p, 4), pivot: [46, 86], al: [-48, 0, -90], ar: null, lean: 10 * wave(p, 2),
      eyes: ['squint'], mouth: ['wavy', { k: p * TAU * 4 }], blushO: 0.3 };
    let leaves = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 2 + rnd(i, 71));
      leaves += leaf(-10 + u * 220, 40 + rnd(i, 72) * 130 + 10 * Math.sin(TAU * u * 2), u * 720, ['#ed8936', '#ecc94b', '#c05621'][i % 3]);
    }
    let gust = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      gust += op(line(`M${-10 + u * 180} ${50 + i * 34} h28`, '#e2e8f0', 2), Math.sin(Math.PI * u) * 0.6);
    }
    return lampPost(28, 186) + gust + ghost(o) + leaves;
  }),

  // Hiding: thunderstorm. Flotti turns invisible, only its trembling eyes show; each lightning flash reveals it whole.
  hiding: mood(3, (p) => {
    const fl = Math.max(bump(p, 0.3, 0.36), bump(p, 0.4, 0.47));
    const tr = 1.6 * wave(p, 24);
    const o = { cx: 100 + tr, cy: 104, h: 68, amp: 1, ph: p * TAU * 8, alpha: 0.1 + 0.85 * fl, armsFront: true, al: [-20, 36, 40], ar: [20, 36, -40],
      eyes: ['wide', { look: [0, 1] }], brows: ['worried'], mouth: ['wavy', { k: p * TAU * 6 }], mw: 8 };
    const G = geo(o);
    const peep = eyes(G.elx, G.erx, G.ey, 'wide', { r: 9, look: [0, 1] });
    return veil('#0b0a14', 0.4) + veil('#ffffff', 0.35 * fl) + op(bolt(158, 6, 70, '#faf089'), fl) +
      rain(p, { n: 22, seed: 251, col: '#4a5568' }) + floatShadow({ ...o, alpha: 0.2 + 0.7 * fl }) + ghost(o) + op(peep, 1 - fl);
  }),

  // Sunset: drifting over the sea at dusk, glowing peach in the warm light, birds gliding across.
  sunset: mood(4, (p) => {
    const o = { cx: 72 + 6 * wave(p, 1), cy: 80 + 4 * wave(p, 2), h: 60, amp: 4, ph: p * TAU * 2, col: '#fed7c3', shade: '#fbb6a0',
      al: [-58, 26, -40], ar: [58, 26, 40], eyes: ['happy'], mouth: ['smile'], blushO: 0.7 };
    let birds = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      birds += bird(-10 + u * 220, 40 + i * 16 + 4 * Math.sin(TAU * u), 1, wave(p, 6, i / 2));
    }
    let shimmer = '';
    for (let i = 0; i < 4; i++) shimmer += op(line(`M${150 + (i % 2) * 6} ${150 + i * 8} h${22 - i * 4}`, '#fbd38d', 2), 0.5 + 0.5 * wave(p, 2, i / 4));
    return rect(-10, -10, 220, 160, '#553c9a', 0, 'opacity="0.35"') + rect(-10, 90, 220, 60, '#dd6b20', 0, 'opacity="0.25"') +
      circle(164, 136, 22, '#f6ad55') + rect(-10, 146, 220, 70, '#2c5282') + shimmer + birds + ghost(o) +
      ellipse(geo(o).cx, 152, 30, 3, '#000000', 'opacity="0.25"');
  }),

  // Asleep: night. See-through, lying on its side in mid-air, breathing slowly, hem swaying like a blanket, z's.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    const o = { cx: 96, cy: 112 + 4 * br, w: 48 + 2 * br, h: 70, amp: 3, ph: p * TAU, rot: -76, pivot: [100, 130], alpha: 0.55, blush: false,
      al: null, ar: [40, 30, 20], armsFront: true, eyes: ['closed'], mouth: ['o', { open: 0.2 + 0.15 * br }], mw: 7 };
    return veil('#000000', 0.25) + moon(166, 30, 14, '#fefcbf', BG) + twinkles(p, { n: 5, seed: 261, area: { y1: 60 } }) +
      shadow(100, 54, 0.25) + ghost(o) + zzz(p, 110, 70);
  }),

  // Yawn: morning. A huge stretch, the sheet growing tall with arms up, an enormous yawn with a tear, then blinking awake.
  yawn: mood(3, (p) => {
    const s = bump(p, 0.1, 0.75);
    const o = { cy: 104 - 20 * s, h: 70 + 20 * s, w: 50 - 4 * s, amp: 3, ph: p * TAU, al: [-50 + 10 * s, 20 - 60 * s, -30 - 60 * s], ar: [50 - 10 * s, 20 - 60 * s, 30 + 60 * s],
      eyes: s > 0.3 ? ['closed'] : ['open', { blink: bump(p, 0.82, 0.9) }], mouth: ['yawn', { open: s }], mw: 12 };
    const G = geo(o);
    return floatShadow(o) + ghost(o) + op(drop(G.erx + 8, G.ey + 2 + 6 * seg(p, 0.4, 0.75), 6, ICE_D), seg(p, 0.35, 0.5) * (1 - seg(p, 0.7, 0.78)));
  }),

  // Coffee: weekday morning. A sip, the coffee is seen sliding down inside the see-through body, then eyes snap open, jolt.
  coffee: mood(3, (p) => {
    const sip = bump(p, 0.15, 0.4);
    const down = seg(p, 0.35, 0.65);
    const awake = ease(seg(p, 0.62, 0.68)) - ease(seg(p, 0.92, 1));
    const jolt = bump(p, 0.62, 0.75);
    const o = { cy: 104 - 6 * jolt, h: 70, amp: 3 + 6 * jolt, ph: p * TAU * 6, alpha: 0.85, ar: [46 - 8 * sip, 34 - 16 * sip, -20], armsFront: true,
      eyes: awake > 0.5 ? ['wide'] : ['half', { lid: 0.6 }], mouth: sip > 0.5 ? ['o', { open: 0.4 }] : awake > 0.5 ? ['grin', { open: 0.6 }] : ['flat'],
      inner: (H) => op(ellipse(H.mx, lerp(H.my + 8, H.B - 16, down), 6, 8, '#6b4226'), down > 0 && down < 1 ? 0.7 : 0) };
    const G = geo(o);
    const mx = G.cx + 48 - 26 * sip;
    const my = G.cy + 62 - 22 * sip;
    return floatShadow(o) + ghost(o) + mug(mx, my, 0.8) + steam(p, mx, my - 24, { n: 2, h: 18, k: 2 }) +
      op(burst(G.cx, G.cy, G.w + 10, G.w + 20, 10, '#f6e05e', 2.5), jolt);
  }),

  // Santa: December. In a Santa hat, Flotti squeezes thin to dive down the chimney with a gift, pops back out empty-handed, a new gift appears.
  santa: mood(4, (p) => {
    const dn = ease(seg(p, 0.15, 0.4));
    const up = ease(seg(p, 0.55, 0.78));
    const d = dn - up;
    const hasGift = (p < 0.45 && d < 0.3) || p > 0.86;
    const o = { cy: 80 + 110 * d + 3 * wave(p, 2), w: 50 - 28 * d, h: 62 + 20 * d, amp: 4, ph: p * TAU * 2, al: [-58 + 30 * d, 26, -40], ar: hasGift ? [40, 46, -20] : [58 - 30 * d, 0, 70], armsFront: hasGift,
      eyes: ['happy'], mouth: ['grin', { open: 0.6 }] };
    const G = geo(o);
    let lights = '';
    for (let i = 0; i < 7; i++) lights += circle(14 + i * 29, 16 + 6 * Math.sin(i * 1.4), 4, ['#f56565', '#f6e05e', '#68d391', '#63b3ed'][i % 4], `opacity="${0.4 + 0.6 * (0.5 + 0.5 * wave(p, 3, i / 4))}"`);
    return line('M0 14 Q50 26 100 16 T200 16', '#2d3748', 1.5) + lights + snow(p, { n: 10, seed: 271 }) +
      ghost(o) + santaHat(G.cx, G.top + 14, 0.95 * (G.w / 50) + 0.1 * d, wave(p, 2)) + (hasGift ? gift(G.cx + 34, G.cy + 70, 0.8) : '') +
      op(sparkle(G.cx + 34, G.cy + 56, 10, '#fefcbf'), bump(p, 0.84, 0.94)) + chimney(100, 200);
  }),

  // Pumpkin: Halloween is Flotti's night! It swells up for a big BOO with spooky eyes, then shrinks back, giggling.
  pumpkin: mood(3, (p) => {
    const boo = bump(p, 0.3, 0.6);
    const gig = bump(p, 0.6, 0.9);
    const o = { cx: 112, cy: 100 - 3 * gig * Math.abs(wave(p, 8)), h: 70, amp: 3 + 5 * boo, ph: p * TAU * 4, scale: 1 + 0.35 * boo,
      al: [-58, 22 - 40 * boo, -30 - 60 * boo], ar: [58, 22 - 40 * boo, 30 + 60 * boo],
      eyes: boo > 0.3 ? ['wide', { pupil: 0.3 }] : gig > 0.2 ? ['happy'] : ['open'], brows: boo > 0.3 ? ['angry'] : null,
      mouth: boo > 0.3 ? ['scream', { open: boo }] : gig > 0.2 ? ['grin', { open: 0.7 }] : ['smile'], blush: boo < 0.3 };
    let bats = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      bats += bat(-10 + u * 220, 30 + i * 18 + 8 * Math.sin(TAU * u * 2), 0.9, wave(p, 8, i / 3));
    }
    return veil('#000000', 0.2) + moon(30, 30, 14, '#fefcbf', BG) + bats + floatShadow(o) + ghost(o) +
      pumpkin(40, 184, 1.1, 0.5 + 0.5 * wave(p, 7)) + op(burst(112, 70, 70, 84, 12, '#f6e05e', 2.5), boo > 0.6 ? boo : 0);
  }),

  // Party: a birthday. Party hat, a balloon tied to its arm; Flotti and the balloon bob up together, cake and confetti.
  party: mood(3, (p) => {
    const b = 0.5 - 0.5 * cwave(p, 2);
    const o = { cx: 112, cy: 96 - 10 * b, h: 66, amp: 4, ph: p * TAU * 2, ar: [56, 4, 60], eyes: ['happy'], mouth: ['grin', { open: 0.8 }], blushO: 0.7 };
    const G = geo(o);
    return cake(42, 184, 1, 0.5 + 0.5 * wave(p, 9)) + floatShadow(o) + balloon(G.cx + 70, G.cy - 66 + 4 * wave(p, 2, 0.2), '#f56565', wave(p, 2)) + ghost(o) +
      partyHat(G.cx - 6, G.top + 6, 1, -8 + 6 * wave(p, 2)) + confetti(p, { n: 16, seed: 281 });
  }),

  // New Year: fireworks. Looking up in awe, blowing a party horn; each burst lights its see-through body in the burst's colour.
  new_year: mood(4, (p) => {
    const fw = [[0.0, 60, 44, '#f6e05e', '#fefcbf'], [0.33, 150, 36, '#ed64a6', '#fed7e2'], [0.66, 100, 26, '#63b3ed', '#c3dafe']];
    let sky = '';
    let tint = WHITE;
    for (const [t0, x, y, c, light] of fw) {
      const u = fract(p - t0) / 0.45;
      sky += firework(x, y, 26, u, c, 12);
      if (u > 0 && u < 0.5) tint = light;
    }
    const blow = bump(p, 0.15, 0.45) + bump(p, 0.65, 0.95);
    const o = { cy: 112 + 2 * wave(p, 2), h: 64, amp: 3, ph: p * TAU * 2, col: tint, alpha: 0.85, ar: [54, 20, 50], al: [-54, 20, -50],
      eyes: ['open', { look: [0, -4] }], mouth: ['o', { open: 0.3 }] };
    const G = geo(o);
    return veil('#000000', 0.3) + sky + floatShadow(o) + ghost(o) + horn(G.mx + 4, G.my + 2, blow) + twinkles(p, { n: 4, seed: 291, area: { y1: 50 } });
  }),

  // Prankster: April Fools'. A sly wink, Flotti vanishes, a "?" floats where it was, it pops up on the other side with BOO, giggles.
  prankster: mood(4, (p) => {
    const fadeOut = seg(p, 0.15, 0.3);
    const pop = p >= 0.42;
    const back = ease(seg(p, 0.82, 1));
    const gig = bump(p, 0.55, 0.82);
    const boo = bump(p, 0.42, 0.56);
    const x = pop ? lerp(130, 74, back) : 74;
    const alpha = pop ? 0.95 : 0.95 * (1 - fadeOut);
    const o = { cx: x + 2 * gig * wave(p, 16), cy: 104 - 3 * gig * Math.abs(wave(p, 8)), h: 66, amp: 3 + 4 * boo, ph: p * TAU * 4, alpha, scale: 1 + 0.2 * boo,
      al: [-58, 22 - 40 * boo, -30 - 60 * boo], ar: [58, 22 - 40 * boo, 30 + 60 * boo],
      eyeL: [boo > 0.3 ? 'wide' : 'happy'], eyeR: [boo > 0.3 ? 'wide' : gig > 0.2 ? 'happy' : 'open', { look: [-2, 0] }],
      mouth: boo > 0.3 ? ['scream', { open: 0.8 }] : gig > 0.2 ? ['tongue', { open: 1 }] : ['smirk'] };
    return floatShadow(o) + ghost(o) + op(glyphQuestion(74, 70, 30, '#e2e8f0'), bump(p, 0.25, 0.45)) +
      op(burst(x, 90, 58, 70, 10, '#f6e05e', 2.5), boo) + twinkles(p, { n: 3, seed: 301, k: 2, area: { x0: 150, x1: 190, y0: 20, y1: 60 }, col: '#f6c945' });
  }),

  // Lazy: Sunday afternoon. Lying on its back on thin air, one arm behind the head, the other dangling, hem waving lazily.
  lazy: mood(3, (p) => {
    const sw = wave(p, 1);
    const o = { cx: 100, cy: 100 + 3 * sw, h: 70, amp: 4, ph: p * TAU, rot: 84 + 3 * sw, pivot: [100, 128], al: [-40, -40, -140], ar: [56, 40 + 4 * wave(p, 1, 0.2), 110],
      eyes: ['half', { lid: 0.65 }], mouth: ['smile'], mw: 8, blushO: 0.35 };
    return sun(30, 26, 10, p * TAU / 10, '#f6e05e') + shadow(100, 60, 0.25) + ghost(o) +
      op(zzz(p, 130, 80, { size: 6, col: '#e2e8f0' }), 0.5);
  }),

  // Hello: someone at the tablet. Flotti swoops closer, waves a big arm, the hem wagging like a tail, a little heart.
  hello: mood(3, (p) => {
    const a = 28 * wave(p, 3);
    const o = { cy: 104 + 3 * wave(p, 2), h: 68, amp: 4, ph: p * TAU * 3, lean: 12 * wave(p, 3, 0.25), scale: 1 + 0.05 * wave(p, 1),
      ar: [52, -26, 120 + a], eyes: ['open', { blink: bump(p, 0.7, 0.78) }], mouth: ['grin', { open: 0.8 }], blushO: 0.7 };
    const G = geo(o);
    const u = fract(p);
    return floatShadow(o) + ghost(o) + op(line(`M${G.cx + 82} ${G.cy - 54} l6 -4 M${G.cx + 86} ${G.cy - 40} l8 0`, '#e2e8f0', 2), 0.5 + 0.5 * wave(p, 6)) +
      op(heart(42 + 4 * Math.sin(TAU * u), 80 - u * 50, 12, '#f687b3'), Math.sin(Math.PI * u));
  }),

  // Bored: nobody all day. Flat on the floor like a dropped sheet, blowing a dust bunny back and forth, slowly fading out of boredom.
  bored: mood(4, (p) => {
    const sigh = bump(p, 0.1, 0.35) + bump(p, 0.6, 0.85);
    const dx = 100 + 46 * wave(p, 1);
    const o = { cy: 156 - 3 * sigh, w: 62, hr: 30, h: 24, amp: 1, notch: 6, ph: p * TAU, alpha: 0.8 + 0.15 * cwave(p, 1), al: [-66, 16, -10], ar: [66, 16, 10],
      fy: -14, eyes: ['half', { lid: 0.6, look: [(dx - 100) / 12, 2] }], mouth: ['o', { open: 0.3 + 0.5 * sigh }], mw: 7, er: 8, blushO: 0.25 };
    const G = geo(o);
    return floatShadow(o) + ghost(o) + dustBall(dx, 180, 5, p * 720) +
      op(line(`M${G.mx + 10} ${G.my + 4} q${(dx - G.mx) * 0.4} 6 ${(dx - G.mx) * 0.7} 2`, '#a0aec0', 1.2, 'stroke-dasharray="2 3"'), 0.6 * sigh);
  }),

  // Content: nothing to report. Gentle float, the hem rippling softly, a blink, a little sparkle.
  content: mood(3, (p) => {
    const o = { cy: 100 + 5 * wave(p, 1), h: 70, amp: 3, ph: p * TAU * 2, al: [-62, 22 + 3 * wave(p, 1, 0.2), -30], ar: [62, 22 + 3 * wave(p, 1, 0.3), 30],
      eyes: ['open', { blink: bump(p, 0.62, 0.7) }], mouth: ['smile'] };
    return floatShadow(o) + ghost(o) + twinkles(p, { n: 3, seed: 311, area: { x0: 140, x1: 185, y0: 30, y1: 80 }, col: '#fefcbf', size: 5 });
  }),
};

export default { id: 'flotti', name: { fr: 'Flotti', en: 'Flotti' }, bg: BG, moods };
