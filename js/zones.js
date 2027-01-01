// Countryside: areas of natural snow. The player draws a rough circle and the game finds the exact ground. No grooming and no snow guns there.
// Saves keep only the rough circle (pts); the exact outline is worked out from it.
import { clamp, nearLine } from './util.js';
import { CFG, LEVELS } from './config.js';
import { depth, cellAt } from './snow.js';
import { BUILD } from './catalog.js'; import { nearRun } from './net.js';
import * as B from './build.js';
const SHUT = ['safety', 'avalanche', 'fog', 'patrol', 'wind', 'broken', 'blackout', 'build']; // a slope beside an area lets people in unless it is closed for one of these, even when its own snow is thin
const GAP = 9; // metres kept free beside slopes and roads
/** Is a point inside the circled line? */
export function inside(pts, x, z) { let o = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) o = !o; } return o; }
/** A hand-drawn circle as a clean closed line: loose ends that cross over are cut off, then points about every 25 m. */
export function loop(raw) {
  let p = raw, best = null; const n = p.length; for (let i = 0; i + 1 < n; i++) for (let j = i + 2; j + 1 < n; j++) { const a = p[i], b = p[i + 1], c = p[j], d = p[j + 1], D = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-9) continue; const s = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / D, t = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / D; if (s >= 0 && s <= 1 && t >= 0 && t <= 1 && (!best || j - i > best[1] - best[0])) best = [i, j]; }
  if (best && best[1] - best[0] > n * .5) p = p.slice(best[0] + 1, best[1] + 1);
  const q = [...p, p[0]], len = q.reduce((s, v, i) => i ? s + Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]) : 0, 0), k = clamp(Math.round(len / 25), 8, 160), o = []; let i = 1, at = 0; for (let m = 0; m < k; m++) { const w = m / k * len; for (;;) { const l = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (at + l >= w || i === q.length - 1) { const u = l ? (w - at) / l : 0; o.push([q[i - 1][0] + (q[i][0] - q[i - 1][0]) * u, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * u]); break; } at += l; i++; } }
  return o.map((v, i) => { const a = o[(i + k - 1) % k], b = o[(i + 1) % k]; return [Math.round((a[0] + 2 * v[0] + b[0]) / 4), Math.round((a[1] + 2 * v[1] + b[1]) / 4)]; });
}
/** Turns a rough circle into the exact free ground: up to the edges of slopes, roads, buildings and land, and never over them.
 *  A gap of up to 60 m between the circle and a slope or road is filled, so the area joins it. Returns a grid and its smooth outlines. */
export function fit(R, pts, before = []) {
  const X = pts.map(p => p[0]), Z = pts.map(p => p[1]), P = 70, x0 = Math.min(...X) - P, z0 = Math.min(...Z) - P, W = Math.max(...X) + P - x0, D = Math.max(...Z) + P - z0, s = Math.max(8, Math.sqrt(W * D / 50000)), w = Math.ceil(W / s), h = Math.ceil(D / s), raw = new Uint8Array(w * h), shut = new Uint8Array(w * h), near = new Uint8Array(w * h);
  const disc = (m, x, z, r) => { const a = Math.max(0, Math.ceil((x - r - x0) / s - .5)), b = Math.min(w - 1, Math.floor((x + r - x0) / s - .5)), c = Math.max(0, Math.ceil((z - r - z0) / s - .5)), d = Math.min(h - 1, Math.floor((z + r - z0) / s - .5)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if ((x0 + (i + .5) * s - x) ** 2 + (z0 + (j + .5) * s - z) ** 2 <= r * r) m[j * w + i] = 1; };
  const strip = (line, half, skip) => { for (let i = 0; i + 1 < line.length; i++) { if (skip && skip(i)) continue; const a = line[i], b = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (s * .7))); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, r = half(i); disc(shut, x, z, r); disc(near, x, z, r + 60); } } }, keep = GAP + s * .5;
  for (const r of R.runs) { const t = r._st; if (t.box[2] < x0 - 80 || t.box[0] > x0 + W + 80 || t.box[3] < z0 - 80 || t.box[1] > z0 + D + 80) continue; strip(t.line, i => Math.max(t.w[i], t.w[i + 1]) / 2 + keep, i => t.sp[i] === 2); } for (const r of R.roads) strip(r.pts, () => 5 + keep);
  for (const b of R.blds) { const q = BUILD[b.k], c = Math.cos(b.rot || 0), e = Math.sin(b.rot || 0); const n = Math.ceil(q.w / 10), m = Math.ceil(q.d / 10); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (i / n - .5) * q.w, v = (j / m - .5) * q.d; disc(shut, b.x + u * c - v * e, b.z + u * e + v * c, keep); } } for (const l of R.lifts) { disc(shut, l.ax, l.az, 14 + keep); disc(shut, l.bx, l.bz, 14 + keep); }
  const at = (i, j) => [x0 + (i + .5) * s, z0 + (j + .5) * s]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) raw[j * w + i] = inside(pts, ...at(i, j)) ? 1 : 0;
  const spread = (m, r) => { const o = m.slice(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[j * w + i] && (i === 0 || j === 0 || i === w - 1 || j === h - 1 || !m[j * w + i - 1] || !m[j * w + i + 1] || !m[(j - 1) * w + i] || !m[(j + 1) * w + i])) disc(o, ...at(i, j), r); return o; }, big = spread(raw, 60), free = new Uint8Array(w * h);
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (shut[k] || !(raw[k] || big[k] && near[k])) continue; const [x, z] = at(i, j); if (B.owns(R, x, z) && !before.some(q => zoneHas(q._st, x, z))) free[k] = 1; }
  // Thin strips and crumbs go, then every piece of at least half a hectare stays.
  const core = free.slice(); for (let k = w; k < w * h - w; k++) if (free[k] && !(free[k - 1] && free[k + 1] && free[k - w] && free[k + w])) core[k] = 0; const m = new Uint8Array(w * h); for (let k = w; k < w * h - w; k++) if (core[k]) for (const d of [0, 1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) if (free[k + d]) m[k + d] = 1;
  const seen = new Uint8Array(w * h); let n = 0; for (let k = 0; k < w * h; k++) if (m[k] && !seen[k]) { const q = [k]; seen[k] = 1; for (let i = 0; i < q.length; i++) for (const d of [1, -1, w, -w]) if (m[q[i] + d] && !seen[q[i] + d]) { seen[q[i] + d] = 1; q.push(q[i] + d); } if (q.length * s * s < 5000) for (const i of q) m[i] = 0; else n += q.length; }
  // Walk around the grid squares with the free ground on one side, then round off the steps.
  const out = new Map(), edge = (a, b) => { const k = a[1] * (w + 1) + a[0]; if (!out.has(k)) out.set(k, []); out.get(k).push([a, b]); }; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (!m[k]) continue; if (!m[k - w]) edge([i, j], [i + 1, j]); if (!m[k + 1]) edge([i + 1, j], [i + 1, j + 1]); if (!m[k + w]) edge([i + 1, j + 1], [i, j + 1]); if (!m[k - 1]) edge([i, j + 1], [i, j]); }
  const rings = []; for (const [, l] of out) while (l.length) { const r = []; let e = l.pop(); const first = e[0]; for (;;) { r.push(e[0]); if (e[1][0] === first[0] && e[1][1] === first[1]) break; const c = out.get(e[1][1] * (w + 1) + e[1][0]), dx = e[1][0] - e[0][0], dz = e[1][1] - e[0][1]; let b = 0; for (let q = 1; q < c.length; q++) if (dx * (c[q][1][1] - c[q][0][1]) - dz * (c[q][1][0] - c[q][0][0]) > dx * (c[b][1][1] - c[b][0][1]) - dz * (c[b][1][0] - c[b][0][0])) b = q; e = c.splice(b, 1)[0]; } if (r.length > 7) rings.push(round(r.map(p => [x0 + p[0] * s, z0 + p[1] * s]))); }
  return { x0, z0, s, w, h, m, n, rings };
}
/** A closed stepped outline made smooth, with a point about every 12 m. */
function round(p) { let q = p; const n = p.length, k = Math.min(3, n >> 2); q = p.map((_, i) => { let x = 0, z = 0, t = 0; for (let j = -k; j <= k; j++) { const v = k + 1 - Math.abs(j), a = p[(i + j + n) % n]; x += a[0] * v; z += a[1] * v; t += v; } return [x / t, z / t]; }); const o = []; let l = null; for (const v of q) if (!l || Math.hypot(v[0] - l[0], v[1] - l[1]) >= 12) { o.push(v); l = v; } return [...o, o[0]]; }
export const zoneHas = (g, x, z) => { const i = Math.floor((x - g.x0) / g.s), j = Math.floor((z - g.z0) / g.s); return i >= 0 && j >= 0 && i < g.w && j < g.h && g.m[j * g.w + i] === 1; };
/** Facts of an area, measured on its own ground. */
export function measure(R, pts, before) {
  const T = R._t, g = fit(R, pts, before), sl = [], cells = new Set(), step = Math.max(1, Math.round(16 / g.s)); let hi = -1e9, lo = 1e9, top = pts[0], wood = 0, cx = 0, cz = 0, box = [1e9, 1e9, -1e9, -1e9];
  for (let j = 0; j < g.h; j += step) for (let i = 0; i < g.w; i += step) { if (!g.m[j * g.w + i]) continue; const x = g.x0 + (i + .5) * g.s, z = g.z0 + (j + .5) * g.s, y = T.at(x, z); sl.push(Math.tan(T.slope(x, z) * Math.PI / 180) * 100); cells.add(cellAt(x, z)); if (y > hi) { hi = y; top = [x, z]; } if (y < lo) lo = y; wood += T.forest(x, z, R.geo.dry); cx += x; cz += z; box = [Math.min(box[0], x), Math.min(box[1], z), Math.max(box[2], x), Math.max(box[3], z)]; }
  const n = sl.length || 1, avg = sl.reduce((a, v) => a + v, 0) / n; sl.sort((a, b) => a - b); const hard = sl[Math.floor(n * .9)] || 0, steep = sl.filter(v => v > 60).length / n; let level = LEVELS.findIndex(l => avg <= l.avg && hard <= l.max); if (level < 0) level = 4;
  return { ...g, ha: g.n * g.s * g.s / 1e4, hi: sl.length ? hi : 0, lo: sl.length ? lo : 0, top, avg, hard, steep, level: Math.max(1, level), wood: wood / n, cells: [...cells], mid: sl.length ? [cx / n, cz / n] : pts[0], box: sl.length ? box : [0, 0, 0, 0], land: pts.some(p => B.owns(R, ...p)) };
}
/** The slopes, roads and lifts beside an area: guests get in and out there. One slope or one road is enough. */
const touches = (R, st) => { const P = st.rings.flat(), by = f => P.some(f); return [...R.runs.filter(r => by(p => { const q = nearRun(r._st, p[0], p[1], 60); return q.d - q.half < 45; })), ...R.roads.filter(r => by(p => nearLine(r.pts, p[0], p[1]).d < 50)), ...R.lifts.filter(l => by(p => Math.min(Math.hypot(l.ax - p[0], l.az - p[1]), Math.hypot(l.bx - p[0], l.bz - p[1])) < 60))]; };
/** The outline is worked out again whenever slopes, roads, buildings or land change, so an area never covers a new slope. */
export function prepZones(R) { if (!R.zones) R.zones = []; if (!R.zones.length) return; const k = [R.edits.length, R.parcels.join(''), ...R.runs.map(r => r.id + '/' + r._st.flat + '/' + r._st.area), ...R.roads.map(r => r.id), ...R.blds.map(b => b.id), ...R.lifts.map(l => l.id)].join(); let b = ''; R.zones.forEach((z, i) => { b += z.id + ','; if (z._k !== k + b) { z._k = k + b; z._st = measure(R, z.pts, R.zones.slice(0, i)); z._ways = null; } z._by = touches(R, z._st); }); }
export const zoneDepth = (R, z) => { let s = 0; for (const c of z._st.cells) s += depth(R._g.c[c]); return s / Math.max(1, z._st.cells.length); };
export const zoneAt = (R, x, z) => (R.zones || []).find(q => q.ready <= 0 && x >= q._st.box[0] && x <= q._st.box[2] && z >= q._st.box[1] && z <= q._st.box[3] && zoneHas(q._st, x, z)) || null;
/** Drawing over an area that exists changes that area: only added ground is paid for. */
export function zonePlan(S, R, raw) {
  const pts = loop(raw), errs = [], all = fit(R, pts), swap = R.zones.filter(z => { let k = 0, n = 0; for (let j = 0; j < all.h; j += 2) for (let i = 0; i < all.w; i += 2) if (all.m[j * all.w + i]) { n++; if (zoneHas(z._st, all.x0 + (i + .5) * all.s, all.z0 + (j + .5) * all.s)) k++; } return k * all.s * all.s * 4 / 1e4 > Math.min(n * all.s * all.s * 4 / 1e4, z._st.ha) * .3; }), st = measure(R, pts, R.zones.filter(z => !swap.includes(z))); if (st.ha < 1) errs.push([st.land ? 'small' : 'land']); else if (st.ha > 500) errs.push(['big']); else if (!touches(R, st).length) errs.push(['alone']);
  return { t: 'zone', pts, st, errs, ok: !errs.length, cost: Math.max(0, Math.round((20000 + st.ha * 1800) * B.costK(S, R) / 100) * 100 - swap.reduce((a, z) => a + z.cost, 0)), days: 0, swap: swap.map(z => z.id) };
}
/** Opens and closes the areas. Safety comes first and the player cannot switch it off. st = what the engine knows this hour. */
export function zoneStatus(S, R, h, c) {
  for (const z of R.zones || []) { const st = z._st, fx = R._fx, av = st.steep > .1 || st.level >= 3;
    z._hold = fx.close === 'all' ? 'safety' : av && fx.shut.av && zoneDepth(R, z) >= 20 || av && c.snow > (S.tech.avalanche ? 5 : 2.2) ? 'avalanche' : fx.shut.steep && st.level >= 2 ? 'fog' : fx.shut.top && st.hi > c.high ? 'safety' : z.closed ? 'you' : !R.open ? 'resort' : c.patrol ? 'patrol' : '';
    z._d = zoneDepth(R, z); z.stop = z._hold || (z._d < 30 ? 'snow' : !z._by.some(q => !(q.ready > 0) && !SHUT.includes(q._hold)) ? 'unreach' : h < R.hours.open || h >= R.hours.close ? 'dark' : ''); }
}
/** What an open area is worth to skiers, as kilometres of run. Deep snow counts more. */
export const zoneKm = z => z.stop && z.stop !== 'dark' ? 0 : Math.min(3.5, z._st.ha / 12) * (.5 + .5 * clamp((z._d || 0) / 90));
/** Lines that people follow down an area, for drawing them. */
export function ways(R, z) {
  if (z._ways) return z._ways; const T = R._t, o = [], b = z._st.box; for (let i = 0; i < 60 && o.length < 9; i++) { let x = b[0] + (b[2] - b[0]) * ((i * .618) % 1), y = b[1] + (b[3] - b[1]) * ((i * .381) % 1); const w = []; for (let k = 0; k < 60 && zoneHas(z._st, x, y); k++) { w.push([x, y]); const g = T.grad(x, y), m = Math.hypot(...g); if (m < .04) break; x -= g[0] / m * 10; y -= g[1] / m * 10; } if (w.length > 5) o.push(w); }
  return z._ways = o;
}
