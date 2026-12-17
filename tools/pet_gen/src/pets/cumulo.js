// Cumulo: a little living cloud from the weather page (2026-12-17 mock-up).
// Three puffs over a rounded base. It does not wear the weather, it IS the
// weather: it rains when sad, turns to storm in a panic, snows when cold,
// blushes pink at sunset, and changes shape when bored. Small detached
// cloudlets act as its hands.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, clamp, lerp, ease, wave, cwave, seg, bump, fract, rnd, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphQuestion, note, heart, sparkle, flake, drop, bolt, puff,
  eyes, brows, mouth, blush,
  snow, rain, confetti, zzz, sweat, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, popcornBucket, kernel,
  pumpkin, bat, gift, swimRing, gear, warning, sun, moon, firework, hourglassClock, wifi,
} from '../kit.js';

const BG = '#1a2740';
const WHITE = '#f7fafc';
const COLD = '#d6ecfa';
const STORM = '#5a6578';
const RAIN = '#90cdf4';

const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));
const step = (p, n) => Math.floor(p * n) % n;

// Mix of two #rrggbb colours.
function mix(a, b, u) {
  const k = clamp(u);
  const ch = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  let s = '#';
  for (let i = 0; i < 3; i++) s += Math.round(lerp(ch(a, i), ch(b, i), k)).toString(16).padStart(2, '0');
  return s;
}

function shadow(cx = 100, rx = 46, o = 0.3, y = 188) {
  return ellipse(cx, y, rx, 6, '#000000', `opacity="${o}"`);
}

// ---------- the cloud ----------

// Silhouette: left, top and right puffs over a rounded base, plus extra puffs [x, y, r].
function blob(col, r = [32, 42, 32], extra = []) {
  const c = (x, y, rr) => (rr > 0.3 ? circle(x, y, rr, col) : '');
  return c(68, 128, r[0]) + c(100, 106, r[1]) + c(134, 126, r[2]) + rect(44, 124, 112, 40, col, 20) +
    extra.map(([x, y, rr]) => c(x, y, rr)).join('');
}

// A cloudlet hand at (x, y).
function hand(x, y, r, col, sh) {
  return circle(x, y + 2, r, sh) + circle(x - r * 0.55, y + r * 0.35, r * 0.62, sh) +
    circle(x, y, r, col) + circle(x - r * 0.55, y + r * 0.25, r * 0.6, col) + circle(x + r * 0.5, y + r * 0.3, r * 0.5, col);
}

// Full Cumulo. o: x, y, rot, sx, sy, sq (squash), skew, alpha; col, shade;
// pl, pm, pr (puff radius offsets), boil (amplitude) + bp (phase) for breathing puffs,
// extra [[x, y, r]]; eyes / eyeR / mouth / brows = [type, opts] (mouth null: none), er, mw,
// fx, fy (face offset), blush (opacity), blushCol; hands [[x, y, r?]];
// layers: back, under (behind the body: rain from the belly), belly (on the body, under the face),
// hat, held (under the hands), over.
function cumulo(o = {}) {
  const col = o.col ?? WHITE;
  const sh = o.shade ?? mix(col, '#4a5568', 0.32);
  const b = o.boil ?? 0;
  const bp = o.bp ?? 0;
  const r = [
    32 + (o.pl ?? 0) + b * Math.sin(TAU * bp),
    42 + (o.pm ?? 0) + b * Math.sin(TAU * (bp + 1 / 3)),
    32 + (o.pr ?? 0) + b * Math.sin(TAU * (bp + 2 / 3)),
  ];
  const ex = o.extra ?? [];
  let s = (o.back ?? '') + (o.under ?? '');
  s += g(blob(sh, r, ex), 'translate(0 4)') + blob(col, r, ex);
  s += op(ellipse(86, 82, 13, 6, '#ffffff', 'transform="rotate(-25 86 82)"'), 0.45);
  s += o.belly ?? '';
  const fx = o.fx ?? 0;
  const fy = o.fy ?? 0;
  const er = o.er ?? 8;
  if ((o.blush ?? 0.5) > 0) s += blush(70 + fx, 130 + fx, 148 + fy, 7, o.blushCol ?? '#f687b3', o.blush ?? 0.5);
  if (o.eyes !== false) {
    const [et, eo = {}] = o.eyes ?? ['open'];
    if (o.eyeR) {
      const [etR, eoR = {}] = o.eyeR;
      s += eyes(85 + fx, -999, 128 + fy, et, { r: er, skin: col, ...eo }) + eyes(-999, 115 + fx, 128 + fy, etR, { r: er, skin: col, ...eoR });
    } else {
      s += eyes(85 + fx, 115 + fx, 128 + fy, et, { r: er, skin: col, ...eo });
    }
  }
  if (o.brows) s += brows(85 + fx, 115 + fx, 128 + fy, o.brows[0], { r: er, ...(o.brows[1] ?? {}) });
  if (o.mouth !== null) {
    const [mt, mo = {}] = o.mouth ?? ['smile'];
    s += mouth(100 + fx, 146 + fy, o.mw ?? 8, mt, mo);
  }
  s += (o.hat ?? '') + (o.held ?? '');
  for (const [hx, hy, hr = 9] of o.hands ?? []) s += hand(hx, hy, hr, col, sh);
  s += o.over ?? '';
  let tf = `translate(${o.x ?? 0} ${o.y ?? 0})`;
  if (o.rot) tf += ` rotate(${o.rot} 100 135)`;
  const sq = o.sq ?? 0;
  const sx = (o.sx ?? 1) * (1 + sq);
  const sy = (o.sy ?? 1) * (1 - sq);
  if (sx !== 1 || sy !== 1 || o.skew) {
    tf += ' translate(100 166)';
    if (o.skew) tf += ` skewX(${o.skew})`;
    tf += ` scale(${sx} ${sy}) translate(-100 -166)`;
  }
  return op(g(s, tf), o.alpha ?? 1);
}

// Rain falling from the belly (body coordinates, drawn in the `under` layer).
function bellyRain(p, { n = 12, k = 2, seed = 5, col = RAIN, x0 = 52, x1 = 148, y1 = 196, slant = 0 } = {}) {
  return rain(p, { n, k, seed, col, slant, area: { x0, x1, y0: 156, y1 } });
}

// ---------- props only Cumulo uses ----------

function rainbow(x, y, r, o = 1) {
  const cols = ['#f56565', '#f6ad55', '#f6e05e', '#68d391', '#63b3ed', '#9f7aea'];
  let s = '';
  cols.forEach((c, i) => {
    const rr = r - i * 5;
    s += line(`M${x - rr} ${y} A${rr} ${rr} 0 0 1 ${x + rr} ${y}`, c, 5);
  });
  return op(s, o);
}

function cottonCandy(x, y, size) { // stick bottom at (x, y)
  const s = size;
  return line(`M${x} ${y} V${y - 26}`, '#e2e8f0', 2.2) +
    circle(x, y - 34, 9 * s, '#fbb6ce') + circle(x - 7 * s, y - 30, 6 * s, '#f687b3') + circle(x + 7 * s, y - 31, 6.5 * s, '#fbb6ce') + circle(x + 2 * s, y - 41 * s - 2, 6 * s, '#fed7e2');
}

function tvSet(x, y, c) { // bottom-left corner, screen colour c
  return rect(x, y - 62, 52, 40, '#2d3748', 4) + rect(x + 4, y - 58, 44, 32, c, 2) + rect(x + 22, y - 22, 8, 12, '#2d3748') + rect(x + 10, y - 11, 32, 4, '#2d3748', 2);
}

function picture(x, y, p) { // frame top-left (x, y): blue sky with the cloud family
  return rect(x, y, 48, 40, '#975a16', 3) + rect(x + 4, y + 4, 40, 32, '#63b3ed', 1) + circle(x + 36, y + 12, 5, '#f6e05e') +
    g(puff(0, 0, 5, WHITE) + puff(14, 4, 4, WHITE) + puff(7, 10, 3, WHITE), `translate(${x + 14 + 2 * wave(p, 1)} ${y + 18})`);
}

function penguinBird(x, y, tilt) { // feet at (x, y)
  return g(ellipse(0, -14, 9, 14, '#2d3748') + ellipse(1, -12, 6, 10, '#f7fafc') + circle(-2, -20, 1.4, DARK) + circle(3, -20, 1.4, DARK) +
    path('M0 -17 l3 1.5 l-3 1.5 Z', '#f6ad55') + ellipse(-4, 0, 4, 1.6, '#f6ad55') + ellipse(5, 0, 4, 1.6, '#f6ad55') +
    path('M-8 -16 q-5 6 -2 12 Z M9 -16 q5 6 2 12 Z', '#1a202c'), `translate(${x} ${y}) rotate(${tilt})`);
}

function bird(x, y, s, f, col = '#2d3748') {
  return line(`M${x - 7 * s} ${y - 2 * s * f} Q${x - 3 * s} ${y - 3 * s * f} ${x} ${y} Q${x + 3 * s} ${y - 3 * s * f} ${x + 7 * s} ${y - 2 * s * f}`, col, 1.6);
}

function sparrow(x, y, hopUp) { // small bird standing at (x, y)
  return g(ellipse(0, -6, 7, 5.5, '#a0522d') + circle(5, -10, 4, '#a0522d') + circle(6.5, -11, 1, DARK) + path('M9 -10 l3.5 1 l-3.5 1 Z', '#f6ad55') +
    path('M-6 -7 l-6 -3 l1 5 Z', '#8b4513') + line('M-1 -1 v3 M2 -1 v3', '#f6ad55', 1), `translate(${x} ${y - hopUp})`);
}

function snail(x, y, hide) { // bottom centre; hide 0..1 pulls the body into the shell
  const b = 1 - clamp(hide);
  let d = '';
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * TAU * 1.6;
    const rr = 9 * (1 - i / 24);
    d += `${i ? 'L' : 'M'}${Math.cos(a) * rr} ${Math.sin(a) * rr} `;
  }
  const bodyPart = op(path(`M-6 0 h${18 + 8 * b} q4 0 4 -4 v${-6 * b} h-4 v${4 * b} h-18 Z`, '#d6bcfa') +
    line(`M${14 + 8 * b} -4 l2 ${-8 * b} M${18 + 8 * b} -4 l3 ${-7 * b}`, '#b794f4', 1.4) + circle(16 + 10 * b, -12 * b - 1, 1.6 * b + 0.2, '#b794f4'), b);
  return g(bodyPart + circle(0, -10, 10, '#d69e2e') + line(d, '#975a16', 1.6) + path('M-10 0 h20', '#975a16', 'stroke="#975a16" stroke-width="1"'), `translate(${x} ${y})`);
}

function bell(x, y, rot) {
  return g(path('M-10 5 Q-10 -12 0 -12 Q10 -12 10 5 L13 9 H-13 Z', '#f6c945') + circle(0, -14, 2.6, '#f6c945') + circle(0, 11, 3, '#d69e2e'),
    `translate(${x} ${y}) rotate(${rot} 0 -14)`);
}

function butterfly(x, y, f) { // flap f 0..1
  const w = 0.3 + 0.7 * f;
  return g(ellipse(-5 * w, -3, 5 * w, 6, '#f6ad55') + ellipse(5 * w, -3, 5 * w, 6, '#f6ad55') + ellipse(-4 * w, 4, 3.5 * w, 4, '#ed8936') + ellipse(4 * w, 4, 3.5 * w, 4, '#ed8936') +
    rect(-1, -7, 2, 14, DARK, 1), `translate(${x} ${y})`);
}

function balloon(x, y, col, sway) { // knot at (x, y), string to (x, y + 34)
  return line(`M${x} ${y} q${-4 + sway * 4} 16 ${sway * 3} 34`, '#e2e8f0', 1.2) + ellipse(x, y - 13, 11, 13, col) + path(`M${x - 3} ${y + 1} h6 l-3 -4 Z`, col) +
    ellipse(x - 4, y - 18, 3, 4, '#ffffff', 'opacity="0.4"');
}

function dndSign(x, y, rot) { // hangs from (x, y)
  return g(line('M0 0 L-8 10 M0 0 L8 10', '#e2e8f0', 1.2) + rect(-16, 10, 32, 18, '#e53e3e', 4) + rect(-10, 17.5, 20, 3.5, '#ffffff', 1.5), `translate(${x} ${y}) rotate(${rot})`);
}

function leaf(x, y, rot, col) {
  return g(path('M0 -5 Q6 0 0 5 Q-6 0 0 -5 Z', col), `translate(${x} ${y}) rotate(${rot})`);
}

function heartCloud(x, y, s, col) { // a heart made of cloud puffs, centred
  return g(circle(-7, -5, 9, col) + circle(7, -5, 9, col) + path('M-15.5 -2 L0 16 L15.5 -2 Z', col) + circle(0, 1, 7, col), `translate(${x} ${y}) scale(${s})`);
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open. Cumulo turns into a snow cloud: pale blue, puffs huddled tight, shaking hard,
  // icicles hanging from its belly, snowflakes falling out of it, teeth chattering.
  shiver: mood(3, (p) => {
    const hud = 0.5 + 0.5 * wave(p, 2);
    let ice = '';
    for (let i = 0; i < 6; i++) {
      const x = 54 + i * 18;
      const l = 6 + 5 * rnd(i, 5) + 1.5 * wave(p, 1, i / 6);
      ice += path(`M${x - 3} 165 L${x} ${165 + l} L${x + 3} 165 Z`, '#ebf8ff');
    }
    return shadow(100, 42) + snow(p, { n: 10, seed: 13, area: { x0: 5, x1: 195, y0: -10, y1: 120 } }) +
      cumulo({ x: 2.2 * wave(p, 30), y: 1.2 * wave(p, 24, 0.25), col: COLD, pl: -3 * hud, pr: -3 * hud, pm: -2 * hud, sx: 0.96,
        eyes: ['open', { look: [0, 1] }], brows: ['worried'], mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 15) }], blushCol: '#90cdf4',
        under: snow(p, { n: 9, seed: 11, k: 1, col: '#ffffff', area: { x0: 54, x1: 146, y0: 160, y1: 205 } }), over: ice });
  }),

  // Sick: smog cloud. Grey-green and sagging, a thermometer in its mouth, a sickly green drizzle;
  // it winds up and coughs out two dark smoke puffs that drift away.
  sick: mood(3, (p) => {
    const pre = bump(p, 0.4, 0.55);
    const cough = bump(p, 0.55, 0.68);
    const therm = p < 0.5 || p > 0.82;
    let smog = '';
    for (let i = 0; i < 2; i++) {
      const u = seg(p, 0.58 + i * 0.06, 0.95);
      if (u > 0 && u < 1) smog += op(puff(96 - 72 * u, 150 - 34 * u - 8 * i, 4 + 7 * u, '#4a5568'), 1 - u);
    }
    return shadow(100, 46, 0.35) + cumulo({ y: 8 + 2 * wave(p, 1), sy: 0.94, rot: 6 * pre - 10 * cough, sq: -0.06 * pre + 0.08 * cough,
      col: '#c3d1b5', blush: 0.35, blushCol: '#9ae6b4', brows: ['worried'],
      eyes: pre > 0.3 || cough > 0.3 ? ['squint'] : ['half', { lid: 0.55 }],
      mouth: cough > 0.3 ? ['o', { open: 1 }] : therm ? ['flat'] : ['wavy', { k: p * TAU }],
      under: bellyRain(p, { n: 6, k: 2, col: '#9ae6b4' }),
      over: op(g(rect(-1.6, -22, 3.2, 22, '#f7fafc', 1.6) + circle(0, 0, 3.2, '#f56565') + rect(-0.8, -14, 1.6, 14, '#f56565'), 'translate(104 150) rotate(-62)'), therm ? 1 : 0) }) + smog;
  }),

  // Panic: smoke! Cumulo becomes a storm: dark, boiling puffs, zigzagging, lightning bolts striking
  // from its belly left then right with white flashes, a heavy downpour.
  panic: mood(2, (p) => {
    const k = step(p, 8);
    const strike = k % 4 === 0 ? -1 : k % 4 === 2 ? 1 : 0;
    const x = 24 * Math.tanh(3 * wave(p, 1));
    const fl = strike !== 0;
    return veil('#ffffff', fl ? 0.16 : 0) + rain(p, { n: 30, k: 4, col: '#a0aec0', seed: 7, slant: -5, area: { x0: 0, x1: 210, y0: 140, y1: 200 } }) +
      cumulo({ x, y: -4 * hop(p, 4), rot: 6 * wave(p, 2), col: fl ? '#a0aec0' : STORM, boil: 4, bp: p * 4, blush: 0,
        eyes: ['wide', { look: [wave(p, 8) > 0 ? 2 : -2, 0] }], brows: ['worried', { lift: 2 }], mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 8) }],
        under: fl ? bolt(100 + strike * 28, 160, 46, '#faf089') : '',
        over: fl ? burst(100, 120, 66, 76, 10, '#faf089', 2.4, k * 0.3) : '' });
  }),

  // Tired: low battery. Cumulo slowly evaporates: it fades, flattens into a thin layer and sinks,
  // vapour wisps leaving its top; then droplets gather and it condenses back into puffs.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0.05, 0.6)) - ease(seg(p, 0.72, 0.95));
    const ev = seg(p, 0.05, 0.6) * (1 - seg(p, 0.6, 0.7));
    let wisps = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      wisps += op(line(`M${76 + i * 24} ${80 + 14 * d - u * 40} q-5 -6 0 -12 q5 -6 0 -12`, '#e2e8f0', 2.2), Math.sin(Math.PI * u) * ev * 0.8);
    }
    const cg = seg(p, 0.68, 0.9);
    let drops = '';
    if (cg > 0 && cg < 1) {
      for (let i = 0; i < 8; i++) {
        const a = (i * TAU) / 8;
        drops += circle(100 + Math.cos(a) * 80 * (1 - cg), 130 + Math.sin(a) * 60 * (1 - cg), 2.5, '#bee3f8');
      }
    }
    return shadow(100, 46 + 8 * d, 0.3 - 0.15 * d) + cumulo({ y: 18 * d, sy: 1 - 0.4 * d, sx: 1 + 0.15 * d, alpha: 1 - 0.55 * d, blush: 0.3,
      eyes: d > 0.75 ? ['closed'] : ['half', { lid: 0.4 + 0.4 * d }], mouth: ['flat'] }) + wisps + op(drops, 0.8);
  }),

  // Impatient: the washing is done and nobody comes. Cumulo taps out the seconds with fat drops falling
  // from its belly into a puddle, glaring at the clock, huffing a little cloud.
  impatient: mood(3, (p) => {
    const u = fract(p * 6);
    const fall = u < 0.6 ? drop(130, 168 + (u / 0.6) ** 2 * 14, 6, RAIN) : '';
    const sp = seg(u, 0.6, 1);
    const huff = seg(fract(p * 2), 0.3, 0.9);
    return ellipse(130, 188, 20, 4, '#4299e1', 'opacity="0.45"') + op(ellipse(130, 188, 6 + 18 * sp, 2 + 3 * sp, 'none', `stroke="${RAIN}" stroke-width="1.5"`), 1 - sp) +
      hourglassClock(34, 40, 14, fract(p)) + shadow(108, 44) +
      cumulo({ x: 8, y: 2 * wave(p, 1), pr: -2 * Math.abs(Math.sin(Math.PI * 6 * p)), eyes: ['half', { lid: 0.35, look: [-2, -1] }], brows: ['angry'], mouth: ['pout'], blush: 0.3,
        over: op(puff(34 - huff * 12, 138 - huff * 12, 4 + 4 * huff, '#e2e8f0'), Math.sin(Math.PI * huff) * 0.9) }) + fall;
  }),

  // Dance: the washing machine spins. A rainbow pulses behind, a ripple runs through the three puffs
  // on the beat, the cloudlet hands wave in turn, notes float up.
  dance: mood(2, (p) => {
    const cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#ed64a6'];
    let notes = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      notes += op(note(28 + i * 66 + Math.sin(TAU * u) * 6, 86 - u * 60, 11, cols[i + 1]), Math.sin(Math.PI * u));
    }
    return rainbow(100, 176, 94, 0.45 + 0.25 * wave(p, 4)) + notes + shadow(100 + 14 * wave(p, 1), 46 - 8 * hop(p, 4)) +
      cumulo({ x: 14 * wave(p, 1), y: -10 * hop(p, 4), rot: 8 * wave(p, 1), sq: 0.05 * wave(p, 4), pl: 5 * wave(p, 2), pm: 5 * wave(p, 2, -1 / 6), pr: 5 * wave(p, 2, -1 / 3),
        eyes: ['happy'], mouth: ['grin', { open: 0.8 }], hands: [[34, 112 - 14 * wave(p, 2)], [166, 112 + 14 * wave(p, 2)]] });
  }),

  // Soaked: hot-water anomaly. Cumulo soaks up water, swelling big and dark, then wrings itself out like
  // a sponge: a torrent pours from its belly, it comes out white and light again.
  soaked: mood(3, (p) => {
    const sat = ease(seg(p, 0, 0.45)) * (1 - ease(seg(p, 0.5, 0.85)));
    const wring = bump(p, 0.45, 0.75);
    let torrent = '';
    for (let i = 0; i < 6; i++) torrent += line(`M${58 + i * 17} 160 v${30 + 10 * wave(p, 8, i / 6)}`, RAIN, 3.5);
    let drips = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 3 + i / 3);
      drips += op(drop(66 + i * 34, 166 + u * 22, 5, RAIN), (1 - u) * seg(sat, 0.3, 0.6));
    }
    const pr = 20 + 34 * (ease(seg(p, 0.5, 0.75)) - ease(seg(p, 0.85, 1)));
    return ellipse(100, 190, pr, 5, '#4299e1', 'opacity="0.45"') + shadow(100, 46) +
      cumulo({ y: 4 * wave(p, 1), sx: (1 + 0.14 * sat) * (1 - 0.22 * wring), sy: 1 + 0.1 * sat, skew: 14 * wring * wave(p, 6), col: mix(WHITE, '#6b7f99', sat),
        eyes: wring > 0.2 ? ['squint'] : sat > 0.5 ? ['open', { look: [0, 1] }] : ['happy'], mouth: wring > 0.2 ? ['o', { open: 0.8 }] : sat > 0.4 ? ['wavy', { k: p * TAU * 2 }] : ['smile'],
        under: op(torrent, wring) + drips }) +
      op(sparkle(42, 70, 6, '#ffffff') + sparkle(160, 60, 5, '#ffffff'), bump(p, 0.78, 0.98));
  }),

  // Sweaty: upstairs is too hot. The sun beats down and Cumulo evaporates: it shrinks and swells back,
  // vapour rising off its top, drizzle sweat, fanning itself with a paper fan in a cloudlet hand.
  sweaty: mood(3, (p) => {
    const shrink = 0.5 + 0.5 * wave(p, 1);
    let vap = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      vap += op(line(`M${70 + i * 20} ${70 + 10 * shrink - u * 44} q-5 -6 0 -12 q5 -6 0 -12`, '#fed7d7', 2.2), Math.sin(Math.PI * u) * 0.8);
    }
    const fan = g(path('M0 0 L-15 -22 A26 26 0 0 1 15 -22 Z', '#fbd38d') + line('M0 0 L-8 -24 M0 0 L0 -26 M0 0 L8 -24', '#d69e2e', 1) + line('M0 0 v8', '#975a16', 2.5),
      `translate(168 ${118 + 6 * wave(p, 6)}) rotate(${-30 + 22 * wave(p, 6)})`);
    return sun(170, 26, 14, (p * TAU) / 10) + shadow(100, 40 + 6 * shrink) +
      cumulo({ y: 4 + 6 * shrink, sx: 1 - 0.12 * shrink, sy: 1 - 0.14 * shrink, col: '#fff5eb', blush: 0.75, blushCol: '#fc8181',
        eyes: ['half', { lid: 0.45 }], mouth: ['tongue', { open: 0.6 + 0.4 * hop(p, 4) }], hands: [[166, 128 + 6 * wave(p, 6)]], held: fan,
        under: bellyRain(p, { n: 4, k: 2, seed: 9, col: '#bee3f8' }) }) + vap + sweat(p, 100, 90, { n: 2, k: 2, spread: 40 });
  }),

  // Snack: the kitchen light at night. Cumulo nibbles cotton candy (a cloud cousin): the cloudlet hand
  // brings it up, a bite, cheeks puffing pink while chewing, a guilty glance, the candy fluffs back.
  snack: mood(3, (p) => {
    const u = fract(p * 2);
    const reach = bump(u, 0.05, 0.6);
    const chew = u > 0.55 && u < 0.9;
    const ch = bump(u, 0.55, 0.95);
    const size = 1 - 0.35 * (seg(u, 0.3, 0.38) - seg(u, 0.75, 0.95));
    const hx = lerp(156, 122, reach);
    const hy = lerp(150, 138, reach);
    const light = path('M70 0 H130 L196 196 H4 Z', '#fefcbf', 'opacity="0.09"');
    return veil('#000000', 0.3) + light + circle(100, 4, 8, '#fefcbf') + shadow(100, 46) +
      cumulo({ y: 2 * wave(p, 1), col: mix(WHITE, '#fed7e2', ch * 0.6), pl: 4 * ch, pr: 4 * ch, blush: 0.5 + 0.3 * ch,
        eyes: ['open', { look: chew ? [step(p, 12) % 2 ? 2 : -2, 0] : [1.5, -1] }],
        mouth: chew ? ['chew', { open: hop(p, 8) }] : reach > 0.7 ? ['o', { open: 1 }] : ['smile'],
        held: cottonCandy(hx, hy + 6, size), hands: [[hx, hy + 6, 8]] });
  }),

  // Out of breath: one stair climb too many. It just raced across the sky: speed lines fading behind,
  // the whole cloud heaving, each pant blowing out a little cloudlet, tongue out.
  out_of_breath: mood(3, (p) => {
    const heave = 0.5 + 0.5 * wave(p, 3);
    let lines = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p + i / 4);
      lines += op(line(`M${40 - u * 30} ${96 + i * 18} h-22`, '#cbd5e0', 2.4), (1 - u) * 0.6);
    }
    const e = fract(p * 3);
    const breath = op(puff(112 + 34 * e, 152 + 6 * e, 3 + 5 * e, '#e2e8f0'), (1 - e) * 0.85);
    return lines + shadow(108, 44) + cumulo({ x: 8, y: 6, rot: -7, sx: 1 + 0.04 * heave, sy: 1 + 0.07 * heave, eyes: ['squint'], blush: 0.7, blushCol: '#fc8181',
      mouth: ['tongue', { open: 0.6 + 0.4 * heave }], over: breath + op(drop(150, 90 + 18 * e, 6, RAIN), 1 - e) });
  }),

  // Popcorn: TV night. Tinted by the TV light, popcorn kernels hop from the bucket in its lap into its
  // mouth; at the scary part it shrinks and a tiny thunderbolt crackles under it.
  popcorn: mood(3, (p) => {
    const tvc = ['#63b3ed', '#9f7aea', '#f6ad55', '#4fd1c5'][step(p, 4)];
    const scare = bump(p, 0.7, 0.86);
    let kern = '';
    for (let i = 0; i < 2; i++) {
      const u = seg(fract(p * 2 + i / 2), 0.1, 0.42);
      if (u > 0 && u < 1 && scare < 0.2) kern += kernel(lerp(138, 124, u), lerp(160, 148, u) - 40 * Math.sin(Math.PI * u), 1.1);
    }
    const munch = fract(p * 2) > 0.42 && fract(p * 2) < 0.7;
    return tvSet(2, 178, tvc) + op(path('M54 120 L130 80 L130 190 L54 160 Z', tvc, 'opacity="0.12"'), 1) + shadow(124, 44) +
      cumulo({ x: 24, y: 2 * wave(p, 1), sq: 0.08 * scare, col: mix(WHITE, tvc, 0.22), fx: -3, eyes: scare > 0.3 ? ['wide', { look: [-2, 0] }] : ['open', { look: [-2, 0] }],
        mouth: scare > 0.3 ? ['o', { open: 1 }] : munch ? ['chew', { open: hop(p, 12) }] : ['smile'],
        under: op(bolt(110, 160, 22, '#faf089'), scare > 0.3 && step(p, 30) % 2 ? 1 : 0),
        held: popcornBucket(140, 176, 0.55), hands: [[156, 166, 8]] }) + kern;
  }),

  // Homesick: holiday mode. Cumulo looks at a picture of its home sky with its cloud family,
  // drifting slowly; a little private drizzle falls under it like tears, a sigh.
  homesick: mood(4, (p) => {
    const sigh = bump(p, 0.5, 0.75);
    return picture(146, 26, p) + shadow(82, 44) +
      cumulo({ x: -18 + 4 * wave(p, 1), y: 8 + 2 * wave(p, 1), rot: 3 * wave(p, 1), sy: 0.95 - 0.05 * sigh, sx: 1 + 0.04 * sigh, col: '#e6edf5',
        eyes: ['open', { look: [2.5, -1.5] }], brows: ['worried'], mouth: sigh > 0.4 ? ['o', { open: 0.4 }] : ['frown'], blush: 0.3,
        under: bellyRain(p, { n: 6, k: 1, seed: 21, x0: 96, x1: 146 }),
        over: op(puff(104 + 20 * sigh, 150 - 6 * sigh, 3 + 4 * sigh, '#e2e8f0'), sigh * 0.8) });
  }),

  // Swimsuit: the pool is warm. Cumulo floats in a swim ring, cloudlet hands behind its head, bobbing;
  // now and then it blows a fountain out of its top like a whale, sprinkling drops around.
  swimsuit: mood(3, (p) => {
    const bob = 3 * wave(p, 1);
    const wv = (y, ph, col, o) => path(`M0 ${y} ${[...Array(8)].map((_, i) => `Q${i * 25 + 12.5} ${y + 4 * wave(p, 1, ph + i / 4)} ${(i + 1) * 25} ${y}`).join(' ')} V200 H0 Z`, col, `opacity="${o}"`);
    const jet = bump(p, 0.35, 0.75);
    let spray = '';
    for (let i = 0; i < 8; i++) {
      const u = seg(p, 0.4 + 0.03 * (i % 4), 0.85);
      if (u > 0 && u < 1) {
        const dir = i % 2 ? 1 : -1;
        const sp = 18 + 10 * (i % 4);
        spray += circle(100 + dir * sp * u, 18 + bob - 40 * Math.sin(Math.PI * u) * (0.6 + 0.1 * (i % 4)) + 60 * u * u, 2.4, RAIN);
      }
    }
    const jetS = jet > 0.02 ? path(`M95 ${50 + bob} Q100 ${50 + bob - 40 * jet} 105 ${50 + bob} Z`, RAIN) + op(ellipse(100, 48 + bob - 36 * jet, 8 * jet, 4 * jet, '#bee3f8'), 1) : '';
    return wv(166, 0, '#2b6cb0', 0.9) + cumulo({ y: 14 + bob, rot: 4 * wave(p, 1, 0.25), eyes: ['happy'], mouth: jet > 0.3 ? ['o', { open: 0.6 }] : ['smile'],
      hands: [[50, 98], [150, 98]], blush: 0.6 }) + swimRing(100, 184 + bob, 1.2) + wv(186, 0.3, '#4299e1', 0.6) + jetS + spray;
  }),

  // Penguin: pool frost protection on. Cumulo snows softly on an ice floe; a penguin waddles by under
  // the snowfall and Cumulo follows it with its eyes, delighted, then looks back for the next one.
  penguin: mood(3, (p) => {
    const px = -20 + 320 * p;
    const look = p < 0.75 ? clamp((px - 100) / 25, -3, 3) : lerp(3, -3, ease(seg(p, 0.8, 1)));
    const under = Math.max(0, 1 - Math.abs(px - 100) / 50);
    return ellipse(100, 192, 100, 12, '#e2e8f0') + shadow(100, 44, 0.2) +
      cumulo({ y: -8 + 2 * wave(p, 1), col: COLD, eyes: ['open', { look: [look, 1.5] }], mouth: under > 0.4 ? ['grin', { open: 0.7 }] : ['smile'], blush: 0.5,
        under: snow(p, { n: 12, seed: 31, col: '#ffffff', area: { x0: 52, x1: 148, y0: 150, y1: 196 } }) }) +
      penguinBird(px, 192, 9 * wave(p, 8));
  }),

  // Nauseous: pool pH out of range. Cumulo rolls in slow seasick circles, green-tinted, its puffs churning
  // one after another like a stomach, spiral eyes, green bubbles burping out.
  nauseous: mood(3, (p) => {
    let bub = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      bub += op(circle(126 + 10 * u + 4 * Math.sin(TAU * (u * 2 + i * 0.3)), 140 - u * 60, 2 + u * 3, 'none', 'stroke="#9ae6b4" stroke-width="1.6"'), 1 - u);
    }
    return shadow(100 + 10 * cwave(p, 1), 44) + cumulo({ x: 10 * cwave(p, 1), y: 6 * wave(p, 1), rot: 12 * wave(p, 1), col: '#d4e8c4', blushCol: '#9ae6b4', blush: 0.5,
      pl: 5 * wave(p, 2), pm: 5 * wave(p, 2, 1 / 3), pr: 5 * wave(p, 2, 2 / 3),
      eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['wavy', { k: p * TAU * 2 }] }) + bub;
  }),

  // Worried: the pool pump failed. A tiny dark worry-cloud hangs over Cumulo and rains on its head,
  // eyes darting, puffs trembling; the pump gear stutters and a warning sign blinks.
  worried: mood(3, (p) => {
    const look = 3 * Math.tanh(4 * wave(p, 2));
    const st = Math.floor(p * 6) + ease(clamp(fract(p * 6) * 3));
    const wx = 100 + 6 * wave(p, 1);
    const mini = g(circle(-7, 0, 7, '#4a5568') + circle(3, -4, 9, '#4a5568') + circle(11, 1, 6, '#4a5568') + rect(-14, 0, 31, 7, '#4a5568', 3.5), `translate(${wx} 30)`) +
      rain(p, { n: 5, k: 2, seed: 41, col: RAIN, slant: 0, area: { x0: wx - 12, x1: wx + 14, y0: 38, y1: 62 } });
    return gear(24, 166, 14, '#a0aec0', (st * TAU) / 8) + line('M178 188 V146', '#a0aec0', 3) + op(warning(178, 134, 0.8), wave(p, 3) > 0 ? 1 : 0.35) +
      shadow(100, 44) + cumulo({ y: 4, boil: 1.2, bp: p * 10, col: '#e6ebf1', eyes: ['open', { look: [look, 0] }], brows: ['worried'], mouth: ['wavy', { k: 2 + wave(p, 4) }],
        over: op(drop(146, 112 + 30 * seg(p, 0.1, 0.7), 6, RAIN), bump(p, 0.1, 0.7)) }) + mini;
  }),

  // Curious: someone in the street. A butterfly flutters by; Cumulo stretches a tendril of puffs
  // towards it like a feeler, leaning and peering, a "?" popping up.
  curious: mood(3, (p) => {
    const lean = ease(seg(p, 0.05, 0.3)) * (1 - ease(seg(p, 0.75, 0.95)));
    const q = bump(p, 0.3, 0.7);
    const bx = 172 + 8 * wave(p, 1);
    const by = 96 + 12 * wave(p, 2);
    return shadow(100 + 6 * lean, 46) + cumulo({ x: 4 * lean, rot: 6 * lean, fx: 3 * lean,
      extra: [[154 + 8 * lean, 120, 14 * lean], [166 + 16 * lean, 112, 10 * lean], [176 + 20 * lean, 104, 6 * lean]],
      eyes: ['open', { look: [3 * lean, -1 * lean] }], brows: ['up', { lift: 2 * lean }], mouth: ['o', { open: 0.3 + 0.3 * lean }] }) +
      butterfly(bx, by, 0.5 + 0.5 * wave(p, 9)) + op(g(glyphQuestion(0, 0, 20, '#f6c945'), `translate(60 22) scale(${0.6 + 0.4 * q})`), q);
  }),

  // Excited: the doorbell rings! Big bounces, the puffs popping fuller at each jump, star eyes,
  // little cloudlets bursting off on landing, the bell swinging.
  excited: mood(2, (p) => {
    const b = hop(p, 2);
    const land = fract(p * 2);
    let pops = '';
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (0.15 + 0.7 * (i / 3)) + Math.PI;
      const u = seg(land, 0, 0.4);
      pops += op(circle(100 + Math.cos(a) * (60 + 26 * u), 120 + Math.sin(a) * (50 + 22 * u) + 40, 5 * (1 - u) + 1, WHITE), 1 - u);
    }
    return shadow(100, 46 - 14 * b) + pops + cumulo({ y: -22 * b, sq: 0.08 * (1 - b) - 0.06 * b, pm: 6 * b, pl: 4 * b, pr: 4 * b,
      eyes: ['star', { rot: p * TAU }], mouth: ['grin', { open: 1 }], blush: 0.7 }) +
      bell(172, 30, 25 * wave(p, 4)) + twinkles(p, { n: 4, seed: 43, area: { x0: 10, x1: 60, y0: 20, y1: 90 }, col: '#f6c945' });
  }),

  // Sad: a missed call not seen yet. Cumulo turns grey-blue and rains steadily from its whole belly,
  // tears running from its eyes, a puddle with rings growing under it; a red badge blinks.
  sad: mood(4, (p) => {
    let tears = '';
    [85, 115].forEach((x, i) => {
      const u = fract(p * 2 + i * 0.5);
      tears += op(drop(x, 136 + u * 22, 4, RAIN), 1 - u);
    });
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p * 2 + i / 2);
      rings += op(ellipse(80 + 40 * i, 192, 4 + 14 * u, 1.5 + 2 * u, 'none', `stroke="${RAIN}" stroke-width="1.2"`), 1 - u);
    }
    const badge = op(circle(26, 34, 9, '#e53e3e') + line('M24.5 30.5 l2 -2 v11', '#ffffff', 2), wave(p, 2) > -0.4 ? 1 : 0.4);
    return ellipse(100, 192, 58, 6, '#4299e1', 'opacity="0.4"') + rings +
      cumulo({ y: 6 + 3 * wave(p, 1), sy: 0.95, col: '#a9b6c8', blush: 0, eyes: ['open', { look: [0, 2] }], brows: ['worried'], mouth: ['frown'],
        under: bellyRain(p, { n: 16, k: 2, seed: 51 }), over: tears }) + badge;
  }),

  // Shush: do-not-disturb. Cumulo spreads into a soft fog, eyes closed, a cloudlet finger to its lips
  // sending soft mist ripples; the DND sign swings from its side.
  shush: mood(3, (p) => {
    let ripples = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      const rr = 16 + 34 * u;
      ripples += op(line(`M${100 - rr} ${146 - rr * 0.5} Q${100 - rr * 1.25} 146 ${100 - rr} ${146 + rr * 0.5} M${100 + rr} ${146 - rr * 0.5} Q${100 + rr * 1.25} 146 ${100 + rr} ${146 + rr * 0.5}`, '#cbd5e0', 2), (1 - u) * 0.7);
    }
    let fog = '';
    for (let i = 0; i < 3; i++) fog += ellipse(fract(p + i / 3) * 300 - 50, 182 + i * 5, 40, 6, '#cbd5e0', 'opacity="0.18"');
    return fog + shadow(100, 52, 0.2) + cumulo({ y: 2 * wave(p, 1), sx: 1.1 + 0.02 * wave(p, 1), sy: 0.92, col: '#eef2f7', eyes: ['closed'], mouth: ['o', { open: 0.3 }], blush: 0.35,
      over: ellipse(100, 141, 3, 9, '#eef2f7', 'stroke="#b8c2cf" stroke-width="1.2"') + circle(100, 152, 6, '#eef2f7') + dndSign(150, 150, 10 * wave(p, 1)) }) + ripples;
  }),

  // Building: firmware update. Hard hat on, a crane lowers a fresh cloudlet onto Cumulo's shoulder;
  // a cloudlet hand with a hammer pats it into the body, sparks fly, a progress bar fills.
  building: mood(3, (p) => {
    const lower = ease(seg(p, 0.1, 0.45));
    const cy = lerp(20, 92, lower);
    const piece = p < 0.5 ? op(puff(146, cy, 10, WHITE), seg(p, 0, 0.1)) : '';
    const merged = 13 * (seg(p, 0.45, 0.55) - ease(seg(p, 0.6, 0.95)));
    const pat = p > 0.55 && p < 0.95 ? hop(p, 12) : 0;
    const hammer = g(rect(-2, -2, 4, 22, '#975a16', 1.5) + rect(-9, -8, 18, 8, '#718096', 2), `translate(166 ${76 + 6 * pat}) rotate(${-40 + 50 * pat})`);
    const crane = line('M188 196 V6 H138', '#ecb22e', 4) + line('M192 6 h-8', '#ecb22e', 4) + op(line(`M146 6 V${cy - 8}`, '#e2e8f0', 1.2), p < 0.5 ? 1 : 0);
    return crane + shadow(100, 46) + cumulo({ y: 4, extra: [[146, 96, Math.max(0, merged)]], pr: 3 * seg(p, 0.6, 0.95) - 3 * seg(p, 0.95, 1), eyes: ['open', { look: [2, -2] }], mouth: ['smile'],
      hat: hardHat(100, 72, 0.9), hands: [[166, 90 + 6 * pat]], held: hammer,
      over: op(burst(148, 98, 12, 20, 6, '#f6e05e', 2), pat > 0.9 ? 1 : 0) }) + piece +
      rect(50, 192, 100, 6, '#2d3748', 3) + rect(50, 192, Math.max(3, 100 * fract(p)), 6, '#48bb78', 3);
  }),

  // Lost: weak Wi-Fi. Cumulo thins into fog and drifts left and right searching, the Wi-Fi bars above
  // it flickering, its eyes scanning the other way, a "?".
  lost: mood(3, (p) => {
    const x = 26 * wave(p, 1);
    const bars = [1, 2, 0, 1, 3, 1][step(p, 6)];
    let fog = '';
    for (let i = 0; i < 3; i++) fog += ellipse(fract(-p + i / 3) * 320 - 60, 60 + i * 50, 50, 8, '#cbd5e0', 'opacity="0.12"');
    return fog + shadow(100 + x, 44) + cumulo({ x, y: 6, rot: -4 * wave(p, 1), alpha: 0.82 + 0.1 * wave(p, 2), eyes: ['open', { look: [-2.5 * cwave(p, 1), -1] }], brows: ['worried'],
      mouth: ['wavy', { k: p * TAU }], blush: 0.3,
      over: wifi(100, 46, 0.8, bars, '#f7fafc', '#4a5568') }) + op(glyphQuestion(160 - x * 0.3, 30, 18, '#f6c945'), 0.5 + 0.5 * wave(p, 2));
  }),

  // Umbrella: it is raining. The joke: Cumulo shelters from the rain above under its umbrella, while
  // happily raining from its own belly; puddle rings below.
  umbrella: mood(3, (p) => {
    const tilt = 8 * wave(p, 1);
    const a = (tilt * Math.PI) / 180;
    const hx = 100 - Math.sin(a) * 12;
    const hy = 20 + 39.6 + Math.cos(a) * 12;
    let rings = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p * 2 + i / 3);
      rings += op(ellipse(64 + i * 36, 192, 3 + 12 * u, 1 + 2 * u, 'none', `stroke="${RAIN}" stroke-width="1.2"`), 1 - u);
    }
    return rain(p, { n: 24, k: 3, seed: 61, area: { x0: 0, x1: 210, y0: -10, y1: 200 } }) + ellipse(100, 192, 60, 5, '#4299e1', 'opacity="0.35"') + rings +
      cumulo({ y: 10 + 2 * wave(p, 2), eyes: ['happy'], mouth: ['smile'], blush: 0.6,
        back: umbrella(100, 20, 1.1, '#e53e3e', '#f6c945', tilt), under: bellyRain(p, { n: 10, k: 2, seed: 63 }), hands: [[hx, hy, 8]] });
  }),

  // Beanie: frosty outside. Beanie on its top puff and a scarf around its middle, rosy cheeks;
  // each breath puffs out a baby cloud, light snow drifting around.
  beanie: mood(3, (p) => {
    const e = fract(p * 2);
    return snow(p, { n: 10, seed: 71, area: { x0: 5, x1: 195, y0: -10, y1: 196 } }) + shadow(100, 44) +
      cumulo({ y: 4 + 2 * wave(p, 1), x: 0.8 * wave(p, 20), col: '#eef6fc', eyes: ['happy'], mouth: ['smile'], blush: 0.8, blushCol: '#fc8181',
        hat: beanie(100, 76, 1.05, '#3182ce', '#f7fafc') + scarf(100, 160, 52, 1, wave(p, 1), '#e53e3e', '#f7fafc'),
        over: op(puff(84 - 24 * e, 150 - 12 * e, 2 + 4 * e, '#ffffff'), (1 - e) * 0.9) });
  }),

  // Sunglasses: sunny and hot. The sun sits behind Cumulo, rays poking out around it, its silver
  // lining glowing gold; shades on with a sweeping glint and a slow cool nod.
  sunglasses: mood(3, (p) => {
    const rim = g(blob('#fbd38d'), 'translate(100 130) scale(1.07) translate(-100 -130)');
    return shadow(100, 46) + cumulo({ y: 3 * hop(p, 2), rot: 4 * wave(p, 2), eyes: false, mouth: ['smirk'], blush: 0.4,
      back: sun(100, 100, 40, (p * TAU) / 10, '#f6c945', 10) + op(rim, 0.7 + 0.3 * wave(p, 2)),
      over: sunglasses(100, 128, 0.9, seg(fract(p), 0.3, 0.6)) });
  }),

  // Windswept: strong wind. Cumulo is sheared and stretched by the gusts, wisps torn off its right side
  // flying away, regrowing upwind; leaves and wind lines streaking past.
  windswept: mood(3, (p) => {
    let torn = '';
    for (let i = 0; i < 4; i++) {
      const u = fract(p * 2 + i / 4);
      torn += op(circle(150 + u * 70, 100 + i * 16 + 8 * Math.sin(TAU * u), 9 * (1 - 0.5 * u), WHITE), 1 - u);
    }
    let wind = '';
    for (let i = 0; i < 5; i++) {
      const u = fract(p * 3 + rnd(i, 81));
      wind += op(line(`M${-30 + u * 260} ${30 + i * 34} q14 -6 28 0 t28 0`, '#cbd5e0', 2), Math.sin(Math.PI * u) * 0.7);
      wind += leaf(-20 + fract(p * 2 + rnd(i, 83)) * 240, 50 + i * 30 + 10 * wave(p, 4, i / 5), p * 720 * 2 + i * 40, i % 2 ? '#ecc94b' : '#68d391');
    }
    const gust = wave(p, 3);
    return shadow(108, 50) + cumulo({ x: 6 + 3 * gust, skew: -14 - 4 * gust, sx: 1.12, sy: 0.9, pl: -4 + 2 * gust, pr: 3, eyes: ['squint'], mouth: ['o', { open: 0.6 }], blush: 0.3 }) + torn + wind;
  }),

  // Hiding: thunderstorm. Cumulo pulls its top puffs down over its eyes like a blanket, only the eyes
  // peeking out, trembling; distant lightning flashes the sky.
  hiding: mood(3, (p) => {
    const flash = bump(p, 0.3, 0.36) + 0.7 * bump(p, 0.7, 0.74);
    const peek = 2 + 3 * bump(p, 0.45, 0.65);
    const col = '#e2e8f0';
    const blanket = circle(74, 118 - peek, 17, col) + circle(100, 112 - peek, 20, col) + circle(126, 118 - peek, 17, col);
    return veil('#000000', 0.25) + veil('#ffffff', 0.25 * flash) + op(bolt(30, -4, 50, '#faf089') + bolt(176, 0, 40, '#faf089'), flash > 0.2 ? 1 : 0) +
      rain(p, { n: 20, k: 3, seed: 91, col: '#718096', area: { x0: 0, x1: 210, y0: -10, y1: 200 } }) + shadow(100, 40) +
      cumulo({ x: 1.4 * wave(p, 24), y: 10, sx: 0.92, sy: 0.9, pm: -6, col, fy: 8, eyes: ['open', { look: [1.5 * Math.tanh(3 * wave(p, 1)), 0], r: 7 }], er: 7,
        mouth: ['wavy', { k: p * TAU * 3 }], blush: 0, over: blanket });
  }),

  // Sunset: the sun sinks behind the hill. Cumulo glows peach and pink with an orange-lit belly,
  // drifting slowly while birds glide past; a calm, half-closed smile.
  sunset: mood(4, (p) => {
    const glow = 0.5 + 0.5 * wave(p, 1);
    let sky = '';
    ['#c05621', '#dd6b20', '#ed8936'].forEach((c, i) => { sky += rect(-10, 120 + i * 18, 220, 80, c, 0, 'opacity="0.18"'); });
    return sky + circle(150, 172 + 3 * wave(p, 1), 24, '#f6ad55') + path('M-10 180 Q60 160 120 176 T210 170 V210 H-10 Z', '#2c3a52') +
      bird(fract(p) * 240 - 20, 50 + 6 * wave(p, 2), 1, wave(p, 8)) + bird(fract(p + 0.875) * 240 - 20, 62 + 6 * wave(p, 2, 0.3), 0.8, wave(p, 8, 0.4)) +
      cumulo({ x: 6 * wave(p, 1) - 12, y: -10, col: mix('#fed7e2', '#fbd38d', glow * 0.5), shade: '#ed8936', eyes: ['half', { lid: 0.45 }], mouth: ['smile'], blush: 0.75, blushCol: '#f56565' });
  }),

  // Asleep: night. Cumulo drapes itself over the crescent moon like a blanket, flattened and breathing
  // slowly, eyes closed, little sleeping z's rising, stars twinkling.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    return twinkles(p, { n: 7, seed: 101, area: { x0: 10, x1: 190, y0: 10, y1: 70 } }) + moon(136, 92, 38, '#fefcbf', BG) +
      cumulo({ y: 22, sx: 1.08 + 0.02 * br, sy: 0.84 + 0.04 * br, col: '#e2e8f4', eyes: ['closed'], mouth: ['o', { open: 0.25 + 0.15 * br }], blush: 0.4 }) +
      zzz(p, 140, 106, { col: '#c3dafe', size: 9 });
  }),

  // Yawn: morning. Cumulo stretches tall, top puff rising and cloudlet hands reaching up, a huge yawn
  // breathing out a puff of mist, then a blink.
  yawn: mood(4, (p) => {
    const y = ease(seg(p, 0.1, 0.35)) - ease(seg(p, 0.6, 0.8));
    const mist = seg(p, 0.35, 0.7);
    const blink = bump(p, 0.85, 0.92);
    return sun(28, 34, 10, (p * TAU) / 10, '#f6e05e') + shadow(100, 46) +
      cumulo({ pm: 10 * y, sy: 1 + 0.1 * y, sx: 1 - 0.05 * y, eyes: y > 0.3 ? ['closed'] : ['open', { blink }], mouth: ['yawn', { open: y }], blush: 0.4,
        hands: [[36, 120 - 36 * y], [164, 120 - 36 * y]],
        over: op(puff(100 + 30 * mist, 150 - 26 * mist, 4 + 6 * mist, '#ffffff'), Math.sin(Math.PI * mist) * 0.8) });
  }),

  // Coffee: weekday morning. A cloudlet hand lifts the mug for a sip; the coffee steam curls up into
  // Cumulo and becomes part of it, a puff swells, sleepy eyes pop wide open, tiny energy sparks.
  coffee: mood(3, (p) => {
    const sip = bump(p, 0.05, 0.3);
    const wake = ease(seg(p, 0.3, 0.5)) - ease(seg(p, 0.85, 1));
    const hx = lerp(46, 78, sip);
    const hy = lerp(164, 150, sip);
    let st = '';
    for (let i = 0; i < 3; i++) {
      const u = fract(p + i / 3);
      st += op(circle(lerp(hx, 70, u) + 5 * Math.sin(TAU * u * 2), hy - 30 - 16 * u, 2.5 + 2 * u, '#e2e8f0'), Math.sin(Math.PI * u) * 0.8);
    }
    return shadow(100, 46) + cumulo({ y: 2 * wave(p, 1) - 3 * wake, pl: 4 * wake,
      eyes: wake > 0.5 ? ['wide', { pupil: 0.6 }] : ['half', { lid: 0.6 - 0.3 * wake }], mouth: sip > 0.4 ? ['o', { open: 0.4 }] : wake > 0.5 ? ['grin', { open: 0.6 }] : ['flat'],
      held: mug(hx, hy + 12, 0.75), hands: [[hx + 12, hy, 7]], blush: 0.5 }) + st +
      op(sparkle(150, 70, 6, '#f6e05e') + sparkle(164, 96, 4, '#f6e05e') + bolt(40, 70, 14, '#f6e05e'), wake * (0.6 + 0.4 * wave(p, 6)));
  }),

  // Santa: December. Santa hat on, and Cumulo's lower puffs curl into a big white beard; it laughs
  // "ho ho" bouncing, snow falling from its belly, a gift at its side.
  santa: mood(3, (p) => {
    const b = hop(p, 3);
    const beard = [[78, 166, 13], [92, 174, 14], [108, 174, 14], [122, 166, 13], [100, 182, 10 + 2 * b]];
    return snow(p, { n: 8, seed: 111, area: { x0: 5, x1: 195, y0: -10, y1: 190 } }) + gift(170, 192, 0.8) + shadow(100, 46) +
      cumulo({ y: -6 * b, sq: 0.04 * b, extra: beard, eyes: ['happy'], mouth: ['grin', { open: 0.6 + 0.4 * b }], blush: 0.8, blushCol: '#fc8181',
        hat: santaHat(100, 72, 1.05, wave(p, 3)) });
  }),

  // Pumpkin: Halloween. Cumulo plays ghost: lavender, a wavy ghost hem rippling at its bottom, floating
  // up and down saying "boo", bats circling, a jack-o'-lantern glowing below.
  pumpkin: mood(3, (p) => {
    const hem = [];
    for (let i = 0; i < 6; i++) hem.push([52 + i * 19.2, 166 + 5 * wave(p, 2, i / 6), 10]);
    const boo = bump(p, 0.4, 0.7);
    return veil('#553c9a', 0.15) + pumpkin(38, 192, 0.9, 0.5 + 0.5 * wave(p, 4)) +
      bat(100 + 70 * cwave(p, 1), 34 + 14 * wave(p, 2), 0.8, wave(p, 8)) + bat(100 - 60 * cwave(p, 1, 0.3), 60 + 10 * wave(p, 1, 0.3), 0.6, wave(p, 8, 0.5)) +
      shadow(110, 40, 0.25) + cumulo({ x: 10 + 6 * wave(p, 1, 0.25), y: -8 * wave(p, 1) - 4, col: '#e9d8fd', extra: hem, sq: -0.04 * boo, er: 9.5,
        eyes: ['open', { scale: 1.1 }], mouth: ['o', { open: 0.4 + 0.6 * boo }], blush: 0 });
  }),

  // Party: a birthday. Party hat on, bouncing on the beat; instead of rain, confetti pours out of
  // its belly; two balloons tied to its cloudlet hands tug upward.
  party: mood(3, (p) => {
    const b = hop(p, 3);
    return shadow(100, 46 - 8 * b) + cumulo({ y: -12 * b, sq: 0.05 * (1 - b), eyes: ['happy'], mouth: ['grin', { open: 1 }], blush: 0.7,
      hat: partyHat(100, 70, 1, 10 * wave(p, 3)), under: confetti(p, { n: 16, k: 2, seed: 121, area: { x0: 52, x1: 148, y0: 160, y1: 205 } }),
      held: balloon(30, 72 + 4 * wave(p, 2), '#f56565', wave(p, 2)) + balloon(170, 66 + 4 * wave(p, 2, 0.5), '#4299e1', wave(p, 2, 0.5)),
      hands: [[32, 110, 8], [168, 104, 8]] });
  }),

  // New Year: fireworks burst around. Each burst tints Cumulo in its colour as it looks up at it
  // in awe, mouth open, sparkles twinkling.
  new_year: mood(3, (p) => {
    const fw = [[50, 44, '#f56565'], [150, 36, '#f6e05e'], [100, 22, '#68d391']];
    let s = '';
    let tint = 0;
    let tc = WHITE;
    let lx = 0;
    let wsum = 0;
    fw.forEach(([x, y, c], i) => {
      const u = fract(p + i / 3);
      const life = seg(u, 0.2, 0.75);
      const rise = seg(u, 0, 0.2);
      if (rise > 0 && rise < 1) s += circle(x, lerp(190, y, rise), 2, '#fefcbf');
      s += firework(x, y, 30, life, c, 12);
      const w = life > 0 && life < 1 ? Math.sin(Math.PI * life) : 0;
      if (w > tint) { tint = w; tc = c; }
      lx += w * (x - 100) / 25;
      wsum += w;
    });
    const look = wsum > 0.01 ? clamp(lx / Math.max(wsum, 1), -3, 3) : 0;
    return twinkles(p, { n: 6, seed: 131 }) + s + shadow(100, 46) +
      cumulo({ y: 12 + 2 * wave(p, 1), col: mix(WHITE, tc, 0.3 * tint), eyes: ['open', { look: [look, -2.5] }], mouth: ['o', { open: 0.6 + 0.3 * tint }], blush: 0.5, fy: -2 });
  }),

  // Prankster: April Fools'. Cumulo sneaks over a snail, dumps a sudden shower on it, the snail hides
  // in its shell, and Cumulo drifts off winking and giggling.
  prankster: mood(3, (p) => {
    const x = 50 * (1 - ease(seg(p, 0, 0.3))) + 50 * ease(seg(p, 0.6, 0.95));
    const pour = bump(p, 0.32, 0.58);
    const hide = ease(seg(p, 0.38, 0.45)) * (1 - ease(seg(p, 0.8, 0.95)));
    const giggle = bump(p, 0.5, 0.9);
    return shadow(100 + x, 44, 0.25) + snail(90, 190, hide) +
      cumulo({ x, y: -6 + 2 * giggle * wave(p, 12), rot: 3 * giggle * wave(p, 12),
        eyes: giggle > 0.3 ? ['happy'] : ['half', { lid: 0.35, look: [-1, 2] }], eyeR: giggle > 0.3 ? ['open'] : undefined,
        mouth: giggle > 0.3 ? ['grin', { open: 0.6 }] : ['smirk'], blush: 0.6,
        under: op(bellyRain(p, { n: 20, k: 4, seed: 141, x0: 60, x1: 140, y1: 196 }), pour > 0.05 ? 1 : 0) });
  }),

  // Lazy: Sunday afternoon. Cumulo lounges flat like a sofa, a cloudlet hand behind its head, blowing
  // lazy mist rings; a sparrow hops about on its top.
  lazy: mood(3, (p) => {
    let rings = '';
    for (let i = 0; i < 2; i++) {
      const u = fract(p + i / 2);
      rings += op(ellipse(112 + 30 * u, 140 - 46 * u, 4 + 6 * u, 2.5 + 3 * u, 'none', 'stroke="#e2e8f0" stroke-width="2"'), Math.sin(Math.PI * u) * 0.9);
    }
    const hp = hop(p, 2) * 4;
    return shadow(100, 54) + cumulo({ y: 20, rot: -4, sx: 1.18, sy: 0.8, eyes: ['half', { lid: 0.55 }], mouth: ['smile'], blush: 0.4, hands: [[38, 114, 9]],
      over: sparrow(116 + 6 * wave(p, 1), 66, hp) }) + rings;
  }),

  // Hello: someone arrives. A cloudlet hand waves, and Cumulo shapes a little heart out of its own
  // vapour that floats up from its top.
  hello: mood(3, (p) => {
    const u = fract(p);
    return shadow(100, 46) + cumulo({ y: 2 * hop(p, 2), rot: -3 * wave(p, 2), eyes: ['happy'], mouth: ['grin', { open: 0.7 }], blush: 0.7,
      hands: [[164 + 6 * wave(p, 4), 98 + 3 * wave(p, 4, 0.25), 9]] }) +
      op(heartCloud(100, 54 - 36 * u, 0.4 + 0.5 * u, '#fed7e2'), Math.sin(Math.PI * u));
  }),

  // Bored: nobody all day. To pass time Cumulo changes shape: bunny ears grow and melt, then a fish
  // tail; half-shut eyes rolling up at itself, a long sigh.
  bored: mood(4, (p) => {
    const e = bump(p, 0.1, 0.45);
    const f = bump(p, 0.5, 0.85);
    const sigh = bump(p, 0.86, 1);
    const ears = [[84, 70, 9 * e], [82, 56, 8 * e], [80, 42 + 6 * (1 - e), 7 * e], [116, 70, 9 * e], [118, 56, 8 * e], [120, 42 + 6 * (1 - e), 7 * e]];
    const tail = [[160, 136, 12 * f], [172, 124, 9 * f], [174, 148, 9 * f]];
    return shadow(100, 46) + cumulo({ y: 4 + 2 * wave(p, 1), extra: [...ears, ...tail], eyes: ['half', { lid: 0.55, look: [0, e > 0.3 ? -2 : 0] }],
      mouth: sigh > 0.3 ? ['o', { open: 0.4 }] : ['flat'], blush: 0.25,
      over: op(puff(118 + 20 * sigh, 150 - 4 * sigh, 3 + 4 * sigh, '#e2e8f0'), sigh * 0.8) });
  }),

  // Content: nothing to report. Cumulo floats gently, its three puffs breathing one after another,
  // a slow blink, a soft smile, a few twinkles.
  content: mood(3, (p) => {
    return twinkles(p, { n: 4, seed: 151, area: { x0: 14, x1: 186, y0: 14, y1: 60 }, size: 3 }) + shadow(100, 46 - 3 * wave(p, 1)) +
      cumulo({ x: 3 * wave(p, 1, 0.25), y: 4 * wave(p, 1), boil: 2, bp: p, eyes: ['open', { blink: bump(p, 0.6, 0.66) }], mouth: ['smile'] });
  }),
};

export default { id: 'cumulo', name: { fr: 'Cumulo', en: 'Cumulo' }, bg: BG, moods };
