// Shared drawing kit for the pet characters.
// Everything is plain SVG strings, deterministic (no Math.random, no Date), and
// works both in Node (build.js) and in the browser (preview/).
// Coordinates: the characters are drawn in a 200-unit design space (the
// reviewed mock-ups) and scaled to the 640 frame by stage().

export const TAU = Math.PI * 2;
export const DARK = '#1a202c';

// ---------- maths and timing ----------

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
// Smooth ease in-out on [0, 1].
export const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };
// Phase in [0, 1) of time t for a loop of `period` seconds.
export const loop = (t, period) => { const p = (t / period) % 1; return p < 0 ? p + 1 : p; };
// sin wave doing k full turns per loop: periodic in p for integer k.
export const wave = (p, k = 1, ph = 0) => Math.sin(TAU * (k * p + ph));
export const cwave = (p, k = 1, ph = 0) => Math.cos(TAU * (k * p + ph));
// 0..1 progress of p inside the window [a, b].
export const seg = (p, a, b) => clamp((p - a) / (b - a));
// Bump 0 -> 1 -> 0 over the window [a, b] (zero outside).
export const bump = (p, a, b) => { const u = seg(p, a, b); return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u); };
// Triangle wave 0 -> 1 -> 0, k times per loop.
export const tri = (p, k = 1) => { const x = (p * k) % 1; return x < 0.5 ? x * 2 : 2 - x * 2; };
// Fractional part, always in [0, 1).
export const fract = (x) => x - Math.floor(x);

// Seeded pseudo-random in [0, 1): an integer hash of i (and seed).
export function rnd(i, seed = 0) {
  let x = Math.imul((i | 0) ^ Math.imul(seed | 0, 0x27d4eb2d), 0x9e3779b1);
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

// Rounds every decimal number of an SVG string to 2 places and removes "-0":
// smaller files, and frame(0) === frame(duration) despite float noise.
export function tidy(svg) {
  // Colours (#rrggbb) are matched first and kept as they are.
  return svg.replace(/#[0-9a-fA-F]{3,8}\b|-?\d*\.?\d+(?:e-?\d+)?/g, (s) => {
    if (s[0] === '#') return s;
    const r = Math.round(Number(s) * 100) / 100;
    return String(r === 0 ? 0 : r);
  });
}

// Wraps a 200-unit drawing into the 640 frame.
export const stage = (inner) => `<g transform="scale(3.2)">${inner}</g>`;

// A mood entry of the character contract: fn(p, t) with p the loop phase in [0, 1).
export const mood = (duration, fn) => ({
  duration,
  frame: (t) => tidy(stage(fn(loop(t, duration), t))),
});

// ---------- small SVG helpers ----------

export const g = (inner, tf = '', extra = '') => `<g${tf ? ` transform="${tf}"` : ''}${extra ? ` ${extra}` : ''}>${inner}</g>`;
export const op = (inner, o) => (o <= 0.001 ? '' : o >= 0.999 ? inner : `<g opacity="${o}">${inner}</g>`);
export const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
export const ellipse = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
export const rect = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
export const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const line = (d, col, w = 3, extra = '') => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// Full-frame overlay (200 space), e.g. night or a lightning flash.
export const veil = (col, o) => op(rect(-10, -10, 220, 220, col), o);

// ---------- glyphs drawn as paths (no font on the renderer) ----------

export function glyphZ(x, y, s, col, w = 0.18) {
  return line(`M${x} ${y} h${s} l${-s} ${s * 1.1} h${s}`, col, s * w);
}
export function glyphBang(x, y, s, col) { // "!" with its top at y, height ~ s
  return path(`M${x - s * 0.13} ${y} h${s * 0.26} l${-s * 0.05} ${s * 0.68} h${-s * 0.16} Z`, col) + circle(x, y + s * 0.88, s * 0.12, col);
}
export function glyphQuestion(x, y, s, col) { // "?" with its top at y
  return line(`M${x - s * 0.28} ${y + s * 0.22} q0 ${-s * 0.24} ${s * 0.28} ${-s * 0.24} q${s * 0.3} 0 ${s * 0.3} ${s * 0.26} q0 ${s * 0.16} ${-s * 0.2} ${s * 0.26} q${-s * 0.1} ${s * 0.06} ${-s * 0.1} ${s * 0.2}`, col, s * 0.16) +
    circle(x, y + s * 0.88, s * 0.1, col);
}
export function note(x, y, s, col) { // musical eighth note, head at (x, y)
  return ellipse(x, y, s * 0.32, s * 0.24, col, `transform="rotate(-20 ${x} ${y})"`) +
    line(`M${x + s * 0.28} ${y - s * 0.05} v${-s}`, col, s * 0.1) +
    path(`M${x + s * 0.28} ${y - s * 1.05} q${s * 0.35} ${s * 0.15} ${s * 0.35} ${s * 0.5} q-${s * 0.1} -${s * 0.25} -${s * 0.35} -${s * 0.3} Z`, col);
}
export function heart(x, y, s, col) { // centred on (x, y)
  return path(`M${x} ${y + s * 0.45} C${x - s * 0.9} ${y - s * 0.1} ${x - s * 0.45} ${y - s * 0.75} ${x} ${y - s * 0.3} C${x + s * 0.45} ${y - s * 0.75} ${x + s * 0.9} ${y - s * 0.1} ${x} ${y + s * 0.45} Z`, col);
}
export function star(x, y, r, col, rot = 0, inner = 0.45) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * inner : r;
    d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr} `;
  }
  return path(d + 'Z', col);
}
export function sparkle(x, y, r, col) { // four-point twinkle
  const k = r * 0.22;
  return path(`M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r} Z`, col);
}
export function flake(x, y, r, col, rot = 0) { // six-branch snowflake
  let d = '';
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI) / 3;
    d += `M${x - Math.cos(a) * r} ${y - Math.sin(a) * r} L${x + Math.cos(a) * r} ${y + Math.sin(a) * r} `;
  }
  return line(d, col, r * 0.28);
}
export function drop(x, y, s, col) { // tear / water drop, tip at (x, y)
  return path(`M${x} ${y} q${-s * 0.6} ${s * 0.75} 0 ${s} q${s * 0.6} ${-s * 0.25} 0 ${-s} Z`, col);
}
export function bolt(x, y, s, col) { // lightning bolt, top at (x, y)
  return path(`M${x} ${y} l${-s * 0.35} ${s * 0.55} h${s * 0.25} l${-s * 0.2} ${s * 0.45} l${s * 0.5} ${-s * 0.6} h${-s * 0.25} l${s * 0.2} ${-s * 0.4} Z`, col);
}
export function puff(x, y, r, col) { // little cloud puff (breath, smoke, dust)
  return circle(x, y, r, col) + circle(x - r * 0.8, y + r * 0.3, r * 0.7, col) + circle(x + r * 0.8, y + r * 0.3, r * 0.7, col);
}
export function cloud(x, y, s, col) { // centred cloud, width ~ 2.4 s
  return ellipse(x, y + s * 0.25, s * 1.2, s * 0.45, col) + circle(x - s * 0.5, y, s * 0.5, col) + circle(x + s * 0.2, y - s * 0.2, s * 0.65, col) + circle(x + s * 0.75, y + s * 0.1, s * 0.4, col);
}
export function bubble(x, y, s, col = '#ffffff') { // thought bubble, centre (x, y), trail towards bottom-left
  return circle(x - s * 1.25, y + s * 1.05, s * 0.12, col) + circle(x - s * 0.95, y + s * 0.75, s * 0.2, col) +
    ellipse(x, y, s * 1.05, s * 0.75, col);
}

// ---------- faces ----------

// Eyes. type: open | closed | happy | wide | x | spiral | heart | star | half | squint | sad | dot
// o: { look:[dx,dy], blink:0..1, r, col, rot (spiral turn), lid:0..1 (half) }
export function eyes(x1, x2, y, type = 'open', o = {}) {
  const r = o.r ?? 9;
  const col = o.col ?? DARK;
  const [lx, ly] = o.look ?? [0, 0];
  const blink = clamp(o.blink ?? 0);
  const one = (x, side) => {
    switch (type) {
      case 'closed': return line(`M${x - r} ${y} q${r} ${r * 0.9} ${2 * r} 0`, col, r * 0.42);
      case 'happy': return line(`M${x - r} ${y + r * 0.3} q${r} ${-r * 1.3} ${2 * r} 0`, col, r * 0.42);
      case 'squint': return line(`M${x - r * 0.8 * side} ${y - r * 0.7} L${x + r * 0.6 * side} ${y} L${x - r * 0.8 * side} ${y + r * 0.7}`, col, r * 0.38);
      case 'x': return line(`M${x - r * 0.75} ${y - r * 0.75} L${x + r * 0.75} ${y + r * 0.75} M${x + r * 0.75} ${y - r * 0.75} L${x - r * 0.75} ${y + r * 0.75}`, col, r * 0.38);
      case 'heart': return heart(x, y, r * 1.5, '#e53e5f');
      case 'star': return star(x, y, r * 1.35, '#f6c945', o.rot ?? 0);
      case 'dot': return circle(x + lx, y + ly, r * 0.45, col);
      case 'spiral': {
        let d = '';
        const rot = o.rot ?? 0;
        for (let i = 0; i <= 24; i++) {
          const a = rot + (i / 24) * TAU * 2;
          const rr = (r * 1.2 * i) / 24;
          d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr} `;
        }
        return circle(x, y, r * 1.35, '#ffffff') + line(d, col, r * 0.22);
      }
      case 'wide': {
        const pr = r * (o.pupil ?? 0.55);
        return circle(x, y, r * 1.45, '#ffffff', `stroke="${col}" stroke-width="${r * 0.22}"`) + circle(x + lx, y + ly, pr, col) + circle(x + lx + pr * 0.35, y + ly - pr * 0.35, pr * 0.3, '#ffffff');
      }
      default: { // open, half, sad: round eye with highlight, lids drawn over
        const rr = r * (o.scale ?? 1);
        const sy = Math.max(0.08, 1 - blink);
        let s = `<g transform="translate(${x + lx} ${y + ly}) scale(1 ${sy})">${circle(0, 0, rr, col)}${circle(rr * 0.35, -rr * 0.35, rr * 0.32, '#ffffff')}</g>`;
        const lid = type === 'half' ? (o.lid ?? 0.5) : 0;
        if (lid > 0 && blink < 0.9) {
          const ly0 = y + ly - rr - 0.5 + lid * rr * 2;
          s += path(`M${x + lx - rr - 1} ${y + ly - rr - 2} H${x + lx + rr + 1} V${ly0} H${x + lx - rr - 1} Z`, o.skin ?? '#4fd1c5') +
            line(`M${x + lx - rr - 0.5} ${ly0} H${x + lx + rr + 0.5}`, col, r * 0.3);
        }
        return s;
      }
    }
  };
  return one(x1, 1) + one(x2, -1);
}

// Eyebrows. mood: worried (inner ends up) | angry (inner ends down) | up (raised)
export function brows(x1, x2, y, mood = 'worried', o = {}) {
  const r = o.r ?? 9;
  const col = o.col ?? DARK;
  const lift = o.lift ?? 0;
  const yy = y - r * 1.7 - lift;
  const tilt = mood === 'worried' ? -r * 0.55 : mood === 'angry' ? r * 0.55 : 0;
  return line(`M${x1 - r} ${yy - tilt * 0.5} L${x1 + r} ${yy + tilt * 0.5}`, col, r * 0.33) +
    line(`M${x2 + r} ${yy - tilt * 0.5} L${x2 - r} ${yy + tilt * 0.5}`, col, r * 0.33);
}

// Mouth. type: smile | grin | o | flat | frown | wavy | chatter | scream | yawn | tongue | smirk | chew | pout
// o: { open:0..1, col, k (wave phase) }
export function mouth(x, y, w = 11, type = 'smile', o = {}) {
  const col = o.col ?? DARK;
  const open = o.open ?? 1;
  switch (type) {
    case 'smile': return line(`M${x - w} ${y} q${w} ${w * 0.9} ${2 * w} 0`, col, w * 0.32);
    case 'grin': return path(`M${x - w * 1.1} ${y - 1} q${w * 1.1} ${w * 1.6 * open + 1} ${w * 2.2} 0 Z`, col) +
      op(path(`M${x - w * 0.55} ${y + w * 0.75 * open} q${w * 0.55} ${-w * 0.45 * open} ${w * 1.1} 0 q${-w * 0.55} ${w * 0.3 * open} ${-w * 1.1} 0 Z`, '#e05570'), open > 0.3 ? 1 : 0);
    case 'o': return ellipse(x, y + 2, w * 0.42 * (0.6 + 0.4 * open), w * 0.55 * open + 1, col);
    case 'flat': return line(`M${x - w * 0.8} ${y + 2} h${w * 1.6}`, col, w * 0.3);
    case 'frown': return line(`M${x - w} ${y + w * 0.6} q${w} ${-w * 0.9} ${2 * w} 0`, col, w * 0.32);
    case 'pout': return line(`M${x - w * 0.6} ${y + w * 0.45} q${w * 0.6} ${-w * 0.6} ${w * 1.2} 0`, col, w * 0.3);
    case 'smirk': return line(`M${x - w * 0.9} ${y + 1} q${w * 1.1} ${w * 0.5} ${w * 1.8} ${-w * 0.45}`, col, w * 0.3);
    case 'wavy': {
      const k = o.k ?? 0;
      let d = `M${x - w} ${y}`;
      for (let i = 1; i <= 8; i++) d += ` L${x - w + (i * w) / 4} ${y + Math.sin(i * 1.6 + k) * w * 0.22}`;
      return line(d, col, w * 0.28);
    }
    case 'chatter': { // teeth clenched, shaking
      const h = w * 0.55 * (0.5 + 0.5 * open);
      let d = `M${x - w} ${y}`;
      for (let i = 1; i <= 6; i++) d += ` L${x - w + (i * w) / 3} ${y + (i % 2 ? h * 0.35 : -h * 0.35)}`;
      return rect(x - w * 1.05, y - h * 0.6, w * 2.1, h * 1.2, '#ffffff', h * 0.3, `stroke="${col}" stroke-width="${w * 0.2}"`) + line(d, col, w * 0.14);
    }
    case 'scream': return ellipse(x, y + w * 0.4, w * 0.6, w * 0.85 * open, col) + ellipse(x, y + w * 0.4 + w * 0.45 * open, w * 0.38, w * 0.3 * open, '#e05570');
    case 'yawn': return ellipse(x, y + w * 0.3 * open, w * (0.45 + 0.35 * open), w * (0.15 + 1.0 * open), col) + op(ellipse(x, y + w * 0.3 * open + w * 0.75 * open, w * 0.4 * open, w * 0.25 * open, '#e05570'), open > 0.25 ? 1 : 0);
    case 'tongue': return line(`M${x - w} ${y} q${w} ${w * 0.9} ${2 * w} 0`, col, w * 0.32) + path(`M${x - w * 0.3} ${y + w * 0.38} q${w * 0.3} ${w * 0.9 * open} ${w * 0.6} 0 Z`, '#e05570');
    case 'chew': { // cheeks full, mouth opening and closing
      const h = w * 0.35 * open;
      return ellipse(x, y + 2, w * 0.5, h + 1.2, col);
    }
    default: return '';
  }
}

export function blush(x1, x2, y, r = 8, col = '#f687b3', o = 0.55) {
  return op(circle(x1, y, r, col) + circle(x2, y, r, col), o);
}

// ---------- particles (all periodic in p) ----------

// Falling items: n items, each crossing the area `k` times per loop.
function falling(p, n, seed, area, k, draw) {
  const { x0 = 0, x1 = 200, y0 = -10, y1 = 200 } = area;
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = fract(p * k + rnd(i, seed));
    const x = lerp(x0, x1, rnd(i + 100, seed));
    s += draw(x, lerp(y0, y1, u), u, i);
  }
  return s;
}
export function snow(p, { n = 14, seed = 1, k = 1, col = '#e2f0fb', area = {} } = {}) {
  return falling(p, n, seed, area, k, (x, y, u, i) => {
    const sway = Math.sin(TAU * (u + rnd(i, seed + 7))) * 4;
    return flake(x + sway, y, 2.5 + rnd(i, seed + 3) * 2.5, col, u * 2 + i);
  });
}
export function rain(p, { n = 26, seed = 2, k = 3, col = '#90cdf4', area = {}, slant = -3 } = {}) {
  return falling(p, n, seed, area, k, (x, y) => line(`M${x} ${y} l${slant} 9`, col, 1.6));
}
export function confetti(p, { n = 22, seed = 3, k = 1, area = {}, cols = ['#f56565', '#f6c945', '#48bb78', '#4299e1', '#ed64a6', '#9f7aea'] } = {}) {
  return falling(p, n, seed, area, k, (x, y, u, i) => {
    const a = (u * 6 + rnd(i, seed + 5)) * 360;
    const w = 3 * Math.abs(Math.cos(TAU * (u * 2 + rnd(i, seed + 9))));
    return rect(x - w / 2 + Math.sin(TAU * u + i) * 5, y - 2, Math.max(w, 0.6), 4, cols[i % cols.length], 0.4, `transform="rotate(${a} ${x} ${y})"`);
  });
}
// Rising "z z Z" above (x, y).
export function zzz(p, x, y, { col = '#a3bffa', size = 9, k = 1 } = {}) {
  let s = '';
  for (let i = 0; i < 3; i++) {
    const u = fract(p * k + i / 3);
    const o = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
    s += op(glyphZ(x + u * 20 + Math.sin(TAU * u) * 3, y - u * 40, size * (0.6 + u * 0.7), col), o);
  }
  return s;
}
// Sweat drops flying off from (x, y), alternately left/right.
export function sweat(p, x, y, { n = 2, k = 2, col = '#90cdf4', spread = 22, size = 7 } = {}) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = fract(p * k + i / n);
    const dir = i % 2 ? 1 : -1;
    s += op(drop(x + dir * u * spread, y - Math.sin(Math.PI * u) * 12 + u * 14, size, col), 1 - u);
  }
  return s;
}
// Twinkling stars / sparkles at fixed seeded spots.
export function twinkles(p, { n = 6, seed = 4, k = 1, col = '#fefcbf', area = {}, size = 4 } = {}) {
  const { x0 = 10, x1 = 190, y0 = 10, y1 = 80 } = area;
  let s = '';
  for (let i = 0; i < n; i++) {
    const v = 0.5 + 0.5 * Math.sin(TAU * (p * k + rnd(i, seed + 2)));
    s += op(sparkle(lerp(x0, x1, rnd(i, seed)), lerp(y0, y1, rnd(i, seed + 1)), size * (0.5 + 0.5 * v), col), 0.3 + 0.7 * v);
  }
  return s;
}
// Little burst lines around (x, y) (impact, ringing, sparkle).
export function burst(x, y, r0, r1, n, col, w = 2, rot = 0) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = rot + (i * TAU) / n;
    d += `M${x + Math.cos(a) * r0} ${y + Math.sin(a) * r0} L${x + Math.cos(a) * r1} ${y + Math.sin(a) * r1} `;
  }
  return line(d, col, w);
}

// ---------- accessories shared by several characters ----------
// Each is drawn around an anchor point and scale s (1 = mock-up size).

export function santaHat(x, y, s = 1, tip = 0) { // brim centred at (x, y); tip: -1..1 swing
  const tx = x + 26 * s + tip * 8 * s;
  const ty = y - 34 * s + Math.abs(tip) * 4 * s;
  return path(`M${x - 28 * s} ${y} Q${x - 18 * s} ${y - 40 * s} ${x + 4 * s} ${y - 44 * s} Q${tx - 6 * s} ${ty - 6 * s} ${tx} ${ty} Q${x + 14 * s} ${y - 22 * s} ${x + 28 * s} ${y} Z`, '#e53e3e') +
    rect(x - 32 * s, y - 6 * s, 64 * s, 12 * s, '#f7fafc', 6 * s) + circle(tx, ty, 7 * s, '#f7fafc');
}
export function beanie(x, y, s = 1, col = '#e53e3e', stripe = '#f7fafc') {
  return path(`M${x - 30 * s} ${y} Q${x - 30 * s} ${y - 38 * s} ${x} ${y - 38 * s} Q${x + 30 * s} ${y - 38 * s} ${x + 30 * s} ${y} Z`, col) +
    rect(x - 32 * s, y - 9 * s, 64 * s, 13 * s, stripe, 5 * s) + line(`M${x - 26 * s} ${y - 3 * s} H${x + 26 * s}`, col, 2 * s, 'stroke-dasharray="3 3"') +
    circle(x, y - 40 * s, 8 * s, stripe);
}
export function scarf(x, y, w, s = 1, sway = 0, col = '#e53e3e', col2 = '#f7fafc') {
  const tail = `M${x + w * 0.4} ${y} q${2 * s + sway * 6 * s} ${16 * s} ${-2 * s + sway * 10 * s} ${30 * s} l${10 * s} ${-2 * s} q${sway * 4 * s} ${-14 * s} ${2 * s} ${-28 * s} Z`;
  return path(`M${x - w} ${y - 6 * s} Q${x} ${y + 6 * s} ${x + w} ${y - 6 * s} L${x + w} ${y + 4 * s} Q${x} ${y + 16 * s} ${x - w} ${y + 4 * s} Z`, col) +
    path(tail, col) + line(`M${x - w * 0.5} ${y - 0.5 * s} v${8 * s} M${x} ${y + 1 * s} v${9 * s} M${x + w * 0.5} ${y - 0.5 * s} v${8 * s}`, col2, 2.4 * s);
}
export function sunglasses(x, y, s = 1, glint = -1) { // centre between lenses; glint 0..1 sweeps a shine
  let sh = '';
  if (glint >= 0 && glint <= 1) {
    const gx = x - 26 * s + glint * 52 * s;
    sh = `<clipPath id="sgc"><rect x="${x - 25 * s}" y="${y - 8 * s}" width="${50 * s}" height="${18 * s}"/></clipPath>` +
      `<g clip-path="url(#sgc)">${path(`M${gx} ${y - 10 * s} l${6 * s} 0 l${-10 * s} ${22 * s} l${-6 * s} 0 Z`, '#ffffff', 'opacity="0.7"')}</g>`;
  }
  return line(`M${x - 30 * s} ${y - 3 * s} H${x + 30 * s}`, DARK, 3 * s) +
    path(`M${x - 25 * s} ${y - 5 * s} h${21 * s} q0 ${16 * s} ${-10 * s} ${16 * s} q${-11 * s} 0 ${-11 * s} ${-16 * s} Z`, DARK) +
    path(`M${x + 4 * s} ${y - 5 * s} h${21 * s} q0 ${16 * s} ${-10 * s} ${16 * s} q${-11 * s} 0 ${-11 * s} ${-16 * s} Z`, DARK) + sh;
}
export function umbrella(x, y, s = 1, col = '#e53e3e', col2 = '#f6c945', tilt = 0) { // canopy top centre (x, y), handle goes down
  const c = `M${-40 * s} 0 Q${-40 * s} ${-34 * s} 0 ${-36 * s} Q${40 * s} ${-34 * s} ${40 * s} 0 Q${30 * s} ${-6 * s} ${20 * s} 0 Q${10 * s} ${-6 * s} 0 0 Q${-10 * s} ${-6 * s} ${-20 * s} 0 Q${-30 * s} ${-6 * s} ${-40 * s} 0 Z`;
  const mid = `M${-20 * s} 0 Q${-14 * s} ${-26 * s} 0 ${-36 * s} Q${14 * s} ${-26 * s} ${20 * s} 0 Q${10 * s} ${-6 * s} 0 0 Q${-10 * s} ${-6 * s} ${-20 * s} 0 Z`;
  return g(line(`M0 ${-36 * s} V${46 * s} q0 ${8 * s} ${-7 * s} ${8 * s} q${-6 * s} 0 ${-6 * s} ${-6 * s}`, '#4a3b2a', 3 * s) + path(c, col) + path(mid, col2) + circle(0, -38 * s, 2.5 * s, '#4a3b2a'),
    `translate(${x} ${y + 36 * s}) rotate(${tilt})`);
}
export function partyHat(x, y, s = 1, rot = 0) { // base centre (x, y)
  return g(path(`M${-16 * s} 0 L0 ${-40 * s} L${16 * s} 0 Z`, '#9f7aea') +
    line(`M${-11 * s} ${-12 * s} L${7 * s} ${-26 * s} M${-6 * s} ${-2 * s} L${13 * s} ${-16 * s}`, '#f6c945', 3.5 * s) +
    circle(0, -41 * s, 5 * s, '#f56565') + ellipse(0, 0, 17 * s, 3.5 * s, '#ed64a6'), `translate(${x} ${y}) rotate(${rot})`);
}
export function hardHat(x, y, s = 1) { // brim centre (x, y)
  return path(`M${-30 * s + x} ${y} Q${-28 * s + x} ${y - 34 * s} ${x} ${y - 34 * s} Q${28 * s + x} ${y - 34 * s} ${30 * s + x} ${y} Z`, '#f6c945') +
    rect(x - 36 * s, y - 5 * s, 72 * s, 8 * s, '#ecb22e', 4 * s) + rect(x - 4 * s, y - 36 * s, 8 * s, 32 * s, '#ecb22e', 3 * s);
}
export function mug(x, y, s = 1, col = '#f7fafc', drink = '#6b4226') { // bottom centre (x, y)
  return path(`M${x + 12 * s} ${y - 20 * s} q${10 * s} 0 ${10 * s} ${8 * s} q0 ${8 * s} ${-10 * s} ${8 * s}`, 'none', `stroke="${col}" stroke-width="${4 * s}"`) +
    path(`M${x - 13 * s} ${y - 26 * s} h${26 * s} l${-2 * s} ${24 * s} q0 ${2 * s} ${-2 * s} ${2 * s} h${-18 * s} q${-2 * s} 0 ${-2 * s} ${-2 * s} Z`, col) +
    ellipse(x, y - 25 * s, 12 * s, 3 * s, drink) + rect(x - 12 * s, y - 15 * s, 24 * s, 4 * s, '#e53e3e');
}
// Wavy steam lines rising from (x, y).
export function steam(p, x, y, { n = 3, col = '#e2e8f0', h = 22, k = 1 } = {}) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const u = fract(p * k + i / n);
    const xx = x + (i - (n - 1) / 2) * 7;
    const yy = y - u * 14;
    const o = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
    s += op(line(`M${xx} ${yy} q${-5} ${-h / 4} 0 ${-h / 2} q${5} ${-h / 4} 0 ${-h / 2}`, col, 2.6), o * 0.9);
  }
  return s;
}
export function popcornBucket(x, y, s = 1) { // bottom centre (x, y)
  let st = '';
  for (let i = 0; i < 4; i++) st += path(`M${x - 18 * s + i * 9 * s} ${y - 34 * s} h${4.5 * s} l${-0.5 * s} ${34 * s} h${-3.5 * s} Z`, '#e53e3e');
  let kernels = '';
  for (let i = 0; i < 7; i++) kernels += circle(x - 16 * s + i * 5.3 * s, y - 36 * s - (i % 2) * 4 * s, 5 * s, i % 3 ? '#fffbea' : '#faf089');
  return kernels + path(`M${x - 20 * s} ${y - 34 * s} h${40 * s} l${-5 * s} ${34 * s} h${-30 * s} Z`, '#f7fafc') + st;
}
export function kernel(x, y, s = 1) {
  return circle(x, y, 4 * s, '#fffbea') + circle(x + 2.5 * s, y - 2 * s, 3 * s, '#fffbea') + circle(x + 0.5 * s, y + 1 * s, 1.6 * s, '#faf089');
}
export function cake(x, y, s = 1, flame = 1) { // bottom centre (x, y); flame 0..1 flicker
  return ellipse(x, y, 30 * s, 5 * s, '#e2e8f0') +
    rect(x - 24 * s, y - 26 * s, 48 * s, 24 * s, '#f6ad55', 5 * s) +
    path(`M${x - 24 * s} ${y - 20 * s} q${6 * s} ${8 * s} ${12 * s} 0 q${6 * s} ${8 * s} ${12 * s} 0 q${6 * s} ${8 * s} ${12 * s} 0 q${6 * s} ${8 * s} ${12 * s} 0 V${y - 24 * s} q0 ${-4 * s} ${-4 * s} ${-4 * s} h${-40 * s} q${-4 * s} 0 ${-4 * s} ${4 * s} Z`, '#fbb6ce') +
    rect(x - 2.5 * s, y - 40 * s, 5 * s, 14 * s, '#63b3ed', 1.5 * s) +
    path(`M${x} ${y - 52 * s - flame * 2 * s} q${4.5 * s} ${6 * s} 0 ${10 * s} q${-4.5 * s} ${-4 * s} 0 ${-10 * s} Z`, '#f6c945') +
    ellipse(x, y - 45 * s, 1.6 * s, 3 * s * (0.7 + 0.3 * flame), '#f56565');
}
export function pumpkin(x, y, s = 1, glow = 1, face = true) { // bottom centre (x, y)
  const body = ellipse(x - 12 * s, y - 18 * s, 14 * s, 18 * s, '#dd6b20') + ellipse(x + 12 * s, y - 18 * s, 14 * s, 18 * s, '#dd6b20') +
    ellipse(x, y - 18 * s, 15 * s, 19 * s, '#ed8936') + path(`M${x - 2 * s} ${y - 36 * s} q${2 * s} ${-8 * s} ${7 * s} ${-10 * s} l${1 * s} ${3 * s} q${-4 * s} ${2 * s} ${-4 * s} ${8 * s} Z`, '#48bb78');
  if (!face) return body;
  const fc = glow > 0.5 ? '#fefcbf' : '#f6c945';
  return body + path(`M${x - 14 * s} ${y - 24 * s} l${5 * s} ${-7 * s} l${5 * s} ${7 * s} Z M${x + 4 * s} ${y - 24 * s} l${5 * s} ${-7 * s} l${5 * s} ${7 * s} Z`, fc) +
    path(`M${x - 15 * s} ${y - 14 * s} q${15 * s} ${12 * s} ${30 * s} 0 l${-5 * s} ${2 * s} l${-3 * s} ${-3 * s} l${-4 * s} ${4 * s} l${-3 * s} ${-3 * s} l${-3 * s} ${3 * s} l${-4 * s} ${-4 * s} l${-3 * s} ${3 * s} Z`, fc);
}
export function bat(x, y, s = 1, flap = 0, col = '#2d3748') { // flap -1..1
  const w = 8 * s * flap;
  return path(`M${x} ${y} q${-6 * s} ${-4 * s - w} ${-16 * s} ${-2 * s - w} q${4 * s} ${3 * s} ${2 * s} ${8 * s} q${4 * s} ${-3 * s} ${6 * s} 0 q${2 * s} ${-2 * s} ${8 * s} ${-6 * s} Z` +
    `M${x} ${y} q${6 * s} ${-4 * s - w} ${16 * s} ${-2 * s - w} q${-4 * s} ${3 * s} ${-2 * s} ${8 * s} q${-4 * s} ${-3 * s} ${-6 * s} 0 q${-2 * s} ${-2 * s} ${-8 * s} ${-6 * s} Z`, col) +
    ellipse(x, y + 1 * s, 3.5 * s, 4.5 * s, col);
}
export function gift(x, y, s = 1, col = '#48bb78', ribbon = '#f6c945') { // bottom centre
  return rect(x - 16 * s, y - 26 * s, 32 * s, 26 * s, col, 2 * s) + rect(x - 18 * s, y - 32 * s, 36 * s, 8 * s, col, 2 * s) +
    rect(x - 3 * s, y - 32 * s, 6 * s, 32 * s, ribbon) +
    path(`M${x} ${y - 32 * s} q${-14 * s} ${-12 * s} ${-12 * s} ${-2 * s} Z M${x} ${y - 32 * s} q${14 * s} ${-12 * s} ${12 * s} ${-2 * s} Z`, ribbon);
}
export function swimRing(x, y, s = 1) { // centre (x, y), seen slightly from above
  let stripes = '';
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + 0.4;
    stripes += path(`M${x + Math.cos(a) * 36 * s} ${y + Math.sin(a) * 9 * s} l${Math.cos(a) * 9 * s} ${Math.sin(a) * 3 * s}`, 'none', `stroke="#f7fafc" stroke-width="${8 * s}"`);
  }
  return ellipse(x, y, 46 * s, 13 * s, '#f56565') + stripes;
}
export function thermometer(x, y, s = 1, level = 0.5, col = '#f56565') { // bulb centre (x, y)
  return rect(x - 4 * s, y - 34 * s, 8 * s, 34 * s, '#f7fafc', 4 * s) + circle(x, y, 7 * s, '#f7fafc') +
    rect(x - 2 * s, y - 4 * s - 26 * s * level, 4 * s, 4 * s + 26 * s * level, col, 2 * s) + circle(x, y, 5 * s, col);
}
export function wifi(x, y, s = 1, bars = 3, on = '#f7fafc', off = '#4a5568') { // dot at (x, y)
  let r = circle(x, y, 3 * s, bars >= 1 ? on : off);
  for (let i = 1; i <= 3; i++) {
    const rr = 8 * s * i;
    r += line(`M${x - rr * 0.72} ${y - rr * 0.7} A${rr} ${rr} 0 0 1 ${x + rr * 0.72} ${y - rr * 0.7}`, bars > i ? on : off, 3.2 * s);
  }
  return r;
}
export function gear(x, y, r, col, rot = 0, teeth = 8) {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = rot + (i * Math.PI) / teeth;
    const a1 = rot + ((i + 1) * Math.PI) / teeth;
    const rr = i % 2 ? r * 0.78 : r;
    d += `${i ? 'L' : 'M'}${x + Math.cos(a0) * rr} ${y + Math.sin(a0) * rr} L${x + Math.cos(a1) * rr} ${y + Math.sin(a1) * rr} `;
  }
  return path(d + 'Z', col) + circle(x, y, r * 0.32, '#2d3748');
}
export function warning(x, y, s = 1, col = '#f6c945') { // triangle with "!", centre (x, y)
  return path(`M${x} ${y - 16 * s} L${x + 17 * s} ${y + 13 * s} H${x - 17 * s} Z`, col, `stroke="${col}" stroke-width="${4 * s}" stroke-linejoin="round"`) +
    glyphBang(x, y - 7 * s, 17 * s, DARK);
}
export function magnifier(x, y, s = 1, rot = 40) { // lens centre (x, y)
  return g(line(`M${18 * s} 0 H${42 * s}`, '#6b4226', 7 * s) + circle(0, 0, 18 * s, '#bee3f8', `fill-opacity="0.35" stroke="#2d3748" stroke-width="${5 * s}"`) +
    path(`M${-10 * s} ${-6 * s} q${4 * s} ${-6 * s} ${10 * s} ${-6 * s}`, 'none', `stroke="#ffffff" stroke-width="${2.5 * s}" stroke-linecap="round"`), `translate(${x} ${y}) rotate(${rot})`);
}
export function sun(x, y, r, rot = 0, col = '#f6c945', rays = 10) {
  let d = '';
  for (let i = 0; i < rays; i++) {
    const a = rot + (i * TAU) / rays;
    d += `M${x + Math.cos(a) * r * 1.3} ${y + Math.sin(a) * r * 1.3} L${x + Math.cos(a) * r * 1.7} ${y + Math.sin(a) * r * 1.7} `;
  }
  return line(d, col, r * 0.18) + circle(x, y, r, col);
}
export function moon(x, y, r, col = '#fefcbf', bg = '#1b2130') {
  return circle(x, y, r, col) + circle(x + r * 0.45, y - r * 0.25, r * 0.85, bg);
}
export function firework(x, y, r, u, col, n = 10) { // u 0..1 life of the burst
  if (u <= 0 || u >= 1) return '';
  const e = 1 - (1 - u) * (1 - u);
  const o = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
  let d = '';
  let dots = '';
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    const r0 = r * e * 0.55;
    const r1 = r * e;
    d += `M${x + Math.cos(a) * r0} ${y + Math.sin(a) * r0} L${x + Math.cos(a) * r1} ${y + Math.sin(a) * r1} `;
    dots += circle(x + Math.cos(a) * r1 * 1.12, y + Math.sin(a) * r1 * 1.12 + u * 4, 1.6, col);
  }
  return op(line(d, col, 2.2) + dots, o);
}
export function hourglassClock(x, y, r, hand, col = '#f7fafc') { // clock face, hand 0..1 turn
  const a = hand * TAU - Math.PI / 2;
  return circle(x, y, r, col, `stroke="#2d3748" stroke-width="${r * 0.14}"`) +
    line(`M${x} ${y} L${x + Math.cos(a) * r * 0.75} ${y + Math.sin(a) * r * 0.75} M${x} ${y} L${x} ${y - r * 0.5}`, '#2d3748', r * 0.12) +
    circle(x, y, r * 0.1, '#2d3748');
}
