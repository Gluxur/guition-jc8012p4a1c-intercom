// Picot: a grumpy but lovable cactus in its terracotta pot (2026-12-17 mock-up).
// Deadpan humour: it blooms when all is well, its arms fall when it is tired and
// its spines shoot out in a panic. It cannot walk: the whole pot hops, rocks and
// slides; the body leans, stretches and even sinks into the pot.
// Each mood is a function of the loop phase p in [0, 1).
import {
  TAU, DARK, lerp, ease, wave, cwave, seg, bump, fract, rnd, tri, mood,
  g, op, circle, ellipse, rect, path, line, veil,
  glyphQuestion, glyphBang, note, heart, sparkle, drop, bolt, puff, cloud,
  snow, rain, confetti, zzz, twinkles, burst,
  santaHat, beanie, scarf, sunglasses, umbrella, partyHat, hardHat, mug, steam, popcornBucket, kernel,
  cake, pumpkin, bat, gift, swimRing, thermometer, wifi, gear, warning, sun, moon, firework, hourglassClock,
} from '../kit.js';

const BG = '#1f1a24';
const BODY = '#48bb78';
const ARM = '#38a169';
const RIB = '#38a169';
const SPINE = '#f0fff4';
const RIM = '#dd6b20';
const POT = '#c05621';
const PETAL = '#f687b3';
const PETAL2 = '#fbb6ce';
const POLLEN = '#faf089';

const rad = (d) => (d * Math.PI) / 180;
const hop = (p, k) => Math.abs(Math.sin(Math.PI * k * p));
const pos = (x) => Math.max(0, x);
const step = (p, n) => Math.floor(p * n) % n;
// 0 -> 1 between a and b, back to 0 between c and d.
const hold = (p, a, b, c, d) => ease(seg(p, a, b)) * (1 - ease(seg(p, c, d)));

function shadow(cx = 100, rx = 40, o = 0.4, y = 185) {
  return ellipse(cx, y, rx, 6, '#000000', `opacity="${o}"`);
}

// ---------- arms ----------

// Shoulders (where the elbow joins the body); the left arm is the mock-up's lower one.
const SH = { 1: [68, 123], [-1]: [132, 111] };
const TIP = [-19, -37]; // top of the arm in the left arm's own coordinates

// Arm tip position in body space. side 1 = left, -1 = right; a = degrees of droop
// (0 = mock-up pose, 90 = hanging down, negative = raised over the head).
function tipOf(side, a, ext = 0) {
  const [sx, sy0] = SH[side];
  const sy = sy0 - ext * 0.5;
  const t = rad(-a);
  const rx = TIP[0] * Math.cos(t) - TIP[1] * Math.sin(t);
  const ry = TIP[0] * Math.sin(t) + TIP[1] * Math.cos(t);
  return [sx + side * rx, sy + ry];
}
// Droop angle that points the arm tip towards (tx, ty).
function aim(side, tx, ty, ext = 0) {
  const [sx, sy0] = SH[side];
  const sy = sy0 - ext * 0.5;
  const phi1 = Math.atan2(ty - sy, (tx - sx) * side);
  const phi0 = Math.atan2(TIP[1], TIP[0]);
  let a = (-(phi1 - phi0) * 180) / Math.PI;
  while (a > 180) a -= 360;
  while (a <= -180) a += 360;
  return a;
}

// ---------- the flower on top ----------

// b: bloom 0 (closed bud) .. 1 (open); rot: petal turn in radians; gone(i): petal i missing.
function flower(x, y, b, o = {}) {
  const col = o.col ?? PETAL;
  const col2 = o.col2 ?? PETAL2;
  const rot = o.rot ?? 0;
  let s = ellipse(x, y + 3, 6, 3.5, '#2f855a');
  if (b < 0.98) s += op(ellipse(x, y - 2, 3.6, 5.5, col), 1 - b);
  if (b > 0.02) {
    for (let i = 0; i < 6; i++) {
      if (o.gone && o.gone(i)) continue;
      const a = rot + (i * TAU) / 6;
      const d = 5.5 * b;
      s += ellipse(x + Math.cos(a) * d, y - 1 + Math.sin(a) * d, 4.6 * b + 0.6, 3 * b + 0.6, i % 2 ? col2 : col,
        `transform="rotate(${(a * 180) / Math.PI} ${x + Math.cos(a) * d} ${y - 1 + Math.sin(a) * d})"`);
    }
    s += circle(x, y - 1, 2.6 * b + 0.4, o.heart ?? POLLEN);
  }
  return s;
}

// A single loose petal, centre (x, y).
const petal = (x, y, a, col = PETAL) => ellipse(x, y, 4.6, 3, col, `transform="rotate(${a} ${x} ${y})"`);

// ---------- the character ----------

// Full Picot. o: x, y, rot, pivot [x, y] (pot tilt), lean (body, degrees), sq (squash), ext (stretch up),
// sink (into the pot), col, armCol, ribCol, spineCol, spines (length), droop (spines, degrees),
// wind (spines bend right 0..1), tips(x, y, i) (on every spine tip), armL, armR, armsFront,
// holdL(x, y) / holdR(x, y) (props at the arm tips), bloom, petals {rot, gone, col, col2},
// flower (false: none), hat(topY), eyes [type, opts], eyeR [type, opts], mouth [type, opts] | null,
// brows [type, opts], blush, fx, fy, face (false: none), front (body space, over the face),
// back (behind everything), potCol, rimCol, potOver (over the pot), over (on top of all).
function picot(o = {}) {
  const col = o.col ?? BODY;
  const ac = o.armCol ?? ARM;
  const sc = o.spineCol ?? SPINE;
  const sp = o.spines ?? 1;
  const dr = o.droop ?? 0;
  const wd = o.wind ?? 0;
  const ext = o.ext ?? 0;
  const top = 58 - ext;

  const spine = (x, y, a0, i) => {
    let a = a0 + dr * (Math.cos(rad(a0)) >= -0.01 ? 1 : -1);
    if (wd) a = a * (1 - 0.55 * wd);
    const L = 5.5 * sp;
    const tx = x + Math.cos(rad(a)) * L;
    const ty = y + Math.sin(rad(a)) * L;
    return (sp > 0.05 ? line(`M${x} ${y} L${tx} ${ty}`, sc, 1.8) : '') + (o.tips ? o.tips(tx, ty, i) : '');
  };

  const arm = (side, a, i0) => {
    const [sx, sy] = SH[side];
    return g(rect(-16, -7, 24, 14, ac) + rect(-30, -36, 22, 43, ac, 11) +
      line('M-19 -28 V0', o.ribCol ?? '#2f855a', 1.6, 'opacity="0.5"') +
      spine(-30, -22, 190, i0) + spine(-30, -6, 170, i0 + 1) + spine(-8, -24, -10, i0 + 2) + spine(-19, -36, -90, i0 + 3) + spine(-11, 4, 60, i0 + 4),
    `translate(${sx} ${sy - ext * 0.5}) scale(${side} 1) rotate(${-a})`);
  };
  const aL = o.armL ?? 0;
  const aR = o.armR ?? 0;
  const arms = arm(1, aL, 20) + arm(-1, aR, 30);

  const my = (top + 156) / 2;
  let bs = '';
  [-160, -128, -52, -20].forEach((a, i) => {
    bs += spine(100 + Math.cos(rad(a)) * 32, top + 32 + Math.sin(rad(a)) * 32, a, i);
  });
  bs += spine(68, 106, 185, 4) + spine(68, 146, 175, 5) + spine(132, 94, -5, 6) + spine(132, 140, 5, 7);
  let areoles = '';
  for (let i = 0; i < 3; i++) areoles += circle(77, top + 30 + i * 30, 1.3, sc, 'opacity="0.8"') + circle(123, top + 34 + i * 30, 1.3, sc, 'opacity="0.8"');
  const body = rect(68, top, 64, 156 - top, col, 32) +
    line(`M80 ${top + 12} Q75 ${my} 80 152 M120 ${top + 12} Q125 ${my} 120 152`, o.ribCol ?? RIB, 2.4, 'opacity="0.7"') + areoles + bs;

  const fl = o.flower === false ? '' : flower(100, top - 2, o.bloom ?? 0, o.petals ?? {});
  const hat = o.hat ? (typeof o.hat === 'function' ? o.hat(top) : o.hat) : '';

  const ey = 100 - ext * 0.6 + (o.fy ?? 0);
  const ex = o.fx ?? 0;
  let face = '';
  if (o.face !== false) {
    const [et, eo = {}] = o.eyes ?? ['open'];
    const base = { r: 7, skin: col, ...eo };
    if (o.eyeR) {
      const [et2, eo2 = {}] = o.eyeR;
      face += eyesOne(87 + ex, ey, et, base) + eyesOne(113 + ex, ey, et2, { r: 7, skin: col, ...eo2 });
    } else {
      face += eyesPair(87 + ex, 113 + ex, ey, et, base);
    }
    if (o.brows) face += browsPair(87 + ex, 113 + ex, ey, o.brows[0], { r: 7, ...(o.brows[1] ?? {}) });
    if (o.blush) face += op(circle(78 + ex, ey + 19, 5.5, '#f687b3') + circle(122 + ex, ey + 19, 5.5, '#f687b3'), o.blush);
    if (o.mouth !== null) {
      const [mt, mo = {}] = o.mouth ?? ['flat'];
      face += mouthOf(100 + ex, ey + 22, 8, mt, mo);
    }
  }
  const tL = tipOf(1, aL, ext);
  const tR = tipOf(-1, aR, ext);
  const holds = (o.holdL ? o.holdL(tL[0], tL[1]) : '') + (o.holdR ? o.holdR(tR[0], tR[1]) : '');
  const front = typeof o.front === 'function' ? o.front(top) : (o.front ?? '');

  let inner = (o.armsFront ? '' : arms) + body + fl + hat + face + (o.armsFront ? arms : '') + front + holds;
  let tf = '';
  if (o.sink) tf += `translate(0 ${o.sink}) `;
  if (o.lean) tf += `rotate(${o.lean} 100 152) `;
  const sq = o.sq ?? 0;
  if (sq) tf += `translate(100 156) scale(${1 + sq} ${1 - sq}) translate(-100 -156)`;
  inner = g(inner, tf.trim());
  if (o.sink) inner = '<clipPath id="pcsink"><rect x="-40" y="-60" width="280" height="220"/></clipPath>' + g(inner, '', 'clip-path="url(#pcsink)"');

  const pot = rect(58, 148, 84, 12, o.rimCol ?? RIM, 3) + path('M64 160 H136 L128 184 H72 Z', o.potCol ?? POT) +
    line('M70 168 H130', '#9c4221', 2, 'opacity="0.6"');
  const all = (o.back ?? '') + inner + pot + (o.potOver ?? '') + (o.over ?? '');
  const [px, py] = o.pivot ?? [100, 184];
  let wt = `translate(${o.x ?? 0} ${o.y ?? 0})`;
  if (o.rot) wt += ` rotate(${o.rot} ${px} ${py})`;
  return g(all, wt);
}

// ---------- face pieces (Picot-sized wrappers around simple shapes) ----------

function eyesPair(x1, x2, y, type, o) {
  return eyesOne(x1, y, type, o) + eyesOne(x2, y, type, { ...o, mirror: true });
}

// One eye. Types: open | half | closed | happy | wide | squint | x | spiral | star | heart | dot | sad.
function eyesOne(x, y, type, o = {}) {
  const r = o.r ?? 7;
  const [lx, ly] = o.look ?? [0, 0];
  const side = o.mirror ? -1 : 1;
  switch (type) {
    case 'closed': return line(`M${x - r} ${y} q${r} ${r * 0.8} ${2 * r} 0`, DARK, r * 0.4);
    case 'happy': return line(`M${x - r} ${y + r * 0.3} q${r} ${-r * 1.3} ${2 * r} 0`, DARK, r * 0.4);
    case 'squint': return line(`M${x - r * 0.8 * side} ${y - r * 0.7} L${x + r * 0.6 * side} ${y} L${x - r * 0.8 * side} ${y + r * 0.7}`, DARK, r * 0.38);
    case 'x': return line(`M${x - r * 0.7} ${y - r * 0.7} L${x + r * 0.7} ${y + r * 0.7} M${x + r * 0.7} ${y - r * 0.7} L${x - r * 0.7} ${y + r * 0.7}`, DARK, r * 0.36);
    case 'heart': return heart(x, y, r * 1.6, '#e53e5f');
    case 'star': {
      let d = '';
      const rot = o.rot ?? 0;
      for (let i = 0; i < 10; i++) {
        const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
        const rr = i % 2 ? r * 0.6 : r * 1.4;
        d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr} `;
      }
      return path(d + 'Z', '#f6e05e');
    }
    case 'dot': return circle(x + lx, y + ly, r * 0.5, DARK);
    case 'spiral': {
      let d = '';
      const rot = (o.rot ?? 0) * side;
      for (let i = 0; i <= 24; i++) {
        const a = rot + (i / 24) * TAU * 2;
        const rr = (r * 1.1 * i) / 24;
        d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr} `;
      }
      return circle(x, y, r * 1.3, '#ffffff') + line(d, DARK, r * 0.2);
    }
    case 'wide': {
      const pr = r * (o.pupil ?? 0.55);
      return circle(x, y, r * 1.4, '#ffffff', `stroke="${DARK}" stroke-width="${r * 0.22}"`) + circle(x + lx, y + ly, pr, DARK) + circle(x + lx + pr * 0.35, y + ly - pr * 0.35, pr * 0.3, '#ffffff');
    }
    default: { // open, half, sad
      const blink = Math.min(1, Math.max(0, o.blink ?? 0));
      const sy = Math.max(0.08, 1 - blink);
      let s = `<g transform="translate(${x + lx} ${y + ly}) scale(1 ${sy})">${circle(0, 0, r, DARK)}${circle(r * 0.35, -r * 0.35, r * 0.32, '#ffffff')}</g>`;
      let lid = type === 'half' ? (o.lid ?? 0.5) : 0;
      if (lid > 0 && blink < 0.9) {
        const ly0 = y + ly - r - 0.5 + lid * r * 2;
        s += path(`M${x + lx - r - 1} ${y + ly - r - 2} H${x + lx + r + 1} V${ly0} H${x + lx - r - 1} Z`, o.skin ?? BODY) +
          line(`M${x + lx - r - 0.5} ${ly0} H${x + lx + r + 0.5}`, DARK, r * 0.3);
      }
      if (type === 'sad') s += line(`M${x - r * 1.1 * side} ${y - r * 1.5} L${x + r * 0.9 * side} ${y - r * 2.1}`, DARK, r * 0.32);
      return s;
    }
  }
}

// Brows: worried (inner ends up) | angry (inner ends down) | up | flat.
function browsPair(x1, x2, y, type, o = {}) {
  const r = o.r ?? 7;
  const yy = y - r * 1.75 - (o.lift ?? 0);
  const tilt = type === 'worried' ? -r * 0.5 : type === 'angry' ? r * 0.55 : 0;
  const up = type === 'up' ? -r * 0.4 : 0;
  return line(`M${x1 - r} ${yy - tilt * 0.5 + up} L${x1 + r} ${yy + tilt * 0.5 + up}`, DARK, r * 0.34) +
    line(`M${x2 + r} ${yy - tilt * 0.5 + up} L${x2 - r} ${yy + tilt * 0.5 + up}`, DARK, r * 0.34);
}

// Mouths: smile | grin | flat | frown | o | wavy | chatter | scream | yawn | tongue | smirk | chew | pout.
function mouthOf(x, y, w, type, o = {}) {
  const open = o.open ?? 1;
  switch (type) {
    case 'smile': return line(`M${x - w} ${y} q${w} ${w * 0.8} ${2 * w} 0`, DARK, w * 0.32);
    case 'grin': return path(`M${x - w * 1.1} ${y - 1} q${w * 1.1} ${w * 1.6 * open + 1} ${w * 2.2} 0 Z`, DARK) +
      op(ellipse(x, y + w * 0.55 * open, w * 0.5, w * 0.25 * open, '#e05570'), open > 0.3 ? 1 : 0);
    case 'flat': return line(`M${x - w * 0.8} ${y + 2} h${w * 1.6}`, DARK, w * 0.3);
    case 'frown': return line(`M${x - w} ${y + w * 0.6} q${w} ${-w * 0.9} ${2 * w} 0`, DARK, w * 0.32);
    case 'pout': return line(`M${x - w * 0.6} ${y + w * 0.45} q${w * 0.6} ${-w * 0.6} ${w * 1.2} 0`, DARK, w * 0.3);
    case 'smirk': return line(`M${x - w * 0.9} ${y + 2} q${w * 1.1} ${w * 0.4} ${w * 1.8} ${-w * 0.5}`, DARK, w * 0.3);
    case 'o': return ellipse(x, y + 2, w * 0.4 * (0.6 + 0.4 * open), w * 0.55 * open + 1, DARK);
    case 'wavy': {
      const k = o.k ?? 0;
      let d = `M${x - w} ${y + 2}`;
      for (let i = 1; i <= 8; i++) d += ` L${x - w + (i * w) / 4} ${y + 2 + Math.sin(i * 1.6 + k) * w * 0.22}`;
      return line(d, DARK, w * 0.28);
    }
    case 'chatter': {
      const h = w * 0.55 * (0.5 + 0.5 * open);
      let d = `M${x - w} ${y + 2}`;
      for (let i = 1; i <= 6; i++) d += ` L${x - w + (i * w) / 3} ${y + 2 + (i % 2 ? h * 0.35 : -h * 0.35)}`;
      return rect(x - w * 1.05, y + 2 - h * 0.6, w * 2.1, h * 1.2, '#ffffff', h * 0.3, `stroke="${DARK}" stroke-width="${w * 0.2}"`) + line(d, DARK, w * 0.14);
    }
    case 'scream': return ellipse(x, y + w * 0.4, w * 0.6, w * 0.85 * open, DARK) + ellipse(x, y + w * 0.4 + w * 0.45 * open, w * 0.38, w * 0.3 * open, '#e05570');
    case 'yawn': return ellipse(x, y + w * 0.3 * open, w * (0.45 + 0.35 * open), w * (0.15 + 1.0 * open), DARK) +
      op(ellipse(x, y + w * 1.05 * open, w * 0.4 * open, w * 0.25 * open, '#e05570'), open > 0.25 ? 1 : 0);
    case 'tongue': return line(`M${x - w} ${y} q${w} ${w * 0.8} ${2 * w} 0`, DARK, w * 0.32) + path(`M${x - w * 0.3} ${y + w * 0.38} q${w * 0.3} ${w * 0.9 * open} ${w * 0.6} 0 Z`, '#e05570');
    case 'chew': return ellipse(x, y + 2, w * 0.5, w * 0.35 * open + 1.2, DARK);
    default: return '';
  }
}

// ---------- props only Picot uses ----------

function washer(x, y, p, spin = 0) { // bottom-left corner
  let drum = '';
  if (spin) for (let i = 0; i < 3; i++) { const a = p * TAU * spin + (i * TAU) / 3; drum += line(`M${x + 23} ${y - 24} l${Math.cos(a) * 9} ${Math.sin(a) * 9}`, '#bee3f8', 2); }
  return rect(x, y - 56, 46, 56, '#e2e8f0', 4) + rect(x, y - 56, 46, 11, '#cbd5e0', 4) +
    circle(x + 23, y - 24, 16, '#a0aec0') + circle(x + 23, y - 24, 12.5, '#2c5282') + drum + ellipse(x + 23, y - 18, 9, 4, '#90cdf4', 'opacity="0.5"');
}

function maraca(x, y, rot) { // handle end at (x, y)
  return g(line('M0 0 V-12', '#975a16', 3) + ellipse(0, -18, 7, 9, '#e53e3e') + path('M-7 -18 Q0 -14 7 -18', 'none', 'stroke="#f6e05e" stroke-width="2.4"') +
    circle(-2, -21, 1.4, '#ffffff', 'opacity="0.6"'), `translate(${x} ${y}) rotate(${rot})`);
}

function taco(x, y, s = 1, bite = 0) { // centre (x, y)
  const shell = path(`M${-14 * s} ${4 * s} A${14 * s} ${14 * s} 0 0 1 ${14 * s} ${4 * s} Z`, '#f6c945');
  let bites = '';
  for (let i = 0; i < bite; i++) bites += circle(-11 * s + i * 5 * s, -6 * s, 4 * s, BG);
  return g(path(`M${-13 * s} ${2 * s} q${6 * s} ${-12 * s} ${13 * s} ${-10 * s} q${8 * s} ${-2 * s} ${13 * s} ${10 * s} Z`, '#68d391') +
    circle(-4 * s, -4 * s, 2.5 * s, '#e53e3e') + circle(5 * s, -5 * s, 2.5 * s, '#e53e3e') + shell + bites, `translate(${x} ${y})`);
}

function lamp(x, on = 1) { // ceiling lamp at x, cone of light down
  return op(path(`M${x - 12} 22 L${x - 70} 200 H${x + 70} L${x + 12} 22 Z`, '#fefcbf', 'opacity="0.12"'), on) +
    line(`M${x} -2 V12`, '#4a5568', 2) + path(`M${x - 14} 24 Q${x} 6 ${x + 14} 24 Z`, '#ecc94b') + op(ellipse(x, 24, 6, 2.5, '#fffff0'), on);
}

function stairs(x, y) { // bottom-left of the steps going up to the left
  let s = '';
  for (let i = 0; i < 5; i++) s += rect(x - i * 14, y - (i + 1) * 14, 14 + i * 14, 14, i % 2 ? '#6b4f3a' : '#7b5a42');
  return s;
}

function tv(x, y, p) { // bottom-left corner
  const sc = ['#63b3ed', '#9f7aea', '#f6ad55', '#68d391'][step(p, 4)];
  return rect(x, y - 64, 54, 40, '#2d3748', 4) + rect(x + 4, y - 60, 46, 32, sc, 2) + line(`M${x + 14} ${y - 24} l-6 24 M${x + 40} ${y - 24} l6 24`, '#2d3748', 3);
}

function photo(x, y, s = 1) { // framed photo of the house, centre (x, y)
  return rect(x - 14 * s, y - 12 * s, 28 * s, 24 * s, '#975a16', 2 * s) + rect(x - 11 * s, y - 9 * s, 22 * s, 18 * s, '#bee3f8') +
    path(`M${x - 7 * s} ${y + 1 * s} L${x} ${y - 6 * s} L${x + 7 * s} ${y + 1 * s} Z`, '#c05621') + rect(x - 5 * s, y + 1 * s, 10 * s, 7 * s, '#fbd38d') +
    rect(x - 1.5 * s, y + 3 * s, 3 * s, 5 * s, '#7b341e') + rect(x - 11 * s, y + 7 * s, 22 * s, 2 * s, '#68d391');
}

function tumbleweed(x, y, r, rot) {
  let d = '';
  for (let i = 0; i < 7; i++) {
    const a = rot + (i * TAU) / 7;
    d += `M${x + Math.cos(a) * r} ${y + Math.sin(a) * r} Q${x + Math.cos(a + 2) * r * 0.3} ${y + Math.sin(a + 2) * r * 0.3} ${x + Math.cos(a + 2.6) * r} ${y + Math.sin(a + 2.6) * r} `;
  }
  return circle(x, y, r, 'none', 'stroke="#b7791f" stroke-width="1.6"') + line(d, '#d69e2e', 1.4);
}

function smokeDetector(x, y, on) {
  return rect(x - 14, y - 4, 28, 8, '#e2e8f0', 3) + circle(x, y + 4, 3, on ? '#f56565' : '#742a2a') +
    op(circle(x, y + 4, 10, '#f56565', 'opacity="0.35"'), on ? 1 : 0);
}

function battery(x, y, on) {
  return rect(x - 15, y - 8, 30, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2.5"') + rect(x + 15, y - 4, 4, 8, '#e2e8f0', 1.5) +
    (on ? rect(x - 12, y - 5, 6, 10, '#f56565', 1.5) : '');
}

function bell(x, y, rot) { // pivot at (x, y)
  return g(path('M-12 18 Q-12 0 0 0 Q12 0 12 18 L15 22 H-15 Z', '#f6c945') + circle(0, 24, 3.5, '#d69e2e') + circle(0, -2, 3, '#d69e2e'), `translate(${x} ${y}) rotate(${rot})`);
}

function phone(x, y, badge) { // bottom centre
  return rect(x - 12, y - 40, 24, 40, '#2d3748', 5) + rect(x - 9, y - 36, 18, 28, '#4a5568', 2) +
    op(circle(x + 11, y - 39, 6, '#e53e3e') + line(`M${x + 10} ${y - 41.5} l1.5 -1.5 v6`, '#ffffff', 1.5), badge);
}

function dnd(x, y, rot) { // door hanger hooked at (x, y)
  return g(line('M0 0 V8', '#e2e8f0', 1.5) + rect(-11, 8, 22, 30, '#9f7aea', 4) + circle(0, 16, 4, '#2d3748') +
    path('M-4 26 a5 5 0 1 0 8 -4 a4 4 0 1 1 -8 4 Z', '#fefcbf') + line('M-6 33 h12', '#fefcbf', 1.6), `translate(${x} ${y}) rotate(${rot})`);
}

function wrench(x, y, rot) { // grip at (x, y)
  return g(rect(-2.5, -20, 5, 24, '#cbd5e0', 2) + path('M-7 -26 a7 7 0 1 0 14 0 l-3 0 l0 5 l-8 0 l0 -5 Z', '#cbd5e0'), `translate(${x} ${y}) rotate(${rot})`);
}

function mitten(x, y, col = '#e53e3e') {
  return ellipse(x, y + 2, 8, 9, col) + ellipse(x - 7, y + 3, 3.5, 4.5, col) + rect(x - 8, y + 8, 16, 4, '#f7fafc', 2);
}

function lemonade(x, y) { // bottom centre
  return path(`M${x - 7} ${y - 20} h14 l-2 20 h-10 Z`, '#fefcbf', 'opacity="0.9"') + rect(x - 6, y - 14, 12, 12, '#f6e05e', 1, 'opacity="0.8"') +
    line(`M${x + 2} ${y - 18} l5 -12 h4`, '#f56565', 1.8) + circle(x - 6, y - 20, 4, '#9ae6b4');
}

function paperFan(x, y, rot) { // grip at (x, y)
  let d = '';
  for (let i = 0; i <= 6; i++) { const a = -2.4 + i * 0.27; d += `M0 0 L${Math.cos(a) * 20} ${Math.sin(a) * 20} `; }
  return g(path('M0 0 L-14.7 -13.6 A20 20 0 0 1 9.9 -17.4 Z', '#feb2b2') + line(d, '#c53030', 1), `translate(${x} ${y}) rotate(${rot})`);
}

function sombrero(x, y, s = 1, rot = 0) { // brim centre (x, y)
  return g(ellipse(0, 0, 44 * s, 9 * s, '#d69e2e') + path(`M${-18 * s} ${-2 * s} Q${-16 * s} ${-30 * s} 0 ${-32 * s} Q${16 * s} ${-30 * s} ${18 * s} ${-2 * s} Z`, '#ecc94b') +
    rect(-18 * s, -9 * s, 36 * s, 6 * s, '#e53e3e', 2 * s) + path(`M${-44 * s} 0 Q0 ${14 * s} ${44 * s} 0`, 'none', `stroke="#b7791f" stroke-width="${2 * s}"`),
  `translate(${x} ${y}) rotate(${rot})`);
}

function nightcap(x, y, swing = 0) { // brim centre
  const tx = x - 30 + swing * 4;
  return path(`M${x - 30} ${y} Q${x - 26} ${y - 34} ${x + 2} ${y - 36} Q${tx + 10} ${y - 32} ${tx} ${y + 6} Q${x - 10} ${y - 18} ${x + 30} ${y} Z`, '#5a67d8') +
    rect(x - 32, y - 5, 64, 10, '#e2e8f0', 5) + circle(tx, y + 8, 6, '#e2e8f0');
}

function lizard(x, y, flick) { // on the pot rim, head to the left
  return path(`M${x} ${y} q8 -5 18 0 q10 3 14 ${-4 + flick * 6} q-10 ${8 - flick * 4} -16 6 q-10 2 -16 -2 Z`, '#b7791f') +
    ellipse(x - 4, y - 1, 6, 3.5, '#b7791f') + circle(x - 6, y - 2, 1, DARK) + line(`M${x + 4} ${y + 2} l-2 4 M${x + 12} ${y + 2} l2 4`, '#975a16', 1.6);
}

function mesa(x, y, w, h, col) {
  return path(`M${x - w} ${y} L${x - w * 0.7} ${y - h} H${x + w * 0.6} L${x + w} ${y} Z`, col);
}

function sparkler(x, y, p) { // stick held at (x, y), sparks at the top
  const tx = x + 10;
  const ty = y - 22;
  let sp = '';
  for (let i = 0; i < 9; i++) {
    const u = fract(p * 4 + rnd(i, 3));
    const a = rnd(i, 8) * TAU;
    sp += op(line(`M${tx + Math.cos(a) * u * 6} ${ty + Math.sin(a) * u * 6} l${Math.cos(a) * 4} ${Math.sin(a) * 4}`, i % 2 ? '#fefcbf' : '#f6ad55', 1.4), 1 - u);
  }
  return line(`M${x} ${y} L${tx} ${ty}`, '#a0aec0', 2) + circle(tx, ty, 2.5, '#fffff0') + sp;
}

function balloon(x, y, r, col = '#f56565') { // centre
  return ellipse(x, y, r * 0.85, r, col) + path(`M${x - 2} ${y + r} h4 l-2 3 Z`, col) + ellipse(x - r * 0.3, y - r * 0.35, r * 0.18, r * 0.28, '#ffffff', 'opacity="0.5"');
}

function stringLights(top, p) { // a garland across the body
  let s = line(`M70 ${top + 50} Q100 ${top + 70} 130 ${top + 36}`, '#2d3748', 1.4);
  const cols = ['#f56565', '#f6e05e', '#4299e1', '#48bb78', '#ed64a6'];
  for (let i = 0; i < 5; i++) {
    const u = (i + 0.5) / 5;
    const bx = lerp(70, 130, u);
    const by = (1 - u) * (1 - u) * (top + 50) + 2 * u * (1 - u) * (top + 70) + u * u * (top + 36);
    const on = 0.5 + 0.5 * wave(p, 3, i / 5);
    s += circle(bx, by + 3, 3, cols[i]) + op(circle(bx, by + 3, 6, cols[i], 'opacity="0.35"'), on);
  }
  return s;
}

function hazardBand() {
  let s = '<clipPath id="pchz"><path d="M66 164 H134 L132 172 H68 Z"/></clipPath>';
  let d = '';
  for (let i = 0; i < 10; i++) d += `M${62 + i * 8} 174 l8 -12 h4 l-8 12 Z `;
  return s + g(path('M66 164 H134 L132 172 H68 Z', '#f6c945') + path(d, DARK), '', 'clip-path="url(#pchz)"');
}

function bird(x, y, s, f) {
  return line(`M${x - 7 * s} ${y - 2 * s * f} Q${x - 3 * s} ${y - 3 * s * f} ${x} ${y} Q${x + 3 * s} ${y - 3 * s * f} ${x + 7 * s} ${y - 2 * s * f}`, '#2d3748', 1.6);
}

// ---------- the 40 moods ----------

const moods = {
  // Cold: the garage is open. Picot turns frosty blue-green, rattles in its pot, arms hugged in,
  // frost beads on every spine tip, icicles under the rim, teeth chattering, breath puffs, snow.
  shiver: mood(3, (p) => {
    const jx = 1.8 * wave(p, 30);
    const u = fract(p * 2);
    let ice = '';
    for (let i = 0; i < 6; i++) ice += path(`M${66 + i * 13} 160 l2.5 ${5 + (i % 3) * 3} l2.5 ${-5 - (i % 3) * 3} Z`, '#ebf8ff');
    return shadow() + picot({ x: jx, col: '#7cc4a4', armCol: '#68ad90', ribCol: '#5f9f84', armL: -20 + 2 * wave(p, 24), armR: -20 - 2 * wave(p, 24), spines: 0.9,
      tips: (x, y) => circle(x, y, 1.6, '#ebf8ff'), bloom: 0, petals: { col: '#bee3f8' }, eyes: ['open', { look: [0, 1] }], brows: ['worried'],
      mouth: ['chatter', { open: 0.5 + 0.5 * wave(p, 12) }], potOver: ice,
      over: op(puff(118 + u * 18, 126 - u * 10, 3 + u * 4, '#e2f0fb'), Math.sin(Math.PI * u) * 0.7) }) +
      snow(p, { n: 14, seed: 141, area: { x0: 10, x1: 195 } });
  }),

  // Sick: yellowing, an ice pack tied on its head, thermometer in the mouth, sagging to one side;
  // a big sneeze makes the pot jump and puffs out a cloud of yellow pollen.
  sick: mood(3, (p) => {
    const sn = bump(p, 0.6, 0.7);
    const pre = bump(p, 0.45, 0.6);
    const u = seg(p, 0.6, 0.9);
    let pollen = '';
    if (u > 0 && u < 1) for (let i = 0; i < 12; i++) { const a = -2.6 + (i / 11) * 2.2; pollen += circle(100 + Math.cos(a) * u * 50, 124 + Math.sin(a) * u * 34 + u * u * 20, 2.2, POLLEN); }
    return shadow() + picot({ y: -12 * sn, col: '#9bbf5c', armCol: '#86a84e', ribCol: '#7d9c47', lean: -8 + 2 * wave(p, 1) + 6 * pre, droop: 35, armL: 40, armR: 55 + 5 * wave(p, 1),
      bloom: 0, petals: { col: '#d6bcc8' }, eyes: sn > 0.1 ? ['closed'] : ['half', { lid: 0.55 + 0.3 * pre }], brows: ['worried'],
      mouth: sn > 0.1 ? ['scream', { open: 0.8 }] : ['flat'],
      hat: (ty) => rect(84, ty - 4, 32, 10, '#90cdf4', 4) + line(`M84 ${ty + 6} Q100 ${ty + 16} 116 ${ty + 6}`, '#e2e8f0', 2),
      front: sn > 0.1 ? '' : g(thermometer(0, 0, 0.45, 0.85), 'translate(110 128) rotate(62)'),
      over: op(pollen, 1 - u) + rect(118, 134, 16, 5, '#fefcbf', 2, 'transform="rotate(-30 126 136)"') + rect(118, 134, 16, 5, '#fefcbf', 2, 'transform="rotate(30 126 136)"') });
  }),

  // Panic: smoke! Every spine shoots out full length, the pot hops frantically left and right,
  // arms flailing, screaming under the flashing smoke detector while smoke rolls in.
  panic: mood(2, (p) => {
    const x = 26 * wave(p, 2);
    const y = -12 * hop(p, 6);
    let smoke = '';
    for (let i = 0; i < 4; i++) { const u = fract(p * 2 + i / 4); smoke += op(puff(20 + i * 50 + u * 10, 34 - u * 10, 8 + u * 6, '#718096'), Math.sin(Math.PI * u) * 0.6); }
    return smokeDetector(100, 6, step(p, 8) % 2 === 0) + smoke + shadow(100 + x, 40 + y * 0.5) +
      picot({ x, y, rot: 8 * wave(p, 6), spines: 2.4, armL: -25 + 35 * wave(p, 8), armR: -25 - 35 * wave(p, 8), bloom: 0,
        eyes: ['wide', { look: [2 * wave(p, 4), -1] }], brows: ['worried', { lift: 2 }], mouth: ['scream', { open: 0.8 + 0.2 * wave(p, 8) }] }) +
      burst(100 + x, 110 + y, 76, 86, 10, '#fc8181', 2, p * TAU);
  }),

  // Tired: the battery is low. Its arms sink lower and lower, spines go limp, lids close and the
  // body leans forward... then it snaps upright with a start and everything springs back.
  tired: mood(4, (p) => {
    const d = ease(seg(p, 0.05, 0.75)) * (1 - ease(seg(p, 0.8, 0.86)));
    const jolt = bump(p, 0.79, 0.92);
    return battery(160, 30, step(p, 6) % 2 === 0) + shadow() +
      picot({ y: 6 * d - 6 * jolt, lean: 14 * d, armL: 100 * d - 20 * jolt, armR: 100 * d - 20 * jolt, droop: 55 * d, spines: 1 + 0.6 * jolt,
        bloom: 0, eyes: jolt > 0.2 ? ['wide'] : ['half', { lid: 0.25 + 0.7 * d }], mouth: jolt > 0.2 ? ['o'] : d > 0.7 ? ['o', { open: 0.3 }] : ['flat'] }) +
      op(glyphBang(150, 58, 18, '#f6e05e'), jolt);
  }),

  // Impatient: the washing machine is done and nobody empties it. Side-eye at the machine, an arm
  // drumming the pot rim, the pot tapping on its edge, clock spinning, a huff.
  impatient: mood(3, (p) => {
    const tap = hop(p, 6);
    const hf = seg(p, 0.5, 0.75);
    return washer(6, 186, p) + op(circle(43, 136, 2.5, '#48bb78'), step(p, 6) % 2 ? 1 : 0.3) + hourglassClock(160, 40, 13, fract(p * 2)) + shadow(106) +
      picot({ x: 6, rot: -4 * tap, pivot: [128, 184], armL: 0, armR: 118 - 22 * tap, eyes: ['half', { lid: 0.35, look: [-3, 0] }], brows: ['angry'], mouth: ['pout'],
        over: op(line('M152 150 l8 -4 M154 158 h9', '#e2e8f0', 1.8), tap < 0.2 ? 1 : 0) + op(puff(96 - hf * 16, 132 + hf * 4, 3 + hf * 4, '#e2e8f0'), Math.sin(Math.PI * hf) * 0.8) });
  }),

  // Dance: the washing machine is spinning; Picot does a desert maraca dance, the pot swivelling
  // on its base, both maracas shaking, the flower open and bobbing, notes in the air.
  dance: mood(2, (p) => {
    const sh = wave(p, 8);
    let notes = '';
    for (let i = 0; i < 3; i++) { const u = fract(p + i / 3); notes += op(note(20 + i * 22 + 6 * wave(u, 1), 150 - u * 110, 9, ['#f6e05e', '#f687b3', '#90cdf4'][i]), Math.sin(Math.PI * u)); }
    return washer(146, 186, p, 6) + notes + shadow() +
      picot({ rot: 9 * wave(p, 2), y: -5 * hop(p, 4), lean: 5 * wave(p, 4), armL: -10 + 20 * wave(p, 4), armR: -10 - 20 * wave(p, 4), bloom: 1, petals: { rot: p * TAU },
        holdL: (x, y) => maraca(x, y + 4, -20 + 25 * sh), holdR: (x, y) => maraca(x, y + 4, 20 - 25 * sh),
        eyes: ['happy'], mouth: ['grin', { open: 0.7 }] });
  }),

  // Soaked: hot-water anomaly; a shower pours straight into Picot's pot. Grumpy and dripping,
  // the pot overflows down its sides, steam rises, and a shiver of annoyance shakes it off.
  soaked: mood(3, (p) => {
    const sh = bump(p, 0.7, 0.85);
    let pour = '';
    for (let i = 0; i < 9; i++) { const u = fract(p * 3 + rnd(i, 7)); pour += line(`M${72 + i * 7} ${22 + u * 120} v8`, '#90cdf4', 1.8); }
    let over = '';
    for (let i = 0; i < 4; i++) { const u = fract(p * 2 + i / 4); over += drop(i < 2 ? 60 : 138, 158 + u * 26, 5, '#90cdf4'); }
    return line('M100 -2 V10', '#a0aec0', 4) + path('M84 16 Q100 4 116 16 Z', '#a0aec0') + pour + shadow() +
      picot({ x: 2.5 * wave(p, 30) * sh, col: '#3d9f6a', armCol: '#2f8a5a', droop: 40, tips: (x, y, i) => (i % 3 === 0 ? drop(x, y, 4, '#90cdf4') : ''), bloom: 0,
        eyes: ['half', { lid: 0.55 }], brows: ['angry'], mouth: ['flat'], potOver: rect(60, 146, 80, 4, '#90cdf4', 2) + over }) +
      steam(p, 46, 120, { n: 2 }) + steam(p, 156, 118, { n: 2 });
  }),

  // Sweaty: upstairs is hot. A cactus should love it, and Picot pretends to: half-closed eyes,
  // fanning itself slowly, but the thermometer is maxed out and one big drop slides down its body.
  sweaty: mood(3, (p) => {
    const u = fract(p);
    let haze = '';
    for (let i = 0; i < 3; i++) haze += op(mouthOf(40 + i * 60, 34 + i * 8, 10, 'wavy', { k: p * TAU * 2 + i }), 0.5);
    return sun(28, 28, 14, (p * TAU) / 10) + haze + g(thermometer(0, 0, 1, 0.9 + 0.1 * wave(p, 3)), 'translate(176 150)') + shadow() +
      picot({ armL: 10, armR: 20 + 10 * wave(p, 3), bloom: 0.5, eyes: ['half', { lid: 0.55 }], mouth: ['wavy', { k: p * TAU }], blush: 0.5,
        holdR: (x, y) => paperFan(x, y + 4, 20 * wave(p, 3)),
        front: op(drop(90, 66 + u * 70, 7, '#90cdf4'), u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15) });
  }),

  // Snack: the kitchen light at night. Picot sneaks a taco, bringing it to its mouth twice with
  // crunchy bites and crumbs, glancing left and right guiltily between bites.
  snack: mood(3, (p) => {
    const k = fract(p * 2);
    const near = hold(k, 0.15, 0.35, 0.6, 0.8);
    const rest = 30;
    const target = aim(-1, 114, 130);
    const a = lerp(rest, target, near);
    const bites = step(p, 2) + (k > 0.5 ? 1 : 0);
    const chew = near > 0.8 ? 0.5 + 0.5 * wave(p, 12) : 0.2;
    let crumbs = '';
    for (let i = 0; i < 3; i++) { const u = seg(k, 0.4 + i * 0.05, 0.75 + i * 0.05); crumbs += op(rect(104 + i * 6, 130 + u * 54, 2.5, 2.5, '#f6c945'), u > 0 && u < 1 ? 1 : 0); }
    return veil('#000000', 0.25) + lamp(100) + shadow() +
      picot({ armL: 10, armR: a, holdR: (x, y) => taco(x - 4, y + 4, 0.8, bites),
        eyes: ['open', { look: [near > 0.5 ? 0 : 3 * wave(p, 2), 0] }], brows: near > 0.5 ? ['up'] : ['worried'], mouth: ['chew', { open: chew }], over: crumbs });
  }),

  // Out of breath: one stair climb too many. Slumped and leaning, arms hanging, the whole body
  // heaving, tongue out, spines quivering with each gasp, puffs of breath.
  out_of_breath: mood(3, (p) => {
    const u = fract(p * 3);
    return stairs(40, 186) + shadow(110) +
      picot({ x: 10, sq: 0.05 * wave(p, 3), lean: 12, armL: 85 + 6 * wave(p, 3), armR: 90 + 6 * wave(p, 3), spines: 1 + 0.15 * wave(p, 9), droop: 20,
        eyes: ['closed'], brows: ['worried'], mouth: ['tongue', { open: 0.6 + 0.4 * wave(p, 3) }], blush: 0.5,
        over: op(puff(134 + u * 22, 136 - u * 8, 3 + u * 4, '#e2e8f0'), Math.sin(Math.PI * u) * 0.8) });
  }),

  // Popcorn: TV scene on. Eyes glued to the screen, bucket in one arm, the other arm going to the
  // mouth; stray kernels land and stick on its spines until a shake drops them all.
  popcorn: mood(3, (p) => {
    const k = fract(p * 3);
    const near = hold(k, 0.1, 0.35, 0.55, 0.85);
    const fill = seg(p, 0.05, 0.8);
    const shake = bump(p, 0.83, 0.97);
    const drp = seg(p, 0.85, 0.97);
    return tv(4, 186, p) + op(path('M58 130 L100 60 V200 Z', ['#63b3ed', '#9f7aea', '#f6ad55', '#68d391'][step(p, 4)], 'opacity="0.08"'), 1) + shadow(110) +
      picot({ x: 12 + 3 * wave(p, 20) * shake, armL: 105, armR: lerp(40, aim(-1, 112, 124), near), armsFront: true,
        holdL: (x, y) => popcornBucket(x + 6, y + 30, 0.6), holdR: (x, y) => op(kernel(x - 2, y + 2, 0.8), near),
        tips: (x, y, i) => (rnd(i, 5) < 0.6 * fill * (1 - drp) ? kernel(x, y + drp * 30, 0.5) : ''),
        eyes: ['open', { look: [-3, 0] }], mouth: near > 0.8 ? ['chew', { open: 0.5 + 0.5 * wave(p, 15) }] : ['o', { open: 0.4 }] });
  }),

  // Homesick: holiday mode, the house is empty. Picot holds a little photo of the house, leans in,
  // a tear slides down, a long sigh; sand drifts across the floor.
  homesick: mood(4, (p) => {
    const sigh = bump(p, 0.55, 0.85);
    const tu = fract(p * 2);
    let sand = '';
    for (let i = 0; i < 4; i++) { const u = fract(p + i / 4); sand += op(line(`M${u * 220 - 20} ${170 + i * 6} h14`, '#d69e2e', 1.4), Math.sin(Math.PI * u) * 0.5); }
    return sand + shadow() +
      picot({ y: 4 * sigh, lean: 6, droop: 20 + 15 * sigh, armL: 20, armR: aim(-1, 166, 134), bloom: 0, holdR: (x, y) => photo(x - 2, y - 8, 0.9),
        eyes: ['open', { look: [3, 2] }], brows: ['worried'], mouth: ['frown'],
        front: op(drop(84, 106 + tu * 26, 5, '#90cdf4'), Math.sin(Math.PI * tu)),
        over: op(puff(80 - sigh * 20, 130, 3 + sigh * 5, '#e2e8f0'), sigh * 0.8) });
  }),

  // Swimsuit: the pool is warm. The pot floats in a swim ring, bobbing on the waves, both arms
  // paddling like oars with splashes, goggles pushed up on the flower.
  swimsuit: mood(3, (p) => {
    let waves = '';
    for (let i = 0; i < 2; i++) {
      let d = `M-10 ${170 + i * 14}`;
      for (let j = 0; j <= 11; j++) d += ` Q${j * 20} ${164 + i * 14 + 6 * wave(p, 1, j * 0.25 + i * 0.3)} ${j * 20 + 10} ${170 + i * 14}`;
      waves += path(d + ' V210 H-10 Z', i ? '#2b6cb0' : '#3182ce', i ? '' : 'opacity="0.85"');
    }
    const y = 4 * wave(p, 1);
    const sp = (x, y0, a) => op(burst(x, y0, 4, 9, 5, '#bee3f8', 1.6), a > 95 ? 1 : 0);
    const aL = 75 + 30 * wave(p, 2);
    const aR = 75 + 30 * wave(p, 2, 0.5);
    return sun(170, 26, 12, p * TAU / 6) + picot({ y: y - 2, rot: 5 * wave(p, 1, 0.25), armL: aL, armR: aR, bloom: 0.7,
      holdL: (x, yy) => sp(x, yy, aL), holdR: (x, yy) => sp(x, yy, aR),
      hat: (ty) => line(`M80 ${ty + 10} Q100 ${ty + 2} 120 ${ty + 10}`, '#2d3748', 2) + circle(91, ty + 8, 5, '#63b3ed', 'stroke="#2d3748" stroke-width="2"') + circle(109, ty + 8, 5, '#63b3ed', 'stroke="#2d3748" stroke-width="2"'),
      eyes: ['happy'], mouth: ['smile'], potOver: swimRing(100, 166, 0.9) }) + waves;
  }),

  // Penguin: pool frost protection on. Frosty spines, Picot tips over onto its front and belly-slides
  // across the ice, off one side and back in from the other, then stands up again.
  penguin: mood(4, (p) => {
    const tilt = ease(seg(p, 0, 0.12)) * (1 - ease(seg(p, 0.8, 0.92)));
    const u = seg(p, 0.12, 0.8);
    const raw = 440 * (1 - (1 - u) * (1 - u));
    const x = raw <= 220 ? raw : raw - 440;
    let spray = '';
    if (u > 0 && u < 1) for (let i = 0; i < 5; i++) { const v = fract(p * 8 + i / 5); spray += op(circle(100 + x - 20 - v * 30, 182 - v * 10 * (1 + i % 2), 2, '#ebf8ff'), 1 - v); }
    // Fully off-screen during the wrap: draw nothing (resvg dislikes empty clipped groups).
    const away = Math.abs(x) > 175;
    return rect(-10, 180, 220, 30, '#bee3f8') + line('M20 190 h40 M120 196 h50', '#ffffff', 2, 'opacity="0.7"') + (away ? '' : spray + shadow(100 + x, 40 + 30 * tilt, 0.3) +
      picot({ x, rot: 78 * tilt, armL: 60 + 70 * tilt, armR: 60 - 30 * tilt, tips: (tx, ty) => circle(tx, ty, 1.5, '#ebf8ff'), bloom: 0,
        eyes: tilt > 0.5 ? ['happy'] : ['open'], mouth: tilt > 0.5 ? ['grin', { open: 0.6 }] : ['flat'] })) +
      snow(p, { n: 10, seed: 144, area: { x0: 10, x1: 190, y1: 175 } });
  }),

  // Nauseous: pool pH out of range. Olive green, swaying in slow circles, spiral eyes, the flower
  // spinning like a dizzy propeller, cheeks puffing at each gulp, bubbles rising.
  nauseous: mood(3, (p) => {
    const gulp = bump(p, 0.4, 0.55) + bump(p, 0.8, 0.95);
    let bub = '';
    for (let i = 0; i < 5; i++) { const u = fract(p + rnd(i, 15)); bub += op(circle(30 + rnd(i, 16) * 140, 180 - u * 150, 2 + rnd(i, 17) * 3, 'none', 'stroke="#9ae6b4" stroke-width="1.4"'), Math.sin(Math.PI * u)); }
    return bub + shadow(100 + 6 * cwave(p, 1)) +
      picot({ x: 6 * cwave(p, 1), lean: 10 * wave(p, 1), col: '#8fb34c', armCol: '#7a9c3f', ribCol: '#6f8f38', armL: 20 + 10 * wave(p, 1), armR: 20 - 10 * wave(p, 1),
        bloom: 0.8, petals: { rot: p * TAU * 3, col: '#d6bcc8', col2: '#e9d8df' }, eyes: ['spiral', { rot: p * TAU * 2 }], mouth: ['wavy', { k: p * TAU * 2 }],
        front: op(circle(80, 120, 7, '#9ae6b4') + circle(120, 120, 7, '#9ae6b4'), Math.min(1, gulp)) });
  }),

  // Worried: pool pump error. Eyes darting from side to side, arms fidgeting, a nervous sweat drop,
  // and from sheer stress one spine pops off and falls to the floor. Warning sign blinking.
  worried: mood(3, (p) => {
    const u = seg(p, 0.3, 0.6);
    const fallen = u >= 1;
    const sx = 140 + u * 18;
    const sy = 140 + u * u * 44;
    const loose = op(line(`M${sx} ${sy} l${5 * Math.cos(u * 6)} ${5 * Math.sin(u * 6)}`, SPINE, 1.8), fallen ? 1 - seg(p, 0.85, 1) : u > 0 ? 1 : 0);
    return op(warning(166, 36, 1), step(p, 6) % 2 ? 1 : 0.4) + shadow() +
      picot({ x: 0.8 * wave(p, 20), armL: 10 * wave(p, 6), armR: 10 * wave(p, 6, 0.5), eyes: ['open', { look: [step(p, 4) % 2 ? 3 : -3, 0] }], brows: ['worried'],
        mouth: ['wavy', { k: p * TAU * 2 }], front: op(drop(128, 76 + 6 * fract(p * 2), 6, '#90cdf4'), 0.9) }) + (u > 0 ? loose : '');
  }),

  // Curious: someone in the street. Picot stretches up tall like a periscope, one arm shading its
  // eyes, leaning to look; a question mark pops up, then it shrinks back down.
  curious: mood(3, (p) => {
    const s = hold(p, 0.08, 0.32, 0.72, 0.94);
    const q = bump(p, 0.35, 0.72);
    return shadow() + picot({ ext: 30 * s, lean: -8 * s, armL: 10, armR: aim(-1, 112, 88 - 18 * s, 30 * s) * s,
      eyes: ['open', { look: [-3 * s, -1 * s], blink: bump(p, 0.02, 0.06) }], brows: s > 0.5 ? ['up'] : null, mouth: ['o', { open: 0.3 + 0.3 * s }], bloom: 0.2 }) +
      op(glyphQuestion(48, 40 - 6 * q, 22 * (0.6 + 0.4 * q), '#f6e05e'), Math.min(1, q * 2));
  }),

  // Excited: the doorbell! Big jumps of the whole pot, squash on landing, the flower bursting open
  // at the top of each jump, arms up, star eyes, the bell swinging and ringing.
  excited: mood(2, (p) => {
    const h = hop(p, 2);
    const land = Math.max(0, 1 - h * 5);
    return bell(30, 14, 25 * wave(p, 4)) + op(burst(30, 32, 20, 28, 6, '#f6e05e', 2), 0.5 + 0.5 * wave(p, 8)) + shadow(100, 40 - 12 * h) +
      picot({ y: -30 * h, sq: 0.08 * land - 0.04 * h, armL: -30 * h + 10, armR: -30 * h + 10, spines: 1 + 0.5 * h, bloom: 0.2 + 0.8 * h,
        eyes: ['star', { rot: p * TAU }], mouth: ['grin', { open: 0.5 + 0.5 * h }] }) +
      twinkles(p, { n: 5, seed: 148, area: { x0: 30, x1: 190, y0: 20, y1: 110 }, size: 6 });
  }),

  // Sad: a missed call. Arms hanging to the ground, spines drooping, a tear stream; one petal
  // detaches from the wilting flower and drifts down slowly. The phone badge blinks nearby.
  sad: mood(4, (p) => {
    const u = seg(p, 0.15, 0.85);
    const back = seg(p, 0.88, 1);
    const tu = fract(p * 2);
    const pf = u > 0 && u < 1 ? petal(100 + 28 * Math.sin(u * 7), 56 + u * 124, u * 300, PETAL) : '';
    return phone(168, 186, 0.6 + 0.4 * wave(p, 2)) + shadow() +
      picot({ y: 4, lean: 6, armL: 100, armR: 100, droop: 45, bloom: 0.5,
        petals: { rot: 0.3, gone: (i) => i === 0 && (u > 0 && back <= 0), col: '#e8a2bf', col2: '#f0c4d5' },
        eyes: ['sad', { look: [0, 2] }], mouth: ['frown'],
        front: drop(84, 108 + tu * 30, 5, '#90cdf4') + drop(116, 108 + fract(tu + 0.5) * 30, 5, '#90cdf4') }) + pf;
  }),

  // Shush: do-not-disturb. An arm tip pressed to its lips, eyes shut, the flower folding itself shut,
  // soft "shh" waves, the DND hanger swaying on the other arm.
  shush: mood(3, (p) => {
    const b = 0.5 - 0.5 * cwave(p, 1);
    let shh = '';
    for (let i = 0; i < 3; i++) { const u = fract(p * 1.5 + i / 3); shh += op(line(`M${64 - u * 22} ${110 - i * 4} q-4 8 0 16`, '#e2e8f0', 2), Math.sin(Math.PI * u) * 0.8); }
    return shadow() + picot({ armL: aim(1, 96, 124), armsFront: true, armR: 20, bloom: 0.6 * (1 - b), eyes: ['closed'], mouth: ['pout'],
      holdR: (x, y) => dnd(x, y, 12 * wave(p, 1)) }) + shh;
  }),

  // Building: firmware update in progress. Hard hat on, Picot turns a big bolt with a wrench in
  // ratchet strokes, gears spinning, a progress bar filling, hazard tape round the pot.
  building: mood(3, (p) => {
    const st = tri(p, 3);
    const prog = fract(p);
    let blocks = '';
    for (let i = 0; i < 10; i++) if (i / 10 < prog) blocks += rect(52 + i * 10, 12, 8, 8, '#68d391', 1);
    return rect(48, 8, 104, 16, 'none', 3, 'stroke="#e2e8f0" stroke-width="2"') + blocks +
      gear(26, 120, 18, '#a0aec0', p * TAU) + gear(44, 96, 12, '#718096', -p * TAU * 1.5) + shadow() +
      rect(162, 150, 14, 14, '#4a5568', 2) + circle(169, 157, 3, '#a0aec0') +
      picot({ armL: 10, armR: 40 + 20 * st, holdR: (x, y) => wrench(x, y + 6, 70 + 30 * st), hat: (ty) => hardHat(100, ty + 14, 0.95),
        eyes: ['half', { lid: 0.35, look: [3, 1] }], brows: ['angry'], mouth: ['smirk'], potOver: hazardBand() }) +
      op(sparkle(170, 150, 6, '#fefcbf'), st > 0.9 ? 1 : 0);
  }),

  // Lost: the Wi-Fi is weak. Picot shuffles its pot from side to side, pointing one way then the
  // other, the face turning, a Wi-Fi icon losing bars over its head, question marks.
  lost: mood(3, (p) => {
    const w = wave(p, 1);
    const bars = [3, 2, 1, 0, 1, 0][step(p, 6)];
    return wifi(100, 34, 0.9, bars) + shadow() +
      picot({ rot: 4 * wave(p, 2), x: 4 * w, armL: lerp(30, -60, pos(w)), armR: lerp(30, -60, pos(-w)), fx: 6 * w, bloom: 0.1,
        eyes: ['open', { look: [3 * w, -1] }], brows: ['worried'], mouth: ['wavy', { k: p * TAU }] }) +
      op(glyphQuestion(30, 70, 18, '#f6e05e'), pos(w)) + op(glyphQuestion(166, 70, 18, '#f6e05e'), pos(-w));
  }),

  // Umbrella: it is raining. Picot holds its umbrella firmly but sneaks the other arm out into the
  // rain to catch a few drops; drops splash on its arm, puddle rings, a delighted face.
  umbrella: mood(3, (p) => {
    let rings = '';
    for (let i = 0; i < 3; i++) { const u = fract(p * 2 + i / 3); rings += op(ellipse(30 + i * 70, 192, 4 + u * 14, 1.5 + u * 3, 'none', 'stroke="#90cdf4" stroke-width="1.4"'), 1 - u); }
    const aL = 0 + 10 * wave(p, 2);
    const sp = fract(p * 4);
    return rain(p, { area: { x0: 0, x1: 200 }, n: 30, seed: 152 }) + rings + shadow() +
      picot({ armL: aL, armR: 0, holdR: (x, y) => umbrella(x - 30, y - 80, 0.9, '#805ad5', '#f6e05e', -6), holdL: (x, y) => op(burst(x, y - 4, 3, 8, 5, '#bee3f8', 1.5), 1 - sp),
        bloom: 0.8, eyes: ['happy'], mouth: ['smile'], blush: 0.4 });
  }),

  // Beanie: frosty outside. A woolly beanie over the flower, a scarf round its middle, tiny mittens
  // on both arms rubbed together, rosy cheeks, breath vapour, light snow.
  beanie: mood(3, (p) => {
    const u = fract(p * 1.5);
    const rub = wave(p, 6);
    return shadow() + picot({ armL: -15 + 8 * rub, armR: -15 - 8 * rub, holdL: (x, y) => mitten(x, y - 4), holdR: (x, y) => mitten(x, y - 4, '#4299e1'),
      hat: (ty) => beanie(100, ty + 18, 0.95, '#4299e1', '#f7fafc'), eyes: ['happy'], mouth: ['smile'], blush: 0.7,
      front: scarf(100, 140, 34, 1, wave(p, 1), '#e53e3e', '#f7fafc'),
      over: op(puff(112 + u * 20, 118 - u * 8, 3 + u * 4, '#e2f0fb'), Math.sin(Math.PI * u) * 0.7) }) +
      snow(p, { n: 9, seed: 153, area: { x0: 10, x1: 190 } });
  }),

  // Sunglasses: sunny and hot, Picot's element. Shades with a sweeping glint, flower in full bloom,
  // one arm behind its head, a lemonade in the other, swaying coolly to the heat.
  sunglasses: mood(3, (p) => {
    const gl = seg(p, 0.2, 0.5);
    return sun(30, 30, 15, p * TAU / 5) + shadow() +
      picot({ rot: 3 * wave(p, 1), lean: 4 * wave(p, 1, 0.25), armL: -40, armR: 20, bloom: 1, petals: { rot: p * TAU / 6 },
        holdR: (x, y) => lemonade(x, y + 6), eyes: ['open'], mouth: ['smirk'],
        front: sunglasses(100, 100, 0.72, gl > 0 && gl < 1 ? gl : -1) });
  }),

  // Windswept: strong wind. Picot stays absolutely rigid (it is a cactus), squinting, while its
  // spines bend, its petals are torn off one by one and a tumbleweed bounces past; the flower regrows.
  windswept: mood(3, (p) => {
    const regrow = ease(seg(p, 0.75, 0.95));
    const leave = (i) => 0.08 + i * 0.09;
    let flying = '';
    for (let i = 0; i < 6; i++) {
      const u = seg(p, leave(i), leave(i) + 0.3);
      if (u > 0 && u < 1) flying += petal(100 + u * 120, 56 - 20 * Math.sin(u * 3) + u * 10, u * 500, i % 2 ? PETAL2 : PETAL);
    }
    let streaks = '';
    for (let i = 0; i < 5; i++) { const u = fract(p * 3 + rnd(i, 9)); streaks += op(line(`M${u * 240 - 30} ${30 + i * 32} h24`, '#d6bcaa', 1.5), 0.6); }
    const tu = fract(p);
    const tw = tumbleweed(-30 + tu * 260, 172 - 18 * hop(tu, 3), 10, tu * TAU * 3);
    return streaks + shadow() +
      picot({ x: 0.5 * wave(p, 20), wind: 0.8 + 0.2 * wave(p, 6), bloom: p >= 0.75 ? 0.2 + 0.8 * regrow : 1, petals: { gone: (i) => p < 0.75 && p > leave(i) },
        eyes: ['squint'], brows: ['angry'], mouth: ['flat'] }) + flying + tw;
  }),

  // Hiding: thunderstorm. Picot sinks down into its pot, trembling, only the flower and spines
  // showing; now and then the eyes peek over the rim, then duck back at the lightning flash.
  hiding: mood(3, (p) => {
    const peek = hold(p, 0.2, 0.32, 0.55, 0.66);
    const fl = bump(p, 0.66, 0.74);
    return rain(p, { n: 22, seed: 155 }) + cloud(50, 28, 22, '#4a5568') + cloud(150, 22, 24, '#4a5568') + op(bolt(130, 34, 40, '#f6e05e'), fl > 0.2 ? 1 : 0) + shadow() +
      picot({ x: 1.2 * wave(p, 25), sink: 74 - 28 * peek, spines: 1.2, bloom: 0, eyes: ['wide', { look: [2 * wave(p, 2), 1], pupil: 0.5 }], brows: ['worried'], mouth: null }) +
      veil('#ffffff', 0.5 * fl);
  }),

  // Sunset: in the desert, the sun sinks behind the mesas in warm bands of light. Picot sways gently,
  // eyes half closed, its flower glowing orange; a bird glides across the sky.
  sunset: mood(4, (p) => {
    const bu = fract(p);
    return rect(-10, -10, 220, 70, '#4c2a4d') + rect(-10, 60, 220, 50, '#9b3d5a') + rect(-10, 110, 220, 50, '#dd6b20', 0, 'opacity="0.85"') +
      circle(150, 140, 30 + 1.5 * wave(p, 2), '#f6ad55') + circle(150, 140, 22, '#fbd38d') +
      mesa(160, 160, 40, 22, '#5a2e3a') + mesa(40, 160, 32, 30, '#4a2533') + rect(-10, 158, 220, 50, '#3c1f2b') +
      bird(-20 + bu * 240, 60 + 10 * wave(p, 2), 1.2, 0.5 + 0.5 * wave(p, 8)) + shadow(100, 40, 0.3) +
      picot({ lean: 3 * wave(p, 1), col: '#5fa266', armCol: '#4d8f55', armL: 20, armR: 15, bloom: 0.9, petals: { col: '#f6ad55', col2: '#fbd38d' },
        eyes: ['half', { lid: 0.45 }], mouth: ['smile'] }) + veil('#ed8936', 0.08);
  }),

  // Asleep: night. Nightcap pulled over the flower, arms drooped, slow breathing, mouth open a
  // little, z's floating, moon and stars.
  asleep: mood(4, (p) => {
    const br = wave(p, 1);
    return veil('#0b1020', 0.45) + moon(165, 32, 14, '#fefcbf', '#141528') + twinkles(p, { n: 6, seed: 156, area: { x0: 10, x1: 140, y0: 10, y1: 70 } }) + shadow() +
      picot({ sq: 0.03 * br, armL: 60 + 5 * br, armR: 60 + 5 * br, droop: 20, bloom: 0, flower: false, hat: (ty) => nightcap(100, ty + 14, br),
        eyes: ['closed'], mouth: ['o', { open: 0.35 + 0.15 * br }] }) + zzz(p, 132, 80, { col: '#a3bffa' });
  }),

  // Yawn: morning wake-up. A huge stretch, arms way up, the body stretching tall, flower opening
  // with the yawn, a tear; then blinking awake. The sun peeks up.
  yawn: mood(4, (p) => {
    const s = bump(p, 0.1, 0.62);
    const tear = bump(p, 0.45, 0.6);
    return sun(30, 60 - 6 * s, 12, p * TAU / 8, '#f6e05e') + shadow() +
      picot({ ext: 14 * s, armL: -40 * s, armR: -40 * s, bloom: 0.2 + 0.8 * s, eyes: s > 0.3 ? ['closed'] : ['open', { blink: bump(p, 0.72, 0.78) + bump(p, 0.82, 0.88) }],
        mouth: ['yawn', { open: s }], front: op(drop(80, 94 - 14 * s * 0.6, 5, '#90cdf4'), tear) });
  }),

  // Coffee: weekday morning. Sleepy-eyed, a slow sip from the steaming mug... and the caffeine hits:
  // eyes pop wide, every spine springs out with a twang, then settles.
  coffee: mood(3, (p) => {
    const sip = hold(p, 0.15, 0.3, 0.42, 0.55);
    const kick = bump(p, 0.5, 0.8);
    const a = lerp(40, aim(-1, 118, 124), sip);
    return shadow() + picot({ armL: 10 - 30 * kick, armR: a, spines: 1 + 1.4 * kick, y: -6 * kick, bloom: 0.2 + 0.6 * kick,
      holdR: (x, y) => mug(x - 2, y + 22, 0.55) + steam(p, x - 2, y + 4, { n: 2, h: 14 }),
      eyes: kick > 0.2 ? ['wide'] : ['half', { lid: 0.6 }], mouth: kick > 0.2 ? ['grin', { open: 0.6 }] : sip > 0.5 ? ['o', { open: 0.3 }] : ['flat'] }) +
      op(burst(100, 100, 74, 82, 12, '#f6e05e', 2), kick);
  }),

  // Santa: December. A Santa hat with a swinging pompom, a string of fairy lights wrapped round the
  // body twinkling, a gift by the pot, snow falling.
  santa: mood(3, (p) => {
    return gift(160, 186, 0.9, '#e53e3e', '#f6e05e') + shadow() +
      picot({ y: -3 * hop(p, 2), armL: 10 + 8 * wave(p, 2), armR: 10 - 8 * wave(p, 2), hat: (ty) => santaHat(100, ty + 12, 0.95, wave(p, 2)),
        eyes: ['happy'], mouth: ['smile'], blush: 0.5, front: (ty) => stringLights(ty, p) }) +
      snow(p, { n: 12, seed: 157 });
  }),

  // Pumpkin: Halloween. Picot is a ghost under a white sheet (arms making bumps, flower poking out
  // the top), floating and swaying, then "boo!" with arms up; a jack-o'-lantern and bats.
  pumpkin: mood(3, (p) => {
    const boo = bump(p, 0.55, 0.8);
    let hem = 'M62 156';
    for (let i = 0; i < 8; i++) hem += ` q5 ${6 + 2 * wave(p, 2, i / 8)} 10 0`;
    return veil('#0b1020', 0.35) + moon(30, 30, 12, '#fefcbf', '#171425') + bat(150 + 10 * wave(p, 1), 30 + 6 * wave(p, 2), 1, wave(p, 6)) +
      bat(60 + 8 * wave(p, 1, 0.5), 50, 0.8, wave(p, 6, 0.3)) + pumpkin(164, 186, 1, step(p, 6) % 2 ? 1 : 0.3) + shadow() +
      picot({ y: -4 * wave(p, 1) - 8 * boo, rot: 3 * wave(p, 1), col: '#f7fafc', armCol: '#edf2f7', ribCol: '#e2e8f0', spineCol: '#e2e8f0', spines: 0.5,
        armL: -30 * boo, armR: -30 * boo, bloom: 0.3,
        eyes: ['dot', { r: 9 }], mouth: boo > 0.2 ? ['o', { open: 1 }] : ['o', { open: 0.3 }],
        front: path(hem + ' L142 150 H58 Z', '#f7fafc') }) + op(glyphBang(54, 96, 20, '#f6ad55'), boo);
  }),

  // Party: a birthday. Party hat on, Picot leans over the cake and blows out the candle... which
  // relights by itself (a trick candle). Deadpan stare, confetti.
  party: mood(3, (p) => {
    const blow = bump(p, 0.3, 0.5);
    const out = p > 0.45 && p < 0.72;
    const sm = seg(p, 0.45, 0.72);
    let gust = '';
    for (let i = 0; i < 3; i++) gust += op(line(`M${120 + i * 6} ${122 + i * 3} h10`, '#e2e8f0', 1.6), blow);
    return confetti(p, { n: 14, seed: 158 }) + shadow() +
      picot({ lean: 10 * blow, armL: 10, armR: 20, hat: (ty) => partyHat(100, ty + 6, 0.8, 6 * wave(p, 2)), bloom: 0,
        eyes: out ? ['half', { lid: 0.4, look: [3, 2] }] : ['open', { look: [3, 2] }], brows: p > 0.72 ? ['angry'] : null,
        mouth: blow > 0.2 ? ['o', { open: 0.6 }] : p > 0.72 ? ['flat'] : ['smile'], blush: blow }) +
      gust + cake(162, 186, 0.8, out ? 0 : 0.6 + 0.4 * wave(p, 10)) +
      (out ? op(puff(162, 140 - sm * 30, 3 + sm * 4, '#a0aec0'), 1 - sm) : '');
  }),

  // New Year: fireworks bursting in the night sky; Picot holds a fizzing sparkler, looks up in awe,
  // its own flower bursting open like a firework.
  new_year: mood(3, (p) => {
    const fw = firework(50, 44, 28, fract(p * 2), '#f6e05e') + firework(150, 36, 24, fract(p * 2 + 0.45), '#f687b3') + firework(110, 22, 18, fract(p * 2 + 0.75), '#90cdf4');
    return veil('#0b1020', 0.4) + fw + shadow() +
      picot({ armL: 20, armR: 10, holdR: (x, y) => sparkler(x - 4, y + 4, p), bloom: 0.6 + 0.4 * hop(p, 2), petals: { rot: p * TAU },
        eyes: ['open', { look: [0, -2] }], mouth: ['o', { open: 0.6 }] });
  }),

  // Prankster: April Fools'. A balloon drifts in; Picot leans towards it with a smirk and pops it
  // on its spines. BANG, shreds flying, then it giggles, shaking; a new balloon drifts in.
  prankster: mood(3, (p) => {
    const u = ease(seg(p, 0, 0.45));
    const pop = p >= 0.48;
    const shred = seg(p, 0.48, 0.7);
    const gig = bump(p, 0.55, 0.95);
    const bx = lerp(-30, 52, u);
    const by = lerp(60, 52, u);
    let shreds = '';
    if (shred > 0 && shred < 1) for (let i = 0; i < 7; i++) { const a = (i * TAU) / 7; shreds += rect(52 + Math.cos(a) * shred * 34, 52 + Math.sin(a) * shred * 34 + shred * 12, 4, 3, '#f56565', 1); }
    return shadow() + (pop ? '' : balloon(bx, by, 14) + line(`M${bx} ${by + 16} q-4 14 2 28`, '#e2e8f0', 1)) +
      (pop && p < 0.6 ? burst(52, 52, 14, 26, 10, '#f6e05e', 2.5) + glyphBang(52, 18, 16, '#f6e05e') : '') + shreds +
      picot({ x: 2 * wave(p, 16) * gig, lean: -10 * u * (1 - seg(p, 0.5, 0.6)), armL: 10, armR: 20, spines: 1.2,
        eyes: gig > 0.2 ? ['happy'] : ['half', { lid: 0.4, look: [-3, -1] }], eyeR: gig > 0.2 ? ['happy'] : ['open', { look: [-3, -1] }],
        mouth: gig > 0.2 ? ['grin', { open: 0.5 + 0.4 * wave(p, 8) }] : ['smirk'] });
  }),

  // Lazy: Sunday afternoon siesta. A big sombrero tipped down over its eyes, leaning back, arms
  // limp; the hat rises and falls with its breathing and a lizard sunbathes on the pot rim.
  lazy: mood(3, (p) => {
    const br = wave(p, 1);
    return sun(170, 26, 11, p * TAU / 10) + shadow() +
      picot({ lean: -10, armL: 40 + 4 * br, armR: 40 + 4 * br, flower: false, eyes: ['closed'], mouth: ['smile'],
        hat: (ty) => sombrero(100, ty + 46 - 2 * br, 0.9, -6 + br),
        potOver: lizard(110, 148, pos(wave(p, 3)) * bump(p, 0.3, 0.6)) });
  }),

  // Hello: someone arrives in front of the tablet. A big wave of one arm, the flower popping open,
  // a little hop of the pot, a wink and a big smile.
  hello: mood(3, (p) => {
    const w = wave(p, 3);
    return shadow(100, 40 - 4 * hop(p, 2)) + picot({ y: -5 * hop(p, 2), armL: 10, armR: -25 + 30 * w, bloom: 0.5 + 0.5 * ease(seg(p, 0, 0.2)) * (1 - ease(seg(p, 0.85, 1))),
      eyes: ['open'], eyeR: p > 0.62 && p < 0.74 ? ['happy'] : ['open'], mouth: ['grin', { open: 0.6 }], blush: 0.4 }) +
      op(line('M174 46 l8 -4 M176 58 h9 M174 70 l8 4', '#e2e8f0', 2), 0.5 + 0.5 * w);
  }),

  // Bored: nobody all day. Picot tosses a pebble up and catches it, eyes lazily following it up
  // and down; then a long flat sigh, sinking a little in its pot.
  bored: mood(4, (p) => {
    const k = fract(p * 2);
    const up = Math.sin(Math.PI * k);
    const sigh = bump(p, 0.65, 0.9);
    const flick = bump(k, 0, 0.12) + bump(k, 0.88, 1);
    const a = 30 - 14 * flick;
    const [tx, ty] = tipOf(-1, a);
    const u = seg(p, 0.7, 0.9);
    return shadow() + picot({ y: 5 * sigh, armL: 50 + 10 * sigh, armR: a, droop: 15 * sigh, eyes: ['half', { lid: 0.55, look: [2, -3 * up + 1] }], mouth: ['flat'] }) +
      circle(tx, ty + 5 * sigh - 4 - 44 * up, 4, '#a0aec0') + op(puff(80 - u * 16, 132, 3 + u * 5, '#e2e8f0'), Math.sin(Math.PI * u) * 0.8);
  }),

  // Content: nothing to report. A gentle sway in the pot, the flower in full bloom slowly turning,
  // a slow blink, a small smile and a few sparkles.
  content: mood(3, (p) => {
    const y = -2 * hop(p, 2);
    return shadow(100, 40 + y) + picot({ y, rot: 2 * wave(p, 1), armL: 4 * wave(p, 1), armR: -4 * wave(p, 1), bloom: 1, petals: { rot: p * TAU / 6 },
      eyes: ['open', { blink: bump(p, 0.62, 0.7) }], mouth: ['smile'] }) +
      twinkles(p, { n: 3, seed: 159, area: { x0: 140, x1: 190, y0: 30, y1: 80 }, size: 5 });
  }),
};

export default { id: 'picot', name: { fr: 'Picot', en: 'Picot' }, bg: BG, moods };
