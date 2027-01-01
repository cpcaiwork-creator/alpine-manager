// Construction: every plan is checked and priced first; commit changes the land and the money; undo reverses both.
import { clamp, nearLine, spline, hash, Rng, DEG } from './util.js';
import { CFG } from './config.js';
import { LIFTS, BUILD, GEAR } from './catalog.js';
import { runStats, nearRun } from './net.js';
import { gradeOp, fixed } from './level.js';
const H = CFG.site / 2, PS = CFG.site / CFG.parcels;
export const parcelAt = (x, z) => Math.abs(x) >= H || Math.abs(z) >= H ? -1 : Math.floor((z + H) / PS) * CFG.parcels + Math.floor((x + H) / PS);
export const owns = (R, x, z) => { const p = parcelAt(x, z); return p >= 0 && R.parcels[p] > 0; };
export const costK = (S, R) => R.geo.costK * CFG.cost[S.diff];
const days = (S, d0) => { const d = d0 / (S.fast || 1); return S.mode === 'sandbox' ? 0 : Math.max(1, Math.round(d * CFG.buildTime[S.mode])); };
const r3 = v => Math.round(v / 1000) * 1000;
const err = (e, ...a) => [e, ...a];
export function liftPlan(S, R, k, a, b, ignore) {
  const T = R._t, L = LIFTS[k], errs = [], ya = T.at(...a), yb = T.at(...b); let A = a, B = b; if (yb < ya) [A, B] = [b, a];
  const flat = Math.hypot(a[0] - b[0], a[1] - b[1]), rise = Math.abs(yb - ya), len = Math.hypot(flat, rise), grade = flat ? rise / flat * 100 : 0, y0 = Math.min(ya, yb);
  if (len < L.min) errs.push(err('short', L.min)); if (len > L.max) errs.push(err('long', L.max)); if (rise > L.rise) errs.push(err('tall', L.rise)); if (grade > L.grade) errs.push(err('steep', L.grade)); if (L.tech && !S.tech[L.tech]) errs.push(err('tech', L.tech));
  // Towers stand on the ground; the cable must clear the ground between them.
  const pts = [], surf = L.look === 'tow' || L.look === 'belt' || L.look === 'rail', gap = L.look === 'tram' ? 900 : k === 'tri' ? 420 : L.look === 'gondola' ? 140 : 85, n = surf ? 1 : Math.max(1, Math.round(flat / gap)), hgt = L.look === 'tram' ? 38 : k === 'tri' ? 34 : L.look === 'gondola' ? 14 : 10; let bump = 0, down = 0;
  const g = t => T.at(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t);
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([t, g(t) + (i === 0 || i === n ? 5 : hgt)]); }
  let tall = 0; if (!surf) for (let pass = 0; pass < 4; pass++) for (let i = 0; i < n; i++) for (let q = 1; q < 8; q++) { const t = (i + q / 8) / n, c = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q / 8, need = g(t) + 5 - c; if (need > 0) { const w = q / 8; if (i > 0) pts[i][1] += need * (w < .5 ? 1 : .6); if (i + 1 < n) pts[i + 1][1] += need * (w >= .5 ? 1 : .6); if (n === 1) bump = Math.max(bump, need); } }
  for (const p of pts) tall = Math.max(tall, p[1] - g(p[0])); if (tall > (k === 'tri' || L.look === 'tram' ? 95 : 46) || bump > 8) errs.push(err('towers', Math.round(tall)));
  if (surf) { for (let i = 0; i < 20; i++) down = Math.max(down, g(i / 20) - g((i + 1) / 20)); if (down > flat / 20 * .05 && L.look !== 'rail') errs.push(err('dips')); }
  for (let i = 0; i <= 20; i++) if (!owns(R, A[0] + (B[0] - A[0]) * i / 20, A[1] + (B[1] - A[1]) * i / 20)) { errs.push(err('land')); break; }
  for (const o of R.lifts) if (o.id !== ignore && (Math.hypot(o.ax - A[0], o.az - A[1]) < 22 || Math.hypot(o.bx - B[0], o.bz - B[1]) < 22)) { errs.push(err('hit', o.name)); break; }
  for (const o of R.blds) { const q = BUILD[o.k]; if ([A, B].some(p => Math.hypot(o.x - p[0], o.z - p[1]) < Math.max(q.w, q.d) / 2 + 10) || (!surf && nearLine([A, B], o.x, o.z).d < q.d / 2 + 6 && q.h > 6)) { errs.push(err('hit', o.name)); break; } }
  const mid = T.slope((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), price = L.base * .72 + L.perM * len * .55, works = (L.base * .28 + L.perM * len * .45) * (1 + clamp(mid - 15, 0, 30) / 90) * costK(S, R);
  const cost = r3(price + works), travel = len / L.speed / 60 + (L.look === 'tram' ? 1.5 : 0), carriers = L.look === 'tram' || L.look === 'rail' ? 2 : Math.max(2, Math.round(L.pph / L.seats / 3600 * (len * 2 / L.speed)));
  return { t: 'lift', k, a: A, b: B, len, rise, grade, price: r3(price), works: r3(works), cost, days: days(S, 45 + len / 25), travel, carriers, towers: surf ? 0 : n - 1, prof: pts, errs, ok: !errs.length, kwFull: L.idle + L.kw * rise / 100 };
}
export function runPlan(S, R, pts, o) { // level: with the small rises cut away, as the finished run will be
  if (!o.level) return layRun(S, R, pts, o); const T = R._t, op = gradeOp(T, { pts, ...o }, fixed(R)), h = T.h; if (!op) return layRun(S, R, pts, o); T.h = h.slice(); try { const v = T.shape(op), p = layRun(S, R, pts, o), c = r3(v * 5.5 * costK(S, R)); p.parts.earth += c; p.cost += c; return p; } finally { T.h = h; }
}
function layRun(S, R, pts, o) {
  const T = R._t, st = runStats(T, pts, o.width, o.kind, o.curve ?? 1), errs = []; if (st.len < 80) errs.push(err('short', 80)); if (o.kind !== 'xc' && o.kind !== 'link' && st.drop < 8) errs.push(err('flat')); if (st.max > 130) errs.push(err('cliff', Math.round(st.max)));
  let trees = 0; for (let i = 0; i < st.line.length; i++) { const p = st.line[i]; if (!owns(R, p[0], p[1])) { errs.push(err('land')); break; } if (!st.sp[i]) trees += T.forest(p[0], p[1], R.geo.dry) * 20 * st.w[i] / 1e4; }
  for (const b of R.blds) { const q = BUILD[b.k], n = nearRun(st, b.x, b.z); if (n.d < n.half + Math.min(q.w, q.d) / 2 - 4 && st.sp[n.i] !== 2) { errs.push(err('hit', b.name)); break; } }
  // A tunnel needs ground above it and a bridge needs air below it.
  let over = 0, under = 0; st.line.forEach((p, i) => { if (!st.sp[i] || !i) return; const h = st.y[i] - T.at(p[0], p[1]); if (st.sp[i] === 1) over = Math.max(over, h); if (st.sp[i] === 1 && h < -4) under = Math.max(under, -h); if (st.sp[i] === 2 && h > 3) under = Math.max(under, h); }); if (over > 60) errs.push(err('highBridge', Math.round(over))); if (under > 6) errs.push(err('badSpan', Math.round(under)));
  const K = costK(S, R), open = Math.max(0, st.area - (st.bridge + st.tunnel) * st.wAvg), c = { ground: open * (o.kind === 'park' ? 8 : o.kind === 'xc' ? 1 : o.kind === 'link' ? 1.4 : 1.9) * K, earth: st.earth * 5.5 * K, trees: trees * 14000 * K, spans: (st.bridge * (9000 + over * 160) + st.tunnel * 21000) * (st.wAvg / 20) ** .6 * K, light: st.len * o.light * 210 * K, snow: st.len * o.snow * 460 * K };
  return { t: 'run', ...o, pts, st, errs, ok: !errs.length, parts: c, trees, cost: r3(c.ground + c.earth + c.trees + c.spans + c.light + c.snow), days: days(S, 12 + st.area / 2500 + st.earth / 1800 + st.bridge / 3 + st.tunnel / 1.5), groomCost: st.area / 1e4 / GEAR.groomer.ha * GEAR.groomer.fuel * CFG.fuelPrice, water: st.area * .3 * .45 * o.snow };
}
export function buildPlan(S, R, k, x, z, rot = 0, ignore) {
  const T = R._t, B = BUILD[k], errs = [], c = Math.cos(rot), s = Math.sin(rot), P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([u, v]) => [x + (u * B.w * c - v * B.d * s) / 2, z + (u * B.w * s + v * B.d * c) / 2]); let sl = T.slope(x, z, Math.max(20, B.w / 2));
  if (P.some(p => !owns(R, ...p))) errs.push(err('land')); if (sl > (B.maxSlope || 24)) errs.push(err('slope', Math.round(sl)));
  const rad = (q, w, d) => Math.min(w, d) / 2; for (const b of R.blds) if (b.id !== ignore) { const q = BUILD[b.k], d = Math.hypot(b.x - x, b.z - z); if (d < (Math.max(q.w, q.d) + Math.max(B.w, B.d)) / 2 * .82 + 3) { errs.push(err('hit', b.name)); break; } }
  for (const r of R.runs) if (P.some(p => { const q = nearRun(r._st, p[0], p[1]); return q.d < q.half + 3 && r._st.sp[q.i] !== 2; })) { errs.push(err('hit', r.name)); break; }
  for (const l of R.lifts) if (Math.hypot(l.ax - x, l.az - z) < Math.max(B.w, B.d) / 2 + 12 || Math.hypot(l.bx - x, l.bz - z) < Math.max(B.w, B.d) / 2 + 12 || (B.h > 5 && nearLine([[l.ax, l.az], [l.bx, l.bz]], x, z).d < Math.min(B.w, B.d) / 2 + 8)) { errs.push(err('hit', l.name)); break; }
  for (const r of R.roads) if (P.some(p => nearLine(r.pts, p[0], p[1]).d < 5)) { errs.push(err('hit', 'road')); break; }
  if (B.tech && !S.tech[B.tech]) errs.push(err('tech', B.tech)); if (B.near === 'run' && !R.runs.some(r => nearRun(r._st, x, z).d < 130)) errs.push(err('nearRun')); if (B.needs === 'foot' && !R.lifts.some(l => LIFTS[l.k].foot)) errs.push(err('needGondola'));
  const K = costK(S, R), works = B.w * B.d * (18 + sl * 9) * K; return { t: 'bld', k, x, z, rot, errs, ok: !errs.length, cost: r3(B.cost * K + works), works: r3(works), slope: sl, days: days(S, B.days) };
}
export function roadPlan(S, R, pts) {
  const T = R._t, line = spline(pts, 16), errs = []; let len = 0, max = 0, cut = 0; for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), g = Math.abs(T.at(...line[i]) - T.at(...line[i - 1])) / Math.max(1, d); len += d; max = Math.max(max, g * 100); cut += Math.max(0, g - .1) * d; }
  if (line.some(p => !owns(R, ...p))) errs.push(err('land')); if (max > 32) errs.push(err('roadSteep', Math.round(max))); if (len < 20) errs.push(err('short', 20)); for (const b of R.blds) if (nearLine(line, b.x, b.z).d < Math.min(BUILD[b.k].w, BUILD[b.k].d) / 2 + 2) { errs.push(err('hit', b.name)); break; }
  return { t: 'road', pts: line.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), len, max, errs, ok: !errs.length, cost: r3((len * 900 + cut * 9000) * costK(S, R)), days: days(S, 8 + len / 40) };
}
export function landPlan(S, R, op) { // raise, lower, level, clear, plant
  const errs = [], T = R._t; if (!owns(R, op.x, op.z) || [0, 1, 2, 3].some(i => !owns(R, op.x + Math.cos(i * 1.57) * op.r * .9, op.z + Math.sin(i * 1.57) * op.r * .9))) errs.push(err('land'));
  let cost = 0; if (op.t === 'clear' || op.t === 'plant') { cost = Math.PI * op.r ** 2 / 1e4 * (op.t === 'clear' ? 14000 * Math.max(.15, T.forest(op.x, op.z, R.geo.dry)) : 9000); } else { for (const o of [...R.blds.map(b => [b.x, b.z]), ...R.lifts.flatMap(l => [[l.ax, l.az], [l.bx, l.bz]])]) if (Math.hypot(o[0] - op.x, o[1] - op.z) < op.r + 14) { errs.push(err('nearBuilt')); break; } const h = T.h.slice(), y = op.y; cost = T.edit({ ...op }, false) * 7; T.h = h; T.finish(); if (y === undefined) delete op.y; }
  return { t: 'land', op, errs, ok: !errs.length, cost: Math.max(1000, r3(cost * costK(S, R))), days: 0 };
}
export const parcelCost = (S, R, p, lease) => { const ha = (PS / 100) ** 2, x = (p % 8 + .5) * PS - H, z = (Math.floor(p / 8) + .5) * PS - H, sl = R._t.slope(x, z, 200), v = R.geo.landCost * ha * (sl < 9 ? 1.35 : sl > 32 ? .6 : 1) * (S.mode === 'sandbox' ? .1 : 1); return r3(lease ? v * .075 : v); };
/** A first layout: one lift, two runs down, and the buildings a small ski hill needs. Returns plans, not yet built. */
export function suggest(S, R, all) {
  if (all) { const keep = R.parcels; R.parcels = new Array(64).fill(1); try { return suggest(S, R); } finally { R.parcels = keep; } }
  const mine = (x, z) => owns(R, x, z);
  const T = R._t, north = R.geo.lat >= 0 ? 1 : -1; const cl = R.geo.cl, ws = R.geo.lat >= 0 ? [11, 0, 1] : [5, 6, 7], cold = y => { const t = ws.reduce((a, m) => a + cl.t[m] / 3, 0) - (y - cl.elev) / 1000 * CFG.lapse; return clamp((3 - t) / 6); }; let best = null; const lo = T.min, hi = T.max, want = clamp((hi - lo) * .5, 30, 420), rng = new Rng(hash('plan', R.geo.lat, R.geo.lon));
  for (let j = -2300; j <= 2300; j += 115) for (let i = -2300; i <= 2300; i += 115) { if (!mine(i, j) || T.slope(i, j, 60) > 10) continue; const y = T.at(i, j); let room = 0; for (const [u, v] of [[90, 0], [-90, 0], [0, 90], [0, -90]]) if (mine(i + u * 1.6, j + v * 1.6) && T.slope(i + u, j + v, 40) < 13) room++; if (room < 2) continue;
    for (let a = 0; a < 16; a++) for (const d of [450, 650, 850, 1100, 1400]) { const x = i + Math.cos(a * Math.PI / 8) * d, z = j + Math.sin(a * Math.PI / 8) * d; if (!mine(x, z) || !mine((x + i) / 2, (z + j) / 2)) continue; const h = T.at(x, z) - y, g = h / d; if (h < 12 || g > .42 || g < .025) continue; const m = T.slope((x + i) / 2, (z + j) / 2, 80), asp = -(z - j) / d * -north; const sc = Math.min(1, h / want) * 3 + room * .25 + asp * .5 - Math.abs(g - .23) * 4 - (T.slope(x, z, 40) > 20 ? 1 : 0) - (m > 26 ? 1 : 0) + (y - lo) / Math.max(1, hi - lo) * .7 + cold(y) * 2.2; if (!best || sc > best.sc) best = { sc, b: [i, j], t: [x, z], h, d }; } }
  if (!best) return null; const plans = [], kind = best.h < 45 ? 'tbar' : best.d > 1200 ? 'chair4' : 'chair2', lift = [kind, 'chair2', 'tbar', 'rope', 'magic'].map(k => liftPlan(S, R, k, best.b, best.t)).find(p => p.ok); if (!lift) return null; plans.push(lift);
  const dx = (best.t[0] - best.b[0]) / best.d, dz = (best.t[1] - best.b[1]) / best.d; for (const [side, g, w] of [[1, .16, 38], [-1, .3, 34]]) { const a = [best.t[0] + dz * 32 * side, best.t[1] - dx * 32 * side], b = [best.b[0] + dz * 34 * side, best.b[1] - dx * 34 * side]; const m = [(a[0] + b[0]) / 2 + dz * best.d * .24 * side, (a[1] + b[1]) / 2 - dx * best.d * .24 * side]; let p = null; if (mine(...m) && T.at(...m) < T.at(...a) - 5 && T.at(...m) > T.at(...b) + 5) { const u = T.route(a, m, g, { own: mine }), v = T.route(m, b, g, { own: mine }); if (u && v) p = [...u, ...v.slice(1)]; } p = p || T.route(a, b, g, { own: mine }); if (p) { const q = runPlan(S, R, p, { width: w, kind: 'piste', light: 0, snow: 1, level: 1 }); if (q.ok) plans.push(q); } }
  const at = [best.b[0] - dx * 70, best.b[1] - dz * 70]; return { plans, base: best.b, top: best.t, near: at };
}
/** Ski runs the game lays out by itself from the top of a lift: at most one per difficulty, clear of buildings and of the runs that exist.
    First choice is a good run back to the foot of the lift. If the ground does not allow one, it accepts a short flat push or a run close to another, then a run to the foot of a neighbouring lift. */
export function autoRuns(S, R, l) {
  const T = R._t, land = (x, z) => owns(R, x, z), top = [l.bx, l.bz], yTop = T.at(...top), B = R.blds.map(b => [b.x, b.z, Math.max(BUILD[b.k].w, BUILD[b.k].d) * .7 + 26]), own = (x, z) => land(x, z) && !B.some(b => Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[2]);
  const others = R.lifts.filter(q => q !== l && yTop - T.at(q.ax, q.az) > 25).map(q => [q.ax, q.az, Math.hypot(q.ax - l.bx, q.az - l.bz)]).filter(q => q[2] > 150 && q[2] < 3200).sort((a, b) => a[2] - b[2]).slice(0, 3);
  const plans = to => {
    const len = Math.hypot(to[0] - l.bx, to[1] - l.bz), dx = (l.bx - to[0]) / len, dz = (l.bz - to[1]) / len, out = [], seen = new Set();
    for (const g of [.08, .14, .22, .32, .45]) for (const bow of [0, .12, -.12, .26, -.26, .42, -.42]) {
      const side = bow < 0 ? -1 : 1, a = [l.bx + dz * 32 * side, l.bz - dx * 32 * side], b = [to[0] + dz * 34 * side, to[1] - dx * 34 * side]; let pts;
      if (bow) { const m = [(a[0] + b[0]) / 2 + dz * len * bow, (a[1] + b[1]) / 2 - dx * len * bow]; if (!own(...m)) continue; const u = T.route(a, m, g, { own }), v = u && T.route(m, b, g, { own }); if (!v) continue; pts = [...u, ...v.slice(1)]; } else pts = T.route(a, b, g, { own });
      if (!pts || pts.length < 2) continue; const key = pts.map(q => q.map(Math.round)).join(); if (seen.has(key)) continue; seen.add(key); const p = runPlan(S, R, pts, { width: 34, kind: 'piste', light: 0, snow: 1 }); if (!p.ok) continue;
      const L = p.st.line; let far = 1; if (R.runs.length) { let n = 0; far = 0; for (let i = Math.floor(L.length * .15); i < L.length * .85; i += 2) { n++; far += Math.min(120, ...R.runs.map(r => nearRun(r._st, ...L[i]).d)) / 120; } far /= Math.max(1, n); } out.push({ p, far });
    } return out;
  };
  const pick = (list, up, near) => { const best = []; for (const { p, far } of list) { if (p.st.upMax > up || far < near) continue; const sc = far * 2 - p.cost / 4e6 - p.st.upMax / 60 - p.st.up / 6, k = p.st.level; if (!best[k] || sc > best[k].sc) best[k] = { sc, p }; } return best.filter(Boolean).map(q => runPlan(S, R, q.p.pts, { width: 34, kind: 'piste', light: 0, snow: 1, level: 1 })).filter(p => p.ok && p.st.up < 1.5); };
  const home = plans([l.ax, l.az]); for (const [up, near] of [[60, .25], [160, .1]]) { const o = pick(home, up, near); if (o.length) return o; }
  const away = []; for (const q of others) { const w = plans(q); away.push(...w); for (const [up, near] of [[60, .25], [160, .1]]) { const o = pick(w, up, near); if (o.length) return o; } }
  return pick([...home, ...away], 400, 0);
}
/** The slope or lift station a tapped point belongs to, or null when nothing is close. */
export function joint(R, p, lim = 160) { let b = null, d0 = lim; for (const r of R.runs) { const q = nearRun(r._st, p[0], p[1], lim), d = Math.max(0, q.d - q.half); if (d < d0 && r._st.sp[q.i] !== 2) { d0 = d; b = [q.x, q.z]; } } for (const l of R.lifts) for (const [x, z, u, v] of [[l.ax, l.az, l.bx, l.bz], [l.bx, l.bz, l.ax, l.az]]) { const d = Math.hypot(x - p[0], z - p[1]); if (d < Math.min(lim, 70) && d < d0 + 25) { const k = Math.hypot(x - u, z - v) || 1; d0 = Math.max(0, d - 25); b = [x + (x - u) / k * 26, z + (z - v) / k * 26]; } } return b; }
/** A narrow, gentle trail between two places. It starts at the higher one, and the game finds the way. */
export function linkPlan(S, R, a, b) {
  const T = R._t, A = joint(R, a), Z = joint(R, b), fail = e => ({ t: 'run', kind: 'link', bare: true, pts: [A || a, Z || b], width: 14, st: runStats(T, [A || a, Z || b], 14, 'link'), errs: [e], ok: false, cost: 0, days: 0 }); if (!A || !Z) return fail(err('loose')); if (Math.hypot(A[0] - Z[0], A[1] - Z[1]) < 80) return fail(err('short', 80));
  const [p, q] = T.at(...A) >= T.at(...Z) ? [A, Z] : [Z, A], blocked = R.blds.map(b => [b.x, b.z, Math.max(BUILD[b.k].w, BUILD[b.k].d) * .7 + 20]), own = (x, z) => owns(R, x, z) && !blocked.some(b => Math.abs(x - b[0]) < b[2] && Math.abs(z - b[1]) < b[2]), drop = (T.at(...p) - T.at(...q)) / Math.hypot(p[0] - q[0], p[1] - q[1]); let best = null, worst = null;
  for (const g of [.06, .1, .16, .25, Math.max(.06, drop * 1.15)]) { const pts = T.route(p, q, g, { own }); if (!pts || pts.length < 2) continue; const n = runPlan(S, R, pts, { width: 14, kind: 'link', light: 0, snow: 1, level: 1 }), sc = n.st.up * 12 + n.st.len + Math.max(0, n.st.max - 30) * 25; n.bare = true; if (n.ok ? !best || sc < best.sc : !worst) { if (n.ok) best = { sc, n }; else worst = n; } } if (!best) return worst || fail(err('land'));
  return S.mode !== 'sandbox' && best.n.cost > S.cash ? Object.assign(runPlan(S, R, best.n.pts, { width: 14, kind: 'link', light: 0, snow: 0, level: 1 }), { bare: true }) : best.n;
}
/** Nearest valid spot for a building around a point. */
export function findSpot(S, R, k, x, z, max = 420) { let best = null; for (let r = 0; r <= max; r += 18) { for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * .3927 + r) * r, pz = z + Math.sin(a * .3927 + r) * r, g = R._t.grad(px, pz), rot = Math.atan2(g[1], g[0]) + Math.PI / 2, p = buildPlan(S, R, k, px, pz, rot); if (p.ok && (!best || p.slope + r * .03 < best.v)) best = { v: p.slope + r * .03, p }; if (!r) break; } if (best && r > 60) break; } return best && best.p; }
