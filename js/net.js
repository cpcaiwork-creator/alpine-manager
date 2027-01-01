// The ski network as a graph: nodes are stations, trail ends, junctions and buildings; edges are lifts, pieces of trails, walks and rides down.
import { clamp, nearLine, course } from './util.js';
import { CFG, LEVELS } from './config.js';
import { LIFTS, BUILD } from './catalog.js';
/** Geometry facts of a run, measured on the ground along the whole route. */
export function runStats(T, pts, width, kind = 'piste', curve = 1) {
  const C = course(pts, width, curve), line = C.line, N = line.length, y = line.map(p => T.at(p[0], p[1])), w = C.w, sp = C.sp, s = [0]; let flat = 0, len = 0, up = 0, upMax = 0, run = 0, max = -999, min = 999, area = 0, bridge = 0, tunnel = 0, earth = 0;
  for (let i = 0; i < N; i++) if (sp[i] && (!i || sp[i - 1] !== sp[i] || Number.isInteger(C.ci[i]))) { let j = i; while (j < N - 1 && sp[j] === sp[i] && (j === i || !Number.isInteger(C.ci[j]))) j++; const a = y[i], b = y[j]; for (let k = i; k <= j; k++) y[k] = a + (b - a) * (k - i) / Math.max(1, j - i); }
  for (let i = 1; i < N; i++) { const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), h = y[i - 1] - y[i], l = Math.hypot(d, h); flat += d; len += l; s.push(flat); area += l * (w[i] + w[i - 1]) / 2; if (sp[i - 1] === 1) bridge += l; else if (sp[i - 1] === 2) tunnel += l; else { const g = T.grad(line[i][0], line[i][1]), ux = (line[i][0] - line[i - 1][0]) / (d || 1), uz = (line[i][1] - line[i - 1][1]) / (d || 1), side = Math.abs(-g[0] * uz + g[1] * ux); earth += w[i] * w[i] / 8 * side * l * .5; } if (h < -.03 * d) { up += -h; run += d; upMax = Math.max(upMax, run); } else run = 0; }
  const g = new Array(N).fill(0); for (let i = 0; i < N; i++) { let a = i, b = i; while (b < N - 1 && s[b] - s[i] < 28) b++; while (a > 0 && s[i] - s[a] < 28) a--; const d = s[b] - s[a]; g[i] = d > 0 ? (y[a] - y[b]) / d * 100 : 0; if (d > 20) { max = Math.max(max, g[i]); min = Math.min(min, g[i]); } } if (max < -900) max = min = g[0] || 0;
  const drop = y[0] - y[N - 1], avg = flat ? drop / flat * 100 : 0, wAvg = len ? area / len : width, wMin = Math.min(...w), wMax = Math.max(...w), hard = max * (1 + clamp((18 - wMin) / 70, 0, .15)), steepAvg = g.length ? g.filter(v => v > 3).reduce((a, v, _, q) => a + v / q.length, 0) : avg;
  // Difficulty comes only from the ground: average fall, the steepest 55 m, and narrow places. The kind of run cannot make it easier.
  let level = LEVELS.findIndex(l => Math.max(avg, steepAvg * .9) <= l.avg && hard <= l.max); if (level < 0) level = 4; if (kind === 'park') level = Math.max(1, level);
  const v = kind === 'xc' ? 2.6 : [3.2, 4.8, 6, 6.6, 6][level]; let curv = 0; for (let i = 2; i < N; i++) { const a = Math.atan2(line[i - 1][1] - line[i - 2][1], line[i - 1][0] - line[i - 2][0]), b = Math.atan2(line[i][1] - line[i - 1][1], line[i][0] - line[i - 1][0]); let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d; curv += d; }
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of line) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  return { line, y, w, sp, s, g, ci: C.ci, flat, len, drop, avg, max, min, hi: Math.max(...y), lo: Math.min(...y), area, level, up, upMax, wAvg, wMin, wMax, bridge, tunnel, earth, curv: flat ? curv * 180 / Math.PI / flat * 100 : 0, time: len / v / 60, cap: Math.round(area / [170, 210, 260, 320, 420][level]), box: [x0, z0, x1, z1] };
}
/** How far a point is from a run, and how wide the run is there. */
export function nearRun(st, x, z, pad = 200) { const b = st.box; if (x < b[0] - pad || x > b[2] + pad || z < b[1] - pad || z > b[3] + pad) return { d: 1e9, s: 0, half: 0, i: 0, x: 0, z: 0 }; const q = nearLine(st.line, x, z); let i = 0; while (i < st.s.length - 2 && st.s[i + 1] < q.s) i++; q.i = i; q.half = (st.w[i] + st.w[i + 1]) / 4; return q; }
/** Points where two routes cross on the map. apart = one of them is on a bridge or in a tunnel there. */
export function crossings(a0, b0) {
  const o = [], a = a0.box, b = b0.box; if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) return o; const A = a0.line, B = b0.line;
  for (let u = 0; u + 1 < A.length; u++) { const p = A[u], q = A[u + 1], x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), z0 = Math.min(p[1], q[1]), z1 = Math.max(p[1], q[1]); if (x1 < b[0] || x0 > b[2] || z1 < b[1] || z0 > b[3]) continue;
    for (let v = 0; v + 1 < B.length; v++) { const c = B[v], d = B[v + 1]; if ((c[0] < x0 && d[0] < x0) || (c[0] > x1 && d[0] > x1) || (c[1] < z0 && d[1] < z0) || (c[1] > z1 && d[1] > z1)) continue; const D = (q[0] - p[0]) * (d[1] - c[1]) - (q[1] - p[1]) * (d[0] - c[0]); if (Math.abs(D) < 1e-9) continue; const s = ((c[0] - p[0]) * (d[1] - c[1]) - (c[1] - p[1]) * (d[0] - c[0])) / D, t = ((c[0] - p[0]) * (q[1] - p[1]) - (c[1] - p[1]) * (q[0] - p[0])) / D; if (s < 0 || s > 1 || t < 0 || t > 1) continue; o.push({ x: p[0] + s * (q[0] - p[0]), z: p[1] + s * (q[1] - p[1]), apart: !!(a0.sp[u] || b0.sp[v]) }); } }
  return o;
}
export const canRideDown = l => ({ chair: .35, gondola: .85, tram: .9, rail: .9 })[LIFTS[l.k].look] || 0;
const lerp = (a, b, t) => a + (b - a) * t;
/** Builds the graph. Only finished lifts and runs take part. */
export function buildNet(R, T, more = {}) {
  const nodes = [], edges = [], lifts = R.lifts.filter(l => l.ready <= 0), runs = R.runs.filter(r => r.ready <= 0), secs = [], cross = [];
  const node = (x, z, tag, id) => { let n = null, bd = CFG.snap; for (const q of nodes) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; n = q; } } if (!n) { n = { i: nodes.length, x, z, y: T.at(x, z), out: [], in: [], base: false, tags: [], items: [] }; nodes.push(n); } n.tags.push(tag); if (id) n.items.push(id); return n; }, link = e => { edges.push(e); nodes[e.a].out.push(e); nodes[e.b].in.push(e); return e; };
  for (const l of lifts) { l._a = node(l.ax, l.az, 'liftA', l.id); l._b = node(l.bx, l.bz, 'liftB', l.id); l._m = l.mid ? node(lerp(l.ax, l.bx, l.mid), lerp(l.az, l.bz, l.mid), 'liftM', l.id) : null; if (l._m === l._a || l._m === l._b) l._m = null; }
  for (const r of runs) { const L = r._st.line; r._a = node(L[0][0], L[0][1], 'start', r.id); r._b = node(L[L.length - 1][0], L[L.length - 1][1], 'end', r.id); }
  // Where two runs cross on the ground they join. If one is on a bridge or in a tunnel there, they stay apart.
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) for (const c of crossings(runs[i]._st, runs[j]._st)) { cross.push({ ...c, a: runs[i].id, b: runs[j].id }); if (!c.apart) node(c.x, c.z, 'cross'); }
  const add = (l, id, a, b, f0, f1) => { const sec = { id, l, a: a.i, b: b.i, f0, f1, len: l.len * (f1 - f0), wait: 0, u: 0, load: 0, stop: '' }; secs.push(sec); link({ t: 'lift', id, o: l, sec, a: a.i, b: b.i }); if (canRideDown(l)) link({ t: 'down', id, o: l, sec, a: b.i, b: a.i }); return sec; };
  for (const l of lifts) l._s = l._m ? [add(l, l.id, l._a, l._m, 0, l.mid), add(l, l.id + 'b', l._m, l._b, l.mid, 1)] : [add(l, l.id, l._a, l._b, 0, 1)];
  // A slope or lift station within CFG.near metres of another one is connected to it: skiers cross over on foot. Only the ways are noted here; joinNear opens the ones that are needed.
  // New junctions in the middle of a slope cost time in every step of the game, so they are made only for places that are cut off without them: then the graph is built once more.
  const memo = new Map(), dist = (r, n) => { let o = memo.get(r); if (!o) memo.set(r, o = []); return o[n.i] || (o[n.i] = nearRun(r._st, n.x, n.z, CFG.near + 60)); };
  const spares = [], wish = [], { mids, pairs } = more, mid = (x, z) => { const n = { i: nodes.length, x, z, y: T.at(x, z), out: [], in: [], base: false, tags: ['near'], items: [] }; nodes.push(n); return n; }, touches = (r, n) => { if (n === r._a || n === r._b) return true; const q = dist(r, n); return q.d < q.half + 45 && q.s > 40 && q.s < r._st.flat - 40 && !r._st.sp[q.i]; };
  const cross2 = (a, b, join) => { if (a !== b && !spares.some(e => e.a === a.i && e.b === b.i)) spares.push({ t: 'walk', near: true, join: !!join, a: a.i, b: b.i, min: Math.hypot(a.x - b.x, a.z - b.z) / 65 + Math.max(0, b.y - a.y) / 12 }); };
  { const from = new Set(), to = new Set(); for (const r of runs) if (r.kind !== 'xc') { from.add(r._b); to.add(r._a); } for (const l of lifts) { from.add(l._b); to.add(l._a); if (l._m) { from.add(l._m); to.add(l._m); } }
    for (const a of from) for (const b of to) if (a !== b && Math.hypot(a.x - b.x, a.z - b.z) <= CFG.near) cross2(a, b);
    for (const n of new Set([...from, ...to])) for (const r of runs) { if (r.kind === 'xc' || touches(r, n)) continue; const q = dist(r, n); if (q.d > CFG.near + q.half) continue; let m = null, d0 = CFG.near; for (const k of nodes) { const d = Math.hypot(k.x - n.x, k.z - n.z); if (k !== n && d < d0 && touches(r, k)) { d0 = d; m = k; } } if (!m) { if (q.s <= 40) m = r._a; else if (q.s >= r._st.flat - 40) m = r._b; else if (r._st.sp[q.i]) continue; else { const key = n.i + ':' + r.id; if (!mids) wish.push({ key, n, r, from: from.has(n), to: to.has(n) }); if (!mids || !mids.has(key)) continue; m = mid(q.x, q.z); } } if (from.has(n)) cross2(n, m); if (to.has(n)) cross2(m, n); } }
  for (const [x0, z0, x1, z1] of pairs || []) { const a = mid(x0, z0), b = mid(x1, z1); cross2(a, b, true); cross2(b, a, true); }
  for (const r of runs) {
    const st = r._st, S = st.flat, on = []; for (const n of nodes) { if (n === r._a || n === r._b) continue; const q = dist(r, n); if (q.d < q.half + 45 && q.s > 40 && q.s < S - 40 && !st.sp[q.i]) on.push([q.s, n]); }
    on.sort((a, b) => a[0] - b[0]); const seq = [[0, r._a], ...on, [S, r._b]]; r._e = []; const m = r.seg ? r.seg.length : 1;
    for (let i = 1; i < seq.length; i++) { const [s0, a] = seq[i - 1], [s1, b] = seq[i]; if (a === b) continue; const e = { t: 'run', id: r.id, o: r, a: a.i, b: b.i, s0: s0 / S, s1: s1 / S, len: st.len * (s1 - s0) / S, key: r.id + ':' + r._e.length, stop: '' }; e.k0 = Math.min(m - 1, Math.floor(e.s0 * m + 1e-6)); e.k1 = Math.max(e.k0, Math.min(m - 1, Math.ceil(e.s1 * m - 1e-6) - 1)); e.min = st.time * (s1 - s0) / S; let hard = 0; st.g.forEach((v, k) => { if (st.s[k] >= s0 && st.s[k] <= s1) hard = Math.max(hard, v); }); e.level = Math.min(st.level, Math.max(0, LEVELS.findIndex(l => hard <= l.max))); link(e); r._e.push(e); }
  }
  // Access: where guests arrive on foot. Buildings count when they are joined to an entrance by roads or short walks.
  const B = R.blds.filter(b => b.ready <= 0), roads = R.roads.filter(r => r.ready <= 0), gate = b => ['park', 'bus', 'rail'].includes(BUILD[b.k].kind), rd = b => Math.max(BUILD[b.k].w, BUILD[b.k].d) / 2;
  for (const b of B) b.linked = false; for (const r of roads) r._on = false; const todo = B.filter(gate); todo.forEach(b => b.linked = true); const spread = all => { while (all.length) { const q = all.pop(); if (q.k) { for (const r of roads) if (!r._on && nearLine(r.pts, q.x, q.z).d < rd(q) + 60) { r._on = true; all.push(r); } for (const o of B) if (!o.linked && Math.hypot(o.x - q.x, o.z - q.z) < 190 + rd(o)) { o.linked = true; all.push(o); } } else { for (const r of roads) if (!r._on && r.pts.some(p => nearLine(q.pts, p[0], p[1]).d < 40)) { r._on = true; all.push(r); } for (const o of B) if (!o.linked && nearLine(q.pts, o.x, o.z).d < rd(o) + 60) { o.linked = true; all.push(o); } } } }; spread([...todo]);
  for (const n of nodes) if (!n.tags.includes('near')) for (const b of B) if (b.linked && Math.hypot(b.x - n.x, b.z - n.z) < CFG.walkRadius + rd(b) && Math.abs(b.y - n.y) < 60) n.base = true;
  for (const n of nodes) if (n.base) for (const m of nodes) if (m !== n && !m.base && m.tags.includes('liftA')) { const d = Math.hypot(n.x - m.x, n.z - m.z); if (d < CFG.walkRadius && Math.abs(n.y - m.y) < 25) link({ t: 'walk', a: n.i, b: m.i, min: d / 65 }); }
  for (const n of nodes) if (!n.base) for (const m of nodes) if (m !== n) { const d = Math.hypot(n.x - m.x, n.z - m.z); if (d < 200 && n.y - m.y > -8 && (m.base || m.tags.includes('liftA')) && !n.out.some(e => e.t !== 'down')) link({ t: 'walk', a: n.i, b: m.i, min: d / 65 }); }
  // Reach from the base, and the way back.
  const bases = nodes.filter(n => n.base).map(n => n.i), N = { nodes, edges, bases, spares }; let area = areas(nodes).of; if (spares.some(e => area[e.a] !== area[e.b])) for (const e of spares) if (area[e.a] !== area[e.b]) e.join = true;
  const { fwd, back } = joinNear(N, () => true);
  if (wish.length) { const g = areas(nodes).of, keys = wish.filter(w => w.from && (!back[w.n.i] || !w.n.base && !w.n.out.some(e => e.t !== 'down')) || w.to && !fwd[w.n.i] || g[w.n.i] !== g[w.r._a.i]).map(w => w.key); if (keys.length) return buildNet(R, T, { mids: new Set(keys) }); }
  const ski = flood(nodes, bases, 'in', e => e.t !== 'down' && e.t !== 'lift' && (e.t !== 'run' || e.level === 0));
  // Buildings on the mountain count as linked when they sit near a place guests can reach. Each building belongs to its nearest junction.
  for (const b of B) { b._n = null; let bd = CFG.walkRadius + rd(b); for (const n of nodes) { if (n.tags.includes('near')) continue; const d = Math.hypot(b.x - n.x, b.z - n.z); if (d < bd) { bd = d; b._n = n.i; } } if (!b.linked) { const n = nodes.find(n => fwd[n.i] && Math.hypot(b.x - n.x, b.z - n.z) < CFG.walkRadius), r = n || runs.find(r => fwd[r._a.i] && nearRun(r._st, b.x, b.z).d < 110); b.onHill = !!r; if (r) b.linked = true; } else b.onHill = false; if (b._n !== null) nodes[b._n].items.push(b.id); }
  // A hotel or medical center may stand on its own: people reach it by car. Whatever is built around it belongs to it. It does not become a place where skiers start.
  const alone = B.filter(b => !b.linked && ['hotel', 'med'].includes(BUILD[b.k].kind)); alone.forEach(b => b.linked = true); spread(alone);
  const issues = [];
  if (lifts.length + runs.length) { if (!B.some(gate)) issues.push(['bad', 'noAccess']); else if (!bases.length) issues.push(['bad', 'noBase']); }
  if (bases.length) { for (const l of lifts) if (!fwd[l._a.i]) issues.push(['bad', 'liftCut', l.name, l.id]); for (const r of runs) { if (!fwd[r._a.i]) issues.push(['bad', 'runCut', r.name, r.id]); else if (!back[r._b.i]) issues.push(['bad', 'noReturn', r.name, r.id]); } }
  for (const l of lifts) if (LIFTS[l.k].look !== 'gondola' && !l._b.out.some(e => e.t !== 'down') && !LIFTS[l.k].foot) issues.push(['warn', 'topEmpty', l.name, l.id]);
  if (bases.length) for (const l of lifts) if (fwd[l._a.i] && l._b.out.some(e => e.t === 'run') && !ski[l._b.i]) issues.push(['warn', 'noEasy', l.name, l.id]);
  for (const r of runs) if (r.kind !== 'xc' && r.kind !== 'link' && r._st.upMax > 60) issues.push(['warn', 'uphill', r.name, r.id, Math.round(r._st.upMax)]);
  for (const b of B) if (!b.linked && !['wx', 'water', 'power', 'solar', 'windp', 'batt', 'pump', 'store', 'heli', 'crew'].includes(BUILD[b.k].kind)) issues.push(['warn', 'cutOff', b.name, b.id]);
  // Separate areas: groups of nodes with no connection between them.
  // A junction that no lift or run is tied to (two runs that cross right at their ends) is not an area.
  // Two areas whose slopes pass within CFG.near metres of each other somewhere along the way are joined there.
  area = areas(nodes); const groups = area.n; if (groups > 1 && !pairs) { const near = []; for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) { const a = runs[i], b = runs[j]; if (a.kind === 'xc' || b.kind === 'xc' || area.of[a._a.i] === area.of[b._a.i]) continue; let w = null; for (const k of a._st.line.keys()) { const [x, z] = a._st.line[k], q = nearRun(b._st, x, z); if (a._st.sp[k] || a._st.s[k] <= 40 || a._st.s[k] >= a._st.flat - 40 || q.s <= 40 || q.s >= b._st.flat - 40 || b._st.sp[q.i]) continue; const d = q.d - q.half - a._st.w[k] / 2; if (d <= CFG.near && (!w || d < w.d)) w = { d, p: [x, z, q.x, q.z] }; } if (w) near.push(w.p); } if (near.length) return buildNet(R, T, { mids: mids || new Set(), pairs: near }); }
  if (groups > 1 && bases.length) issues.push(['warn', 'islands', groups]);
  return Object.assign(N, { secs, issues, fwd, back, ski, cross, groups });
}
/** Groups of junctions that hang together: how many, and the group of each junction. */
function areas(nodes) { const of = new Int32Array(nodes.length).fill(-1); let n = 0; for (const m of nodes) if (of[m.i] < 0 && (m.out.length || m.in.length)) { const q = [m.i]; of[m.i] = n; while (q.length) { const c = nodes[q.pop()]; for (const e of c.out) if (of[e.b] < 0) { of[e.b] = n; q.push(e.b); } for (const e of c.in) if (of[e.a] < 0) { of[e.a] = n; q.push(e.a); } } n++; } return { n, of }; }
/** Opens the short crossings on foot that are needed now: for a place nobody can reach, a place with no way back, a lift with no slope at the top, and between separate areas. ok says which lifts and runs count. */
export function joinNear(N, ok) {
  const { nodes, bases, spares } = N, open = e => { if (e.on) return; e.on = true; N.edges.push(e); nodes[e.a].out.push(e); nodes[e.b].in.push(e); };
  if (spares.some(e => e.on)) { const off = e => !e.near; let k = 0; for (const e of N.edges) if (off(e)) N.edges[k++] = e; N.edges.length = k; for (const e of spares) if (e.on) { nodes[e.a].out = nodes[e.a].out.filter(off); nodes[e.b].in = nodes[e.b].in.filter(off); e.on = false; } }
  for (const e of spares) if (e.join) open(e); let fwd, back;
  for (;;) { back = flood(nodes, bases, 'in', ok); const o = spares.filter(e => !e.on && !back[e.a] && back[e.b]); if (!o.length) break; o.forEach(open); }
  for (const e of spares) if (!e.on && back[e.b] && !nodes[e.a].base && !nodes[e.a].out.some(q => q.t !== 'down' && !q.near && ok(q))) open(e);
  for (;;) { fwd = flood(nodes, bases, 'out', ok); const o = spares.filter(e => !e.on && fwd[e.a] && !fwd[e.b]); if (!o.length) break; o.forEach(open); }
  return { fwd, back };
}
/** Everything reachable from some nodes over edges that pass the test. dir 'out' follows edges, 'in' goes against them. */
export function flood(nodes, from, dir, ok) { const seen = new Uint8Array(nodes.length), q = [...from]; q.forEach(i => { seen[i] = 1; }); while (q.length) for (const e of nodes[q.pop()][dir]) { const j = dir === 'out' ? e.b : e.a; if (!seen[j] && ok(e)) { seen[j] = 1; q.push(j); } } return seen; }
/** Minutes from the village to every node with what is open now. */
export function travel(R, rideMin) { const N = R._net, t = N.nodes.map(() => Infinity), q = []; N.bases.forEach(i => { t[i] = 0; q.push(i); }); while (q.length) { q.sort((a, b) => t[b] - t[a]); const i = q.pop(); for (const e of N.nodes[i].out) { if (e.t === 'run' && e.stop || (e.t === 'lift' || e.t === 'down') && (e.sec.stop && e.sec.stop !== 'hours')) continue; const c = e.t === 'run' || e.t === 'walk' ? e.min : rideMin(e.o) * (e.sec.f1 - e.sec.f0) + (e.t === 'lift' ? e.sec.wait : 0); if (t[i] + c < t[e.b] - 1e-6) { t[e.b] = t[i] + c; if (!q.includes(e.b)) q.push(e.b); } } } return t; }
