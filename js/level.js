// Shapes the ground under ski runs: cuts small rises and fills dips, so that a run always goes down, as real resorts do when they build one.
import { clamp, smooth } from './util.js';
import { runStats } from './net.js';
import { BUILD } from './catalog.js';
const FALL = .012, DEEP = 14; // wanted fall on flat parts; the deepest cut or fill, metres
/** Closest profile that never rises. y heights, s distance along the run. The two ends hardly move. */
export function falling(y, s, m) {
  const n = y.length, B = []; for (let i = 0; i < n; i++) { const w = i < 2 || i > n - 3 ? 60 : 1; B.push([(y[i] + m * s[i]) * w, w, 1]); while (B.length > 1) { const b = B[B.length - 1], a = B[B.length - 2]; if (a[0] / a[1] >= b[0] / b[1]) break; a[0] += b[0]; a[1] += b[1]; a[2] += b[2]; B.pop(); } }
  const o = []; for (const b of B) for (let k = 0; k < b[2]; k++) { const i = o.length; o.push(b[0] / b[1] - m * s[i]); } return o;
}
const rises = st => { let v = 0; for (let i = 1; i < st.y.length; i++) if (!st.sp[i - 1]) v = Math.max(v, st.y[i] - st.y[i - 1]); return v; };
/** One land edit that makes this run fall all the way, or null if it already does. keep = places whose ground must stay: [x, z, radius]. The land itself is left as it was. */
export function gradeOp(T, r, keep = []) {
  if (r.kind === 'xc') return null; let st = runStats(T, r.pts, r.width, r.kind, r.curve ?? 1); if (st.up < .4 || rises(st) < .05) return null;
  const was = T.h, n = st.line.length, sum = new Float32Array(n), line = st.line, op = { t: 'grade', x: 0, z: 0, r: -1, w: Math.round(Math.max(...st.w) / 2), keep: keep.map(k => k.map(Math.round)) }; let best = null, up0 = st.up;
  const pack = () => { const l = []; for (let i = 0; i < n; i++) l.push([Math.round(line[i][0] * 10) / 10, Math.round(line[i][1] * 10) / 10, Math.round(sum[i] * 100) / 100]); return l; };
  for (let k = 0; k < 7; k++) {
    const drop = st.y[0] - st.y[n - 1], m = clamp(drop / Math.max(1, st.flat) * .5, 0, FALL), want = falling(st.y, st.s, m); for (let i = 0; i < n; i++) sum[i] = st.sp[i] ? 0 : clamp(sum[i] + (want[i] - st.y[i]) * 1.15, -DEEP, DEEP);
    op.l = pack(); T.h = was.slice(); T.shape(op); st = runStats(T, r.pts, r.width, r.kind, r.curve ?? 1); if (st.up < up0 - .05) { up0 = st.up; best = op.l; } if (st.up < .2) break;
  }
  T.h = was; if (!best) return null;
  // Keep only the parts that change anything.
  const parts = []; let cur = null; best.forEach((p, i) => { const on = [-2, -1, 0, 1, 2].some(d => best[i + d] && Math.abs(best[i + d][2]) > .04); if (on) { if (!cur) parts.push(cur = []); cur.push(p); } else cur = null; }); op.l = parts.filter(p => p.length > 1); return op.l.length ? op : null;
}
/** Ground that must not move: buildings and lift stations. */
export const fixed = R => [...R.blds.map(b => [b.x, b.z, Math.max(BUILD[b.k].w, BUILD[b.k].d) * .6 + 4]), ...R.lifts.flatMap(l => [[l.ax, l.az, 9], [l.bx, l.bz, 9]])];
