/**
 * Draws the ten frames of the horse and its rider, which cross the screen when someone presses H.
 *
 *   npm run horse
 *
 * The movement comes from src/lib/horse/gait.ts and the drawings go to src/media/rider.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const src = readFileSync(path.join(root, 'src/lib/horse/gait.ts'), 'utf8');
const FRAMES = JSON.parse(src.match(/FRAMES[^=]*= (\[[\s\S]*?\n\]);/)[1].replace(/,(\s*\])/g, '$1'));
const out = path.join(root, 'src/media/rider');

/* ---------- vectors ---------- */
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const rot = (a, r) => [a[0] * Math.cos(r) - a[1] * Math.sin(r), a[0] * Math.sin(r) + a[1] * Math.cos(r)];
/** a frame of reference with its x axis from a to b, y to the right hand side, which is down when x goes right */
const axis = (a, b) => { const x = unit(sub(b, a)); return (u, v) => [a[0] + x[0] * u - x[1] * v, a[1] + x[1] * u + x[0] * v]; };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/* ---------- curves ---------- */
function spline(p, closed = false, n = 9) {
  const r = [];
  const at = (i) => closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))];
  const last = closed ? p.length : p.length - 1;
  for (let i = 0; i < last; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // centripetal, so tight corners do not make loops
    const ta = 0, tb = ta + Math.sqrt(len(sub(b, a)) || .01), tc = tb + Math.sqrt(len(sub(c, b)) || .01), td = tc + Math.sqrt(len(sub(d, c)) || .01);
    for (let k = 0; k < n; k++) {
      const t = tb + (tc - tb) * k / n;
      const A1 = mix(a, b, (t - ta) / (tb - ta)), A2 = mix(b, c, (t - tb) / (tc - tb)), A3 = mix(c, d, (t - tc) / (td - tc));
      const B1 = mix(A1, A2, (t - ta) / (tc - ta)), B2 = mix(A2, A3, (t - tb) / (td - tb));
      r.push(mix(B1, B2, (t - tb) / (tc - tb)));
    }
  }
  if (!closed) r.push(p[p.length - 1]);
  return r;
}
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const thin = (p, e = .13) => { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]], n = sub(b, a), l = len(n); let m = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const v = sub(p[i], a); const d = l < .01 ? len(v) : Math.abs(v[0] * n[1] - v[1] * n[0]) / l; if (d > m) { m = d; at = i; } }
  return m > e ? [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)] : [a, b]; };
const n10 = (v) => (v / 10).toString().replace(/^(-?)0\./, '$1.');
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
// always in the same direction, so shapes of one color can share a path without opening holes
const poly = (raw) => { const p = thin(area(raw) < 0 ? raw.slice().reverse() : raw).map((q) => [Math.round(q[0] * 10), Math.round(q[1] * 10)]); let d = `M${n10(p[0][0])} ${n10(p[0][1])}l`;
  for (let i = 1; i < p.length; i++) { const [x, y] = [n10(p[i][0] - p[i - 1][0]), n10(p[i][1] - p[i - 1][1])]; d += (i > 1 && !x.startsWith('-') ? ' ' : '') + x + (y.startsWith('-') ? '' : ' ') + y; } return d + 'z'; };
const shape = (p) => poly(spline(p, true, 6));
/** an ink stroke: thin at the ends, thick where the brush presses */
function ink(points, w = 2.4, { from = .15, to = .1, peak = .5, wob = .18 } = {}) {
  const c = spline(points, false, 7), L = [], R = [];
  const phase = rnd() * 6;
  c.forEach((q, i) => {
    const t = i / (c.length - 1);
    const d = unit(sub(c[Math.min(c.length - 1, i + 1)], c[Math.max(0, i - 1)]));
    const rise = t < peak ? from + (1 - from) * Math.sin((t / peak) * Math.PI / 2) : to + (1 - to) * Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2);
    const h = w / 2 * rise * (1 + wob * Math.sin(t * 9 + phase));
    L.push([q[0] - d[1] * h, q[1] + d[0] * h]); R.push([q[0] + d[1] * h, q[1] - d[0] * h]);
  });
  return poly([...L, ...R.reverse()]);
}
/** outline of a limb. stations: [point, width on the front side, width on the back side] */
function limb(st) {
  const L = [], R = [];
  st.forEach(([p, a, b], i) => {
    const d1 = unit(sub(p, st[Math.max(0, i - 1)][0])), d2 = unit(sub(st[Math.min(st.length - 1, i + 1)][0], p));
    let d = unit(add(i ? d1 : d2, i < st.length - 1 ? d2 : d1)); if (!len(d)) d = d2;
    // the left side of a limb that goes down is the front of a horse that runs to the right
    L.push([p[0] + d[1] * a, p[1] - d[0] * a]); R.push([p[0] - d[1] * b, p[1] + d[0] * b]);
  });
  return { front: L, back: R, all: [...L, ...R.slice().reverse()] };
}
const el = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;

const inside = (q, o) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) if ((o[i][1] > q[1]) !== (o[j][1] > q[1]) && q[0] < (o[j][0] - o[i][0]) * (q[1] - o[i][1]) / (o[j][1] - o[i][1]) + o[i][0]) c = !c; return c; };
/* ---------- palette ---------- */
const C = { ink: '#21130d', coat: '#a1552c', shade: '#6f3219', light: '#cd8046', far: '#5d2b17', point: '#2b1a14', pointLight: '#4a3026', white: '#f6ecdc', whiteShade: '#d9c8b2', hoof: '#3a2b24',
  mane: '#241510', maneLight: '#5a3524', leather: '#7a451f', leatherDark: '#4a2812', cloth: '#b8402c', clothDark: '#862a1e', shirt: '#e9dfc9', shirtShade: '#bfae90', vest: '#3f5a44', vestDark: '#2a3f30', jeans: '#3d5670', jeansDark: '#28394d', skin: '#b87a50', skinDark: '#8c5536', hat: '#d9b98a', hatDark: '#a98250', band: '#5a3218' };

export function drawFrame(f) {
  seed = 11 + f * 0; // the same hand in every frame, so lines do not flicker
  const k = FRAMES[f], ph = f / 10 * Math.PI * 2;
  const far = [], body = [], lines = [];
  const T = axis(k[3], k[2]), LT = len(sub(k[2], k[3]));
  // the neck is steadier than the traced points and the head keeps one size
  const N = axis(k[2], k[1]), LN = len(sub(k[1], k[2]));
  const hd = unit(sub(k[0], k[1]));
  const poll = add(k[1], [2, 1]);
  const H = axis(poll, add(poll, hd, 60));

  /* ----- legs ----- */
  const hind = (i, near) => {
    const [s, h, t, g] = [k[i], k[i + 1], k[i + 2], k[i + 3]];
    const hip = T(near ? -2 : 4, 26), z = near ? 1 : .9;
    const past = mix(t, g, .5);
    const st = [[hip, 24 * z, 27 * z], [mix(hip, s, .55), 22 * z, 23 * z], [s, 14 * z, 15 * z], [mix(s, h, .5), 8.5 * z, 9 * z], [mix(s, h, .86), 5.5 * z, 7 * z], [h, 5.6 * z, 6.8 * z], [mix(h, t, .22), 4.6 * z, 4.8 * z], [mix(h, t, .7), 3.7 * z, 3.9 * z], [t, 4.6 * z, 5.4 * z], [past, 3.4 * z, 3.8 * z]];
    return { ...limb(st), st, hoof: hoof(t, g, z), from: h, to: t, fet: t, hock: h, knee: null };
  };
  const fore = (i, near) => {
    const [e, n, t, g] = [k[i], k[i + 1], k[i + 2], k[i + 3]];
    const sh = T(LT + (near ? 6 : 12), 40), z = near ? 1 : .9;
    const past = mix(t, g, .5);
    const st = [[sh, 17 * z, 17 * z], [e, 11 * z, 11.5 * z], [mix(e, n, .4), 8.6 * z, 8 * z], [mix(e, n, .82), 5.4 * z, 5.2 * z], [n, 5.8 * z, 5 * z], [mix(n, t, .22), 4.2 * z, 4 * z], [mix(n, t, .7), 3.4 * z, 3.8 * z], [t, 4.4 * z, 5.2 * z], [past, 3.3 * z, 3.7 * z]];
    return { ...limb(st), st, hoof: hoof(t, g, z), from: n, to: t, fet: t, hock: null, knee: n };
  };
  function hoof(t, g, z) {
    const a = axis(t, g), l = Math.max(13, Math.min(18, len(sub(g, t))));
    // the hoof opens towards the ground
    return [a(l * .42, -3.8 * z), a(l * .5, 4.2 * z), a(l * 1.02, 6.4 * z), a(l * 1.12, -4.6 * z)];
  }
  const hoofPath = (p) => poly([p[0], mix(p[0], p[1], .5), p[1], mix(p[1], p[2], .5), p[2], p[3]]);
  const dark = (leg) => { // black points of a bay horse, from the knee or hock down
    const cut = leg.hock ? 4 : 3;
    const l = limb(leg.st.slice(cut));
    return shape([...l.front, ...l.back.slice().reverse()]);
  };
  const farHind = hind(18, false), farFore = fore(10, false), nearHind = hind(14, true), nearFore = fore(6, true);

  /* ----- trunk, neck and head in one outline ----- */
  const top = [T(-34, 8), T(-20, 0), T(-4, -4), T(16, -3), T(36, 1.5), T(LT * .62, 3), T(LT * .84, -1), T(LT + 1, -5), N(LN * .3, -7), N(LN * .62, -9.5), N(LN * .9, -7), H(-3, -6)];
  const face = [H(7, -9.5), H(18, -9.5), H(32, -7), H(46, -5.5), H(56, -5.6), H(62, -2.5), H(64, 3), H(62, 8.2), H(57, 10), H(54, 13), H(49, 12.6), H(43, 10.6), H(33, 13), H(24, 18.6), H(14, 20.5), H(6, 18)];
  const under = [mix(H(2, 20), N(LN * .72, 21), .5), N(LN * .5, 27), T(LT + 26, 20), T(LT + 30, 36), T(LT + 22, 54), T(LT + 2, 64)];
  const belly = [T(LT * .74, 68), T(LT * .5, 68), T(LT * .26, 62), T(6, 52), T(-14, 50)];
  const rear = [T(-34, 40), T(-39, 24)];
  const outline = [...top, ...face, ...under, ...belly, ...rear];
  const bodyD = shape(outline);

  /* ----- far side ----- */
  for (const leg of [farHind, farFore]) {
    far.push(el(shape(leg.all), C.far), el(dark(leg), C.point), el(hoofPath(leg.hoof), C.hoof));
    far.push(el(ink(leg.front.slice(2), 1.7), C.ink), el(ink(leg.back.slice(2), 1.9), C.ink), el(ink([...leg.hoof.slice(1), leg.hoof[0]], 1.4), C.ink));
  }

  /* ----- tail ----- */
  const root = T(-34, 9), tip = k[5];
  const dir = Math.atan2(tip[1] - root[1], tip[0] - root[0]);
  const lock = (o, ang, l, w, lag, sw = 1, curl = .3) => {
    const pts = [o]; let a = ang, p = o; const n = 6;
    for (let i = 1; i <= n; i++) { a += (Math.sin(ph - lag - i * .75) * .2 * sw) + curl / n * Math.sin(i / n * Math.PI * 1.4); p = add(p, [Math.cos(a), Math.sin(a)], l / n); pts.push(p); }
    return ink(pts, w, { from: .45, to: .02, peak: .35, wob: .1 });
  };
  const tail = [];
  for (let i = 0; i < 17; i++) { const s = i / 16 - .5; tail.push(el(lock(add(root, [rnd() * 3, s * 7]), dir + s * .5 + (rnd() - .5) * .16, 92 + rnd() * 34 - Math.abs(s) * 34, 8.5 - Math.abs(s) * 5, .2 + s * .9 + rnd() * .3, 1, -.35), C.mane)); }
  for (let i = 0; i < 6; i++) { const s = i / 5 - .5; tail.push(el(lock(add(root, [0, s * 4]), dir + s * .34, 78 + rnd() * 24, 1.7, .2 + s * .8, 1, -.35), C.maneLight)); }

  /* ----- near side ----- */
  const id = `b${f}`;
  body.push(el(bodyD, C.coat), el(shape(nearHind.all), C.coat), el(shape(nearFore.all), C.coat));
  const clip = `<clipPath id="${id}"><path d="${bodyD}"/><path d="${shape(nearHind.all)}"/><path d="${shape(nearFore.all)}"/></clipPath>`;
  const tone = [];
  // shade under the belly, the neck, the jaw and behind the thigh
  tone.push(el(shape([T(-44, 22), T(-28, 34), T(-6, 46), T(18, 48), T(LT * .5, 52), T(LT * .8, 50), T(LT + 4, 44), T(LT + 12, 24), N(LN * .4, 14), N(LN * .72, 13), H(10, 14), H(24, 13), H(30, 24), N(LN * .4, 40), T(LT + 40, 40), T(LT + 10, 84), T(20, 90), T(-60, 80)]), C.shade));
  tone.push(el(shape([nearHind.back[0], nearHind.back[1], nearHind.back[2], nearHind.back[3], nearHind.back[4], mix(nearHind.back[3], nearHind.front[3], .45), mix(nearHind.back[2], nearHind.front[2], .4), mix(nearHind.back[1], nearHind.front[1], .3)]), C.shade));
  tone.push(el(shape([mix(nearHind.front[2], nearHind.back[2], .2), T(16, 40), T(9, 26), T(20, 40), T(24, 60), nearHind.front[2]]), C.shade));
  tone.push(el(shape([nearFore.back[0], nearFore.back[1], nearFore.back[2], nearFore.back[3], mix(nearFore.back[2], nearFore.front[2], .45), mix(nearFore.back[1], nearFore.front[1], .45), mix(nearFore.back[0], nearFore.front[0], .3)]), C.shade));
  // light from above, in brush strokes
  tone.push(el(ink([T(-24, 9), T(-8, 5), T(10, 7), T(24, 12)], 9, { from: .1, to: .05 }), C.light));
  tone.push(el(ink([T(-24, 20), T(-14, 18), T(-6, 24), T(-6, 34)], 6, { from: .1, to: .05 }), C.light));
  tone.push(el(ink([T(LT + 2, 14), T(LT + 9, 22), T(LT + 10, 34), T(LT + 5, 44)], 7, { from: .1, to: .05 }), C.light));
  tone.push(el(ink([N(LN * .2, 6), N(LN * .5, 5), N(LN * .8, 6)], 6, { from: .1, to: .05 }), C.light));
  tone.push(el(ink([H(9, 6), H(15, 9.5), H(21, 9)], 6, { from: .2, to: .1 }), C.light));
  tone.push(el(ink([T(30, 28), T(44, 33), T(60, 30)], 5, { from: .05, to: .05 }), C.light));
  // blaze and dark muzzle
  tone.push(el(shape([H(50, -8), H(58, -8), H(70, 0), H(66, 14), H(54, 16), H(50, 9), H(52, 2)]), C.point));
  tone.push(el(shape([H(8, -12), H(20, -12), H(36, -10), H(52, -9), H(56, -3), H(48, -1.5), H(36, -3.5), H(22, -4.6), H(12, -5)]), C.white));

  /* ----- lower legs and hooves ----- */
  const low = [];
  for (const leg of [nearHind, nearFore]) {
    low.push(el(dark(leg), C.point), el(hoofPath(leg.hoof), C.hoof));
    const m = leg.st.slice(leg.hock ? 5 : 4).map(([p]) => p);
    low.push(el(ink(m.slice(0, 4), 1.6), C.pointLight));
  }

  /* ----- lines ----- */
  const L = (p, w, o) => lines.push(el(ink(p, w, o), C.ink));
  L([T(-36, 14), T(-22, 0), T(-4, -4.6), T(16, -3.4), T(34, 1)], 3.4);
  L([T(LT * .84, -1), T(LT + 1, -5.4), N(LN * .3, -7.4)], 2.6);
  L([H(4, -9), H(18, -9.8), H(32, -7.4), H(46, -6), H(57, -5.8), H(62.6, -2.4), H(64.4, 3), H(62.4, 8.4), H(57, 10.4)], 2.6, { peak: .75, to: .3 });
  L([H(58, 10), H(54, 13.4), H(48.5, 13), H(43, 10.8), H(33, 13.2), H(24, 18.9), H(14, 20.8), H(5, 17), H(3, 9)], 2.8, { peak: .7, to: .05 });
  L([mix(H(4, 21), N(LN * .72, 21), .5), N(LN * .5, 27.4), T(LT + 26.4, 20), T(LT + 30.4, 36), T(LT + 22, 54)], 3.4, { peak: .6 });
  L([T(LT - 2, 66), T(LT * .74, 68.6), T(LT * .5, 68.6), T(LT * .26, 62.6), T(10, 54)], 3.4, { peak: .4 });
  { const solids = [spline(outline, true, 6), spline(nearHind.all, true, 6)];
    const from = T(-18, 24), to = nearHind.st[2][0], d = unit(sub(to, from)), back = [-d[1], d[0]];
    const edge = [.12, .34, .56, .78].map((t) => { let q = mix(from, to, t); while (solids.some((o) => inside(q, o))) q = add(q, back, .6); return q; });
    L([T(-35, 12), ...edge, nearHind.back[2], nearHind.back[3]], 3.2, { peak: .35 }); }
  // hind leg
  L(nearHind.back.slice(2), 2.8, { peak: .4 }); L([T(14, 34), T(18, 46), ...nearHind.front.slice(2)], 2.8, { peak: .4 });
  L(nearFore.front.slice(1), 2.8, { peak: .35 }); L(nearFore.back.slice(1), 2.8, { peak: .35 });
  L([T(LT + 20, 50), nearFore.front[1]], 2.4);
  for (const leg of [nearHind, nearFore]) { L([...leg.hoof.slice(1), leg.hoof[0], leg.hoof[1]], 1.8, { from: .5, to: .5 }); }
  const S = (p, w = .9) => lines.push(`<path d="${ink(p, w, { from: .3, to: .1 })}" fill="${C.ink}" opacity=".55"/>`);
  S([T(-44, 10), T(-26, -5), T(-4, -8.4), T(18, -6)]); S([T(LT + 33, 18), T(LT + 34.6, 36), T(LT + 24, 58)]); S([T(LT * .8, 72), T(LT * .5, 72.4), T(LT * .2, 65)]);
  S([H(12, -12.6), H(32, -10.4), H(50, -8.6)], .8); S([add(nearHind.back[1], [-3, 0]), add(nearHind.back[2], [-3, -1]), add(nearHind.back[3], [-2.6, -1])]);
  S([add(nearFore.front[1], [3, -1]), add(nearFore.front[2], [3, -1]), add(nearFore.front[4], [3, 0])]);
  for (let i = 0; i < 5; i++) S([T(LT + 18 - i * 3.4, 30 + i * 3), T(LT + 12 - i * 3.4, 42 + i * 2.6)], .8); // hatching on the shoulder
  for (let i = 0; i < 6; i++) S([T(LT * .3 + i * 6, 56 + (i % 2)), T(LT * .3 + i * 6 - 6, 65)], .8); // and on the belly
  // muscles
  L([T(LT + 1, 6), T(LT + 9, 20), T(LT + 14, 34), T(LT + 11, 46)], 1.8, { peak: .7 });
  L([T(LT - 9, 22), T(LT - 12, 36), T(LT - 4, 50), nearFore.back[1]], 1.9, { peak: .6 });
  L([T(8, 12), T(11, 24), T(15, 36)], 1.6); L([T(-20, 26), T(-17, 40), mix(nearHind.st[1][0], nearHind.st[2][0], .8)], 1.4);
  L([T(LT * .32, 58), T(LT * .46, 60), T(LT * .58, 58)], 1.2);
  L([N(LN * .2, 17), N(LN * .5, 13), N(LN * .78, 10)], 1.4); L([N(LN * .34, 22), N(LN * .56, 17.6)], 1);
  L([H(26, 5), H(37, 6), H(46, 4)], 1.1); L([H(21, 16), H(24.5, 10.5), H(23, 5)], 1.4);
  // mouth, nostril and eye
  L([H(62, 7), H(56, 6.8), H(51.5, 7.8)], 1.5, { from: .4 }); lines.push(el(shape([H(57, -1), H(59.6, -1.6), H(60.6, .8), H(58.6, 2.6), H(57, 1.4)]), '#120a07'));
  const eye = [H(17, -1.8), H(20, -3.4), H(23.4, -1.6), H(21.4, .7), H(18.6, .6)];
  lines.push(el(shape(eye), '#120a07'), `<circle cx="${f1(H(20.8, -1.9)[0])}" cy="${f1(H(20.8, -1.9)[1])}" r=".8" fill="#fff"/>`);
  L([H(14.6, -2.4), H(19, -5), H(24.6, -2.6)], 1.7, { from: .3 }); L([H(15.6, 1.6), H(19.6, 3), H(23.4, 1.6)], .9);

  /* ----- ears, mane and forelock ----- */
  const ear = (u, v, z) => [H(u - 3, v), H(u - 9 * z, v - 9 * z), H(u - 11 * z, v - 16 * z), H(u - 4 * z, v - 11 * z), H(u + 3.4, v - 1)];
  const farEar = el(shape(ear(5, -8, .95)), C.shade) + el(ink([...ear(5, -8, .95)], 1.6), C.ink);
  const nearEar = el(shape(ear(1.5, -5, 1.05)), C.coat) + el(ink([H(-2, -6), H(-8, -14), H(-9.4, -19)], 2.4), C.shade) + el(ink([...ear(1.5, -5, 1.05)], 2.1, { from: .3, to: .3 }), C.ink);
  const mane = [el(ink([T(LT - 4, -4), N(LN * .1, -4), N(LN * .4, -6), N(LN * .7, -8.4), N(LN * .98, -6)], 7.5, { from: .3, to: .5 }), C.mane)];
  const crest = spline([N(LN * .02, -6), N(LN * .3, -7), N(LN * .62, -9.5), N(LN * .92, -7)], false, 8);
  for (let i = 0; i < 26; i++) { const t = i / 25; const o = crest[Math.round(t * (crest.length - 1))]; mane.push(el(lock(add(o, [2, rnd() * 1.6]), Math.PI + .28 - t * .1 + (rnd() - .5) * .34, 27 + rnd() * 17 + t * 7, 5.6 - rnd() * 1.6, t * 1.7 + rnd() * .3, 1.35, .3), C.mane)); }
  for (let i = 0; i < 8; i++) { const t = .08 + i / 8; const o = crest[Math.min(crest.length - 1, Math.round(t * (crest.length - 1)))]; mane.push(el(lock(add(o, [0, 1]), Math.PI + .24 - t * .1 + (rnd() - .5) * .2, 26 + rnd() * 12, 1.4, t * 1.7, 1.35, .3), C.maneLight)); }
  const forelock = [0, 1, 2, 3].map((i) => el(lock(H(2 + i, -9), Math.PI + .1 + i * .22, 15 + rnd() * 6, 3, i * .3, 1.4, .3), C.mane)).join('');

  /* ----- rider ----- */
  const R = [];
  const seat = add(T(LT * .56, -6), [0, Math.sin(ph) * 1.4 - 1]);
  const lean = .5 + Math.sin(ph + 1) * .05; // forward, in radians from the vertical
  const hipP = add(seat, [-5, -10]);
  const kneeP = add(hipP, [31, 27 + Math.sin(ph) * 1]);
  const ankle = add(kneeP, [-15, 37]);
  const toe = add(ankle, [17, 5]);
  const chest = add(hipP, [Math.sin(lean) * 40, -Math.cos(lean) * 40]);
  const neckP = add(hipP, [Math.sin(lean) * 52, -Math.cos(lean) * 52]);
  const headP = add(neckP, [7, -14]);
  const hand = add(N(LN * .34, -9), [-6, -7]);
  const bitP = H(50, 8.6);
  const line = (p, w, o) => el(ink(p, w, o), C.ink);
  // saddle blanket, saddle and girth
  R.push(el(shape([T(LT * .3, 0), T(LT * .56, 1), T(LT * .86, -4), T(LT * .88, 14), T(LT * .82, 30), T(LT * .5, 32), T(LT * .32, 26)]), C.cloth), el(ink([T(LT * .34, 24), T(LT * .5, 28), T(LT * .8, 26)], 3, { from: .7, to: .7 }), C.white), line([T(LT * .3, 2), T(LT * .32, 26), T(LT * .5, 32), T(LT * .82, 30), T(LT * .88, 14)], 2));
  R.push(el(ink([T(LT * .66, 28), T(LT * .68, 50), T(LT * .67, 67)], 5, { from: .9, to: .9 }), C.leatherDark));
  R.push(el(shape([T(LT * .3, -12), T(LT * .36, -4), T(LT * .56, -2), T(LT * .78, -7), T(LT * .82, -15), T(LT * .86, -13), T(LT * .84, 0), T(LT * .74, 12), T(LT * .5, 12), T(LT * .34, 3)]), C.leather), line([T(LT * .34, 3), T(LT * .3, -12), T(LT * .36, -5), T(LT * .56, -3), T(LT * .78, -8), T(LT * .82, -15.4), T(LT * .86, -12)], 2));
  // far arm, thrown up and back
  const sh2 = add(chest, [2, -5]), el2 = add(sh2, [-20 + Math.sin(ph) * 3, -21]), ha2 = add(el2, [-5 + Math.sin(ph + .6) * 6, -26]);
  const armF = limb([[sh2, 7, 7], [mix(sh2, el2, .6), 6, 6], [el2, 5.4, 5.4], [mix(el2, ha2, .84), 4.4, 4.4]]);
  const fist = (p, z = 1) => [add(p, [-4 * z, 2]), add(p, [-3.6 * z, -4]), add(p, [1, -6 * z]), add(p, [4.4 * z, -3]), add(p, [4 * z, 3]), add(p, [0, 5 * z])];
  const palm = axis(add(ha2, unit(sub(ha2, el2)), -6), ha2);
  const open = [palm(-2, -3), palm(5, -5), palm(9, -8.6), palm(11, -7.4), palm(8.4, -3.6), palm(15, -3.8), palm(16, -1.8), palm(16.4, .6), palm(15.4, 3), palm(13, 4.6), palm(6, 5), palm(-2, 3)];
  const farArm = el(shape(open), C.skin) + line([...open, open[0]], 1.5, { from: .5, to: .5 }) + line([palm(9, -1.6), palm(14.6, -1.4)], .8) + line([palm(9, 1), palm(14.6, 1.2)], .8) + el(shape(armF.all), C.shirtShade) + line(armF.front, 2) + line(armF.back, 2);
  // leg
  const leg = limb([[add(hipP, [-3, 1]), 11, 12], [mix(hipP, kneeP, .5), 10, 10], [kneeP, 8, 8], [mix(kneeP, ankle, .45), 7.4, 8.4], [mix(kneeP, ankle, .8), 6.4, 6.6]]);
  const boot = [add(ankle, [-7, -15]), add(ankle, [6, -14]), add(ankle, [7, -4]), add(toe, [-3, -5]), add(toe, [3, -.6]), add(toe, [0, 3]), add(ankle, [4, 4]), add(ankle, [-7, 4.4]), add(ankle, [-6, -4])];
  R.push(el(ink([T(LT * .62, 2), add(kneeP, [-9, 12]), add(ankle, [4, 2])], 2.6, { from: .9, to: .9 }), C.leatherDark));
  const legArt = el(shape(boot), C.leather) + el(shape([add(ankle, [-7, -4]), add(ankle, [2, -2]), add(toe, [0, 0]), add(toe, [0, 3]), add(ankle, [-7, 4.4])]), C.leatherDark) + el(shape(leg.all), C.jeans)
    + el(shape([leg.back[0], leg.back[1], leg.back[2], leg.back[3], leg.back[4], mix(leg.back[3], leg.front[3], .4), mix(leg.back[2], leg.front[2], .45), mix(leg.back[1], leg.front[1], .4)]), C.jeansDark)
    + line([add(hipP, [6, -9]), ...leg.front.slice(1)], 2.6) + line(leg.back, 2.6) + line([add(kneeP, [-7, -3]), add(kneeP, [0, -1]), add(kneeP, [3, 3])], 1.2) + line([add(kneeP, [-8, 3]), add(kneeP, [-2, 4])], 1.1) + line([add(hipP, [6, 1]), add(hipP, [12, 7])], 1.3)
    + line([boot[0], boot[1], boot[2], boot[3], boot[4], boot[5], boot[6], boot[7], boot[8], boot[0]], 2.1, { from: .4, to: .4 })
    + el(ink([add(ankle, [3, 6]), add(ankle, [8, 6.6]), add(ankle, [14, 5.6])], 2.6, { from: .8, to: .8 }), C.ink);
  // torso with a vest over the shirt
  const B = axis(hipP, neckP);
  const torso = [B(-9, -10), B(8, -12), B(24, -13), B(40, -14), B(50, -9), B(53, -2), B(51, 7), B(40, 12.5), B(26, 11.5), B(10, 11), B(-6, 11)];
  const torsoArt = el(shape(torso), C.shirt) + el(shape([B(-5, -10.4), B(8, -12.4), B(24, -13.4), B(40, -14.4), B(49, -9), B(47, -2), B(36, 2), B(18, 4), B(-3, 5)]), C.vest) + el(shape([B(-5, -10.4), B(8, -12.4), B(24, -13.4), B(38, -14.2), B(30, -8), B(14, -6), B(-4, -4)]), C.vestDark)
    + el(ink([B(-5, -11), B(-4, 0), B(-6, 11)], 4.4, { from: .8, to: .8 }), C.leatherDark)
    + line([B(-8, -10), B(8, -12.4), B(24, -13.4), B(40, -14.4), B(50, -9)], 2.8) + line([B(-5, 11), B(10, 11.4), B(26, 12), B(40, 13), B(50, 8)], 2.4) + line([B(-3, 5), B(18, 4), B(36, 2), B(47, -2)], 1.4) + line([B(4, -6), B(10, -2), B(11, 3)], 1.1);
  // scarf, head and hat
  const F = axis(headP, add(headP, rot([1, 0], .1 + Math.sin(ph) * .03)));
  const headArt = el(shape([F(-7, 6), F(-6, 15), F(3, 18), F(6, 9)]), C.skinDark)
    + el(shape([F(-10, 13), F(-3, 10), F(7, 13), F(9, 18), F(2, 21), F(-8, 20)]), C.cloth) + el(lock(F(-8, 16), Math.PI + .1, 17, 6, 0, 1.6, .2), C.cloth) + el(lock(F(-8, 18), Math.PI - .25, 14, 5, .6, 1.6, .2), C.clothDark) + line([F(-10, 14), F(-3, 19), F(5, 19), F(9.6, 15)], 1.5)
    + el(shape([F(-9.5, -8), F(8.6, -8), F(10, -3.4), F(9.8, -1), F(13.4, 3), F(10.6, 4.6), F(11, 7.6), F(10, 9.4), F(9.6, 12.4), F(5, 14), F(-2, 11), F(-6, 7), F(-9.6, 3)]), C.skin)
    + el(shape([F(-9.5, -8), F(-1, -8), F(-1.6, 0), F(1, 7), F(6, 11.4), F(9.4, 12), F(5, 14), F(-2, 11), F(-6, 7), F(-9.6, 3)]), C.skinDark)
    + el(shape([F(-10, -8), F(-2, -8), F(-3, -1), F(-6.4, 5), F(-10, 3)]), C.mane)
    + line([F(9, -7), F(10.2, -3.4), F(10, -1), F(13.8, 3), F(10.8, 4.8), F(11.2, 7.6), F(10, 9.6), F(9.8, 12.6), F(5, 14.4), F(-2, 11.4)], 1.8, { from: .5 })
    + line([F(4.6, -3.6), F(7.4, -4.4), F(9.4, -3.8)], 1.5) + line([F(6.4, -1.2), F(8.6, -1.4)], 1.8, { from: .5, to: .5 }) + line([F(7, 7.2), F(10.6, 7)], 1.3, { from: .3, to: .5 })
    + line([F(-3.4, .6), F(-1.6, 1.4), F(-2.2, 4)], 1.1);
  const Q = axis(F(0, -8), F(10, -9.6 + Math.sin(ph) * .4));
  const hat = el(shape([Q(-27, -3), Q(-16, 0), Q(0, 1.6), Q(16, 0), Q(27, -4.6), Q(19, 3.6), Q(2, 6.4), Q(-15, 5.4)]), C.hatDark) + el(shape([Q(-12.6, 1), Q(-12.4, -10), Q(-9, -18), Q(-3, -17.6), Q(1, -15.8), Q(6, -19), Q(11, -16), Q(12.6, -7), Q(13, 1), Q(0, 3.4)]), C.hat) + el(shape([Q(-12.6, 1), Q(-12.4, -10), Q(-9, -18), Q(-4, -17.6), Q(-6, -8), Q(-4, 2)]), C.hatDark)
    + el(ink([Q(-13, -1.4), Q(0, 1.6), Q(13, -1.6)], 4.4, { from: .9, to: .9 }), C.band)
    + el(shape([Q(-28, -4), Q(-16, 1.4), Q(0, 3.2), Q(16, 1.2), Q(28, -5.4), Q(18, 4), Q(1, 6), Q(-16, 5)]), C.hat)
    + line([Q(-28, -4), Q(-16, 1), Q(0, 3), Q(16, 1), Q(28.6, -5.6), Q(18, 4.4), Q(1, 6.8), Q(-16, 5.4), Q(-28, -4)], 1.9, { from: .5, to: .5 }) + line([Q(-12.8, 0), Q(-12.6, -10), Q(-9, -18.4), Q(-3, -18), Q(1, -16), Q(6, -19.4), Q(11.2, -16.2), Q(12.8, -7), Q(13.2, 0)], 2.4) + line([Q(1, -15.6), Q(0, -10)], 1.2);
  // near arm, with the reins
  const sh1 = B(42, -2), elb = add(mix(sh1, hand, .42), [-3, 14]);
  const arm = limb([[sh1, 9, 8.6], [mix(sh1, elb, .6), 7.4, 7.4], [elb, 6.6, 7], [mix(elb, hand, .5), 5.8, 5.8], [mix(elb, hand, .82), 4.6, 4.6]]);
  const armArt = el(shape(arm.all), C.shirt) + el(shape([arm.back[0], arm.back[1], arm.back[2], arm.back[3], arm.back[4], mix(arm.back[3], arm.front[3], .4), mix(arm.back[2], arm.front[2], .5), mix(arm.back[1], arm.front[1], .35)]), C.shirtShade) + line(arm.front, 2.2) + line(arm.back, 2.4) + line([add(elb, [-4, -4]), add(elb, [2, -3])], 1.1) + line([add(elb, [-2, 1]), add(elb, [4, -1])], 1)
    + el(shape(fist(hand)), C.skin) + line([...fist(hand), fist(hand)[0]], 1.6, { from: .4, to: .4 }) + line([add(hand, [-1, -3]), add(hand, [3.4, -1])], .9);

  /* ----- bridle and reins, always from the bit to the hand ----- */
  const mid = mix(hand, bitP, .5), sag = add(mid, [0, 9 + Math.sin(ph) * 2.4]);
  const rein = (off, w, col) => el(ink([add(hand, [2, off]), sag, bitP], w, { from: .9, to: .9, wob: .05 }), col);
  const strap = (p, w = 2.2) => el(ink(p, w, { from: .9, to: .9, wob: .05 }), C.leatherDark);
  const bridle = strap([H(-1, -7), H(8, 4), H(30, 6.6), bitP]) + strap([H(33, -7.4), H(34.6, 2), H(34, 12.8)]) + strap([H(5, -10), H(8, -4), H(7, 3)]) + strap([H(0, -4), H(5, 9), H(9, 20)], 1.8)
    + `<circle cx="${f1(bitP[0])}" cy="${f1(bitP[1])}" r="2.5" fill="none" stroke="#e8dcc0" stroke-width="1.3"/>`;
  const reins = rein(0, 3.2, C.ink) + rein(0, 1.8, C.leather);

  return `<defs>${clip}</defs>` + tail.join('') + farEar + farArm + far.join('') + body.join('') + `<g clip-path="url(#${id})">${tone.join('')}</g>` + low.join('') + lines.join('') + mane.join('') + nearEar + forelock + bridle + R.join('') + torsoArt + legArt + headArt + hat + reins + armArt;
}
const box = '-235 -290 420 300';
const join = (x) => { let o; do { o = x; x = x.replace(/<path d="([^"]+)" fill="([^"]+)"\/><path d="([^"]+)" fill="\2"\/>/g, '<path d="$1$3" fill="$2"/>'); } while (x !== o); return x; };
const frames = FRAMES.map((_, f) => join(drawFrame(f)));
frames.forEach((s, f) => writeFileSync(`${out}/f${f}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><use href="#a" stroke="#fbf8ef" stroke-width="7" stroke-linejoin="round"/><g id="a">${s}</g></svg>`));
console.log(frames.map((s) => Math.round(s.length / 1024)).join(' '), 'KB');
