// Small helpers shared by the engine and the screens. No DOM use here.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const sum = (a, f = x => x) => { let s = 0; for (const x of a) s += f(x); return s; };
export const DEG = Math.PI / 180;

/** Seeded random numbers. The state is one integer, so it can be saved. */
export class Rng {
  constructor(seed) { this.s = seed >>> 0; }
  next() { let t = this.s = (this.s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(a) { return a[this.int(a.length)]; }
  norm() { return Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
}
export const hash = (...n) => { let h = 2166136261; for (const v of n) for (const c of String(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** Distance between two places on Earth, in km. */
export function km(la1, lo1, la2, lo2) {
  const a = Math.sin((la2 - la1) * DEG / 2) ** 2 + Math.cos(la1 * DEG) * Math.cos(la2 * DEG) * Math.sin((lo2 - lo1) * DEG / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Closest point on a polyline [[x,z],...]: distance, distance along it, and the point. */
export function nearLine(pts, x, z) {
  let best = { d: 1e9, s: 0, x: 0, z: 0 }, s = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, l = Math.sqrt(l2);
    const t = l2 ? clamp(((x - ax) * dx + (z - az) * dz) / l2) : 0, px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { d, s: s + l * t, x: px, z: pz };
    s += l;
  }
  return best;
}
/** Smooth curve through control points (centripetal Catmull-Rom), sampled about every `step` metres. */
export function spline(p, step = 20) {
  if (p.length < 2) return p.map(q => [q[0], q[1]]);
  const out = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    const kt = (u, v) => Math.max(1e-3, Math.sqrt(Math.hypot(u[0] - v[0], u[1] - v[1])));
    const t1 = kt(a, b), t2 = t1 + kt(b, c), t3 = t2 + kt(c, d);
    for (let j = 0; j < n; j++) {
      const t = lerp(t1, t2, j / n), r = [0, 0];
      for (let k = 0; k < 2; k++) {
        const A1 = lerp(a[k], b[k], t / t1), A2 = lerp(b[k], c[k], (t - t1) / (t2 - t1)), A3 = lerp(c[k], d[k], (t - t2) / (t3 - t2));
        r[k] = lerp(lerp(A1, A2, t / t2), lerp(A2, A3, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1));
      }
      out.push(r);
    }
  }
  const e = p[p.length - 1]; out.push([e[0], e[1]]); return out;
}
/** A ski run's centre line. Control points are [x, z, width or null, kind], kind 1 = bridge and 2 = tunnel up to the next point.
 *  curve 0 gives straight lines with sharp corners, 1 gives round bends. Returns samples with their own width and kind. */
export function course(p, width, curve = 1, step = 20) {
  const line = [], w = [], sp = [], ci = []; for (let i = 0; i + 1 < p.length; i++) {
    const seg = spline(p.slice(Math.max(0, i - 1), Math.min(p.length, i + 3)), step), a = p[i], b = p[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); let o = 0; if (i > 0) o = Math.max(1, Math.round(Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]) / step));
    for (let j = 0; j < n; j++) { const t = j / n, q = seg[o + j], k = a[3] ? 0 : curve, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); line.push([lerp(x, q[0], k), lerp(z, q[1], k)]); w.push(lerp(a[2] || width, b[2] || width, t * t * (3 - 2 * t))); sp.push(a[3] || 0); ci.push(i + t); }
  }
  const e = p[p.length - 1]; line.push([e[0], e[1]]); w.push(e[2] || width); sp.push(0); ci.push(p.length - 1); return { line, w, sp, ci };
}
