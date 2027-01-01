// The snowpack. The whole mountain is a grid of 80 m cells, and every ski run adds its own finer cells of about 100 m.
// Each cell keeps its own mass balance in mm of water: n natural snow, m machine-made snow, q liquid water held in the snow.
// r = density kg/m³, f = part of n that is still fresh, i = ice 0..1, ts = surface temperature °C, tr = skier passes, gr = grooming 0..1.
import { clamp, smooth, DEG } from './util.js';
import { CFG } from './config.js';
import { atHeight, weatherAt } from './weather.js';
export const G = 64, CELL = CFG.site / G, H = CFG.site / 2;
export const cell = () => ({ n: 0, m: 0, q: 0, r: 300, f: 0, i: 0, ts: 0, tr: 0, gr: 0 });
export const swe = c => c.n + c.m + c.q;
export const depth = c => (c.n + c.m + c.q) / c.r * 100; // cm
export const cellAt = (x, z) => clamp(Math.floor((z + H) / CELL), 0, G - 1) * G + clamp(Math.floor((x + H) / CELL), 0, G - 1);
/** Fixed facts of every cell: height, slope, direction, sun side, open ridge or sheltered hollow. */
export function layout(R) {
  const T = R._t, k = G * G, g = R._g || (R._g = { c: null }), a = { y: new Float32Array(k), sl: new Float32Array(k), asp: new Float32Array(k), sun: new Float32Array(k), cv: new Float32Array(k), gx: new Float32Array(k), gz: new Float32Array(k), wood: new Float32Array(k) }, N = R.geo.lat >= 0 ? 1 : -1;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + .5) * CELL - H, z = (j + .5) * CELL - H, q = j * G + i, d = T.grad(x, z, 40), s = Math.hypot(d[0], d[1]); a.y[q] = T.at(x, z); a.gx[q] = d[0]; a.gz[q] = d[1]; a.sl[q] = Math.atan(s) / DEG; a.asp[q] = (Math.atan2(-d[0], d[1]) / DEG + 360) % 360; a.sun[q] = -d[1] / Math.max(.05, s) * N * smooth(2, 24, a.sl[q]); a.cv[q] = clamp((a.y[q] - (T.at(x + 200, z) + T.at(x - 200, z) + T.at(x, z + 200) + T.at(x, z - 200)) / 4) / 24, -1, 1); a.wood[q] = T.forest(x, z, R.geo.dry); }
  Object.assign(g, a); if (!g.c) { g.c = Array.from({ length: k }, cell); g.pool = 0; g.wind = new Float32Array(k); g.melt = new Float32Array(k); } return g;
}
/** Energy for melting, mm of water per hour. sun side +1, shaded side -1. */
export const meltRate = (t, rain, w, n, face, wood = 0) => Math.max(0, t + n.sun * (.5 + .9 * face) * (1 - .45 * wood) - .3) * CFG.meltPerDegDay / 24 + rain * Math.max(0, t) * .0125 + Math.max(0, t) * w * .0022 * (1 - .6 * wood);
/** One step of a cell. sn, rain and melt are mm in this step; h = hours. Returns the water that ran off. Mass in = mass out + change. */
export function step(c, t, sn, rain, melt, h, n, B) {
  let S = c.n + c.m, D = S + c.q > 0 ? (S + c.q) / c.r : 0, out = 0;
  if (sn > 0) { D += sn / clamp(112 + 7 * t, 55, 170); c.n += sn; c.f += sn; S += sn; c.i *= 1 - Math.min(.6, sn * .06); }
  if (S <= 0) { c.q = 0; c.f = 0; c.r = 300; c.i = 0; c.ts = t; if (B) { B.in += rain; B.out += rain; } return rain; }
  if (B) { B.in += sn + rain; }
  const m = Math.min(S, melt); if (m > 0) { const k = 1 - m / S; c.n *= k; c.m *= k; c.q += m; c.f = Math.max(0, c.f - m); D *= k; S -= m; } c.q += rain;
  const hold = .05 * S; if (c.q > hold) { out = (c.q - hold) * Math.min(1, .55 * h); c.q -= out; }
  if (t < -.5 && c.q > 0) { const z = Math.min(c.q, -t * .3 * h); c.q -= z; c.n += z; c.i = clamp(c.i + z / (2.5 + S * .03) * .5); }
  if (S < .4) { out += c.n + c.m + c.q; c.n = c.m = c.q = c.f = 0; c.r = 300; c.i = 0; } else { const M = c.n + c.m + c.q; c.r = clamp(M / Math.max(1e-6, D), 40, 620); const deep = clamp((S - 250) / 500), top = Math.max(c.q > .02 * S ? 460 : t > -3 ? 340 : 270, 270 + 130 * deep); if (c.r < top) c.r += (top - c.r) * (1 - Math.exp(-(c.q > .02 * S ? .02 : t > -3 ? .007 : .003 + .004 * deep) * h)); } // packing changes depth and density, never mass; a deep snowpack also settles under its own weight
  c.f *= Math.exp(-(t > -2 ? .035 : .011) * h); c.ts = Math.min(c.n + c.m > 0 ? 0 : 60, t + 3 * n.sun - (n.up < 0 ? 5 : 0) * (1 - n.cloud)); if (B) B.out += out; return out;
}
/** Snow, wind and melt for the whole mountain. h = hours covered. */
export function mountain(R, n, h, B) {
  const g = R._g, k = G * G, dy = 1 / 1000, a0 = atHeight(n, n.elev), dir = n.dir * DEG, wx = -Math.sin(dir), wz = Math.cos(dir), storm = smooth(4, 17, n.w), blow = smooth(7, 18, n.w); let sum = 0, tot = 0, lee = 0, pool = 0; const E = g.wind, dt = n.t - n.elev * 0;
  // Which cells face the wind: ridges and windward slopes lose snow, hollows and lee slopes gain it.
  for (let q = 0; q < k; q++) { const e = clamp(.75 * (g.gx[q] * wx + g.gz[q] * wz) * 2.2 + .6 * g.cv[q], -1, 1) * (1 - .6 * g.wood[q]); E[q] = e; if (e < 0) lee -= e; }
  const air = n.p > 0 ? 1 : 0, P = new Float32Array(air ? k : 0), T = R._gt || (R._gt = new Float32Array(k)); for (let q = 0; q < k; q++) { const z = (g.y[q] - n.elev) * dy, t = n.t - (n.day || 0) * clamp(z / 1.8, 0, .6) - z * CFG.lapse; T[q] = t; if (air) { const p = n.p * clamp(1.2 + .5 * z, .7, 2) * smooth(2.2, -.6, t), v = p * (1 - .5 * storm * E[q]); P[q] = v; sum += p; tot += v; } }
  const fix = tot > 0 ? sum / tot : 1, share = lee > 0 ? g.pool / lee : 0; g.pool = lee > 0 ? 0 : g.pool; let cov = 0;
  for (let q = 0; q < k; q++) { const c = g.c[q], t = T[q], z = (g.y[q] - n.elev) * dy, w = n.w * clamp(1 + z * .55, .6, 2.6), pr = air ? n.p * clamp(1.2 + .5 * z, .7, 2) : 0, sf = air ? smooth(2.2, -.6, t) : 0; let sn = air ? P[q] * fix * h : 0; const rain = pr * (1 - sf) * h; if (B) B.fall += sn; if (E[q] < 0 && share) { const v = -E[q] * share; sn += v; if (B) B.in -= v; }
    const M = meltRate(t, pr * (1 - sf), w, n, g.sun[q], g.wood[q]) * h, was = c.n + c.m; step(c, t, sn, rain, M, h, n, B); g.melt[q] += (Math.min(was, M) * 24 / h - g.melt[q]) * Math.min(1, h / 24);
    if (blow > 0 && E[q] > 0 && c.f > .5 && t < 0) { const o = Math.min(c.f, c.n) * .02 * blow * E[q] * h, d = depth(c); c.n -= o; c.f -= o; pool += o; if (d > 0) c.r = clamp(c.r, 40, 620); if (B) B.out += o, B.in += 0; } if (c.n > 25) cov++; }
  g.pool += pool; if (B) { B.out -= pool; B.moved += pool; } g.cover = cov / k; return g;
}
export const total = g => { let s = g.pool; for (const c of g.c) s += c.n + c.m + c.q; return s; };
/** Fill in the snow that would already lie here on this date, by running the weather since the end of the last summer. */
export function spinup(S, R) { const g = layout(R), d = new Date(Date.UTC(2026, 0, 1) + S.t * 60000), m0 = R.geo.lat >= 0 ? 8 : 2; let y = d.getUTCFullYear(); if (Date.UTC(y, m0, 1) > +d) y--; let t = (Date.UTC(y, m0, 1) - Date.UTC(2026, 0, 1)) / 60000; g.c.forEach(c => Object.assign(c, cell())); g.pool = 0; for (; t < S.t; t += 180) mountain(R, weatherAt(R.geo, R.wx.seed, t, S.wx.mode, S.wx, R.wx.y0), 3); }
/* ---------- what skiers feel ---------- */
export const CONDS = ['bare', 'fresh', 'powder', 'packed', 'machine', 'hard', 'icy', 'wet', 'slush'];
export function cond(c) { const S = c.n + c.m, d = depth(c); if (d < 3) return 'bare'; const l = c.q / S; if (l > .04 && c.ts > -1) return 'slush'; if (l > .014) return 'wet'; if (c.i > .42) return 'icy'; if (c.f > 11 && c.r < 260 && c.tr < 300) return 'powder'; if (c.f > 4 && c.tr < 900) return 'fresh'; if (c.m > c.n * 1.2) return 'machine'; if (c.r > 455) return 'hard'; return 'packed'; }
export const wetness = c => smooth(.008, .05, c.q / Math.max(1, c.n + c.m));
export const addMachine = (c, mm) => { const D = (c.n + c.m + c.q) / c.r + mm / 430; c.m += mm; c.r = (c.n + c.m + c.q) / D; };
/** Taking mass off keeps the density. */
export const scrape = (c, mm) => { const S = c.n + c.m, v = Math.min(S, mm); if (S > 0) { const k = 1 - v / S; c.n *= k; c.m *= k; c.f *= k; c.q *= k; } return v; };
/** A run never lies bare between deep snow: wind, slides and groomers bring snow in from both sides until the run holds most of what lies beside it. What the run gains, the land loses. s = part of a run, c = the land there, u = area of the run part / area of the land. Returns mm taken from the land. */
export function fill(s, c, u, h) { const gap = .85 * (c.n + c.m) - s.n - s.m, v = Math.min(gap * (1 - Math.exp(-.05 * h)), c.n * .05 / Math.max(.05, u)); if (!(v > .01)) return 0; const D = (s.n + s.m + s.q) / s.r + v / Math.max(c.r, 300), k = v * u / c.n, was = c.n; if (s.n + s.m <= 0) s.ts = c.ts; s.n += v; s.r = clamp((s.n + s.m + s.q) / D, 40, 620); c.n *= 1 - k; c.f *= 1 - k; return was - c.n; }
/** Groomers push snow along a run: from deep parts, first the nearest uphill, onto parts that are too thin to ski. No snow is made or lost. sg = facts of each part, area in m². Depths in cm. */
export function push(seg, sg, want = 32, keep = 40) {
  let moved = 0; const give = (a, b, i, j) => { const S = a.n + a.m + a.q, spare = (depth(a) - keep) / 100 * a.r * sg[j].area, room = (want - depth(b)) / 100 * a.r * sg[i].area, v = Math.min(spare, room); if (!(v > 0) || S <= 0) return; const k = v / sg[j].area / S, u = sg[j].area / sg[i].area, D = (b.n + b.m + b.q) / b.r; let g = 0; for (const f of ['n', 'm', 'q']) { const d = a[f] * k; a[f] -= d; b[f] += d * u; g += d * u; } const fr = a.f * k; a.f -= fr; b.f = Math.min(b.n, b.f + fr * u); b.r = (b.n + b.m + b.q) / (D + g / a.r); moved += v; };
  for (let i = 0; i < seg.length; i++) { if (sg[i].kind === 2) continue; for (const j of [-1, 1, -2, 2, -3, 3, -4, -5, -6, -7, -8, -9, -10]) { if (depth(seg[i]) >= want - .5) break; const q = i + j; if (q >= 0 && q < seg.length && sg[q].kind !== 2 && depth(seg[q]) > keep) give(seg[q], seg[i], i, q); } }
  return moved;
}
/* ---------- saving ---------- */
const FLD = [['n', 9], ['q', 60], ['r', 90], ['f', 90], ['i', 60000]];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export function pack(g) { const k = G * G, a = new Uint16Array(k * FLD.length); FLD.forEach(([f, m], j) => g.c.forEach((c, i) => { a[j * k + i] = clamp(Math.round(c[f] * m), 0, 65535); })); return { z: b64(new Uint8Array(a.buffer)), pool: g.pool }; }
export function unpack(R, o) { const g = layout(R), k = G * G, u = Uint8Array.from(atob(o.z), c => c.charCodeAt(0)), a = new Uint16Array(u.buffer); FLD.forEach(([f, m], j) => g.c.forEach((c, i) => { c[f] = a[j * k + i] / m; })); g.pool = o.pool || 0; }
