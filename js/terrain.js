// The land of one resort: a 5.12 km square height grid (20 m cells), trees, edits, and route finding.
import { clamp, lerp, hash, Rng, smooth, nearLine, DEG } from './util.js';
import { CFG } from './config.js';
import { coarse, W } from './geo.js';
const N = CFG.grid, C = CFG.cell, H = CFG.site / 2;
function noise2(seed) { const p = new Uint8Array(512), r = new Rng(seed), a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r.int(i + 1);[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  const g = (h, x, y) => { const u = h & 7; const a = u < 4 ? x : y, b = u < 4 ? y : x; return ((u & 1) ? -a : a) + ((u & 2) ? -2 * b : 2 * b) * .5; }, f = t => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const u = f(x), v = f(y), i = X & 255, j = Y & 255, A = p[i] + j, B = p[i + 1] + j; return lerp(lerp(g(p[A], x, y), g(p[B], x - 1, y), u), lerp(g(p[A + 1], x, y - 1), g(p[B + 1], x - 1, y - 1), u), v); }; }
export class Terrain {
  constructor(lat, lon) { this.lat = lat; this.lon = lon; this.h = new Float32Array(N * N); this.base = null; this.edits = []; this.src = 'sim'; }
  static async make(lat, lon, siteId) {
    const t = new Terrain(lat, lon); t.siteId = siteId; if (siteId) await t.real(siteId); else t.generate();
    t.base = t.h.slice(); t.finish(); return t;
  }
  async real(id) {
    const [a, b] = await Promise.all([W.io.png('dem-' + id), W.io.png('dem-' + id + '-far')]), dec = im => { const o = new Float32Array(im.w * im.h); for (let i = 0; i < o.length; i++) o[i] = (im.d[i * im.n] * 256 + im.d[i * im.n + 1]) / 8 - 500; return o; };
    this.h = dec(a); this.far = dec(b); this.src = 'real';
  }
  /** Invented mountain. Its size follows the real relief measured around this point. */
  generate() {
    const g = coarse(this.lat, this.lon), seed = hash('land', this.lat.toFixed(3), this.lon.toFixed(3)), n = noise2(seed), r = new Rng(seed), A = clamp(g.relief * .62, 25, 1250), rot = r.range(-.5, .5), ox = r.range(0, 99), oy = r.range(0, 99), soft = clamp(A / 500, .15, 1);
    const f = (x, z) => { const X = x / 5120, Z = z / 5120, wx = X + .13 * n(X * 2 + ox, Z * 2), wz = Z + .13 * n(X * 2, Z * 2 + oy), c = Math.cos(rot), s = Math.sin(rot), u = wx * c - wz * s, v = wx * s + wz * c;
      const range = Math.exp(-(((v + .33) / .52) ** 2)) * (.82 + .25 * n(u * 1.7 + oy, 3)), valley = smooth(-.28, .5, v); let rid = 0, a = .5, q = 2.4, pr = 1; for (let i = 0; i < 6; i++) { const k = (1 - Math.abs(n(wx * q + ox, wz * q + oy))) ** 2 * pr; rid += k * a; pr = clamp(k * 1.4); a *= .5; q *= 2.05; }
      const low = n(X * 1.1 + 5, Z * 1.1 + ox) * .16; return A * (range * (.62 + .5 * rid) + low + (1 - valley) * .06 * rid + .035 * soft * n(X * 9, Z * 9) * (1 - valley * .7)); };
    this.src = 'sim'; let lo = 1e9; const e = Math.max(g.elev, 2) - A * .3;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.h[j * N + i] = f(i * C - H, j * C - H);
    for (const v of this.h) lo = Math.min(lo, v); const add = Math.max(e, 2) - lo; for (let i = 0; i < N * N; i++) this.h[i] += add;
    this.far = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.far[j * N + i] = f(i * 160 - 20480, j * 160 - 20480) * .95 + add;
  }
  finish() {
    let a = 1e9, b = -1e9; for (const v of this.h) { if (v < a) a = v; if (v > b) b = v; } this.min = a; this.max = b;
    // Tree line falls with latitude; dry and hot places have few trees.
    const lat = Math.abs(this.lat); this.treeLine = clamp(4000 - 55 * Math.max(0, lat - 18), 250, 4000) - (lat < 18 ? 0 : 150); this.nz = this.nz || noise2(hash('trees', this.lat.toFixed(3), this.lon.toFixed(3)));
  }
  at(x, z) { const fx = clamp((x + H) / C, 0, N - 1.0001), fz = clamp((z + H) / C, 0, N - 1.0001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i, h = this.h; return u + v <= 1 ? h[k] + (h[k + 1] - h[k]) * u + (h[k + N] - h[k]) * v : h[k + N + 1] + (h[k + N] - h[k + N + 1]) * (1 - u) + (h[k + 1] - h[k + N + 1]) * (1 - v); }
  grad(x, z, e = 20) { return [(this.at(x + e, z) - this.at(x - e, z)) / (2 * e), (this.at(x, z + e) - this.at(x, z - e)) / (2 * e)]; }
  slope(x, z, e) { const g = this.grad(x, z, e); return Math.atan(Math.hypot(g[0], g[1])) / DEG; }
  /** Direction the slope faces, degrees from north, clockwise. */
  aspect(x, z) { const g = this.grad(x, z, 40); return (Math.atan2(-g[0], g[1]) / DEG + 360) % 360; }
  /** 0..1 chance of natural forest here, before clearing. */
  forest(x, z, dry = 0) { const y = this.at(x, z), s = this.slope(x, z), k = smooth(this.treeLine + 60, this.treeLine - 260, y + this.nz(x / 300, z / 300) * 160) * smooth(44, 32, s); return clamp(k * smooth(-.35, .25, this.nz(x / 420 + 7, z / 420) + .32 - dry * 1.4)); }
  /** Edit: raise, lower, level. Returns cubic metres moved. */
  edit(op, record = true) {
    if (op.t === 'grade') { const v = this.shape(op); if (record) this.edits.push(op); this.finish(); return v; }
    let vol = 0; const { x, z, r, k } = op, i0 = Math.max(0, Math.floor((x - r + H) / C)), i1 = Math.min(N - 1, Math.ceil((x + r + H) / C)), j0 = Math.max(0, Math.floor((z - r + H) / C)), j1 = Math.min(N - 1, Math.ceil((z + r + H) / C));
    if (op.y === undefined && op.t === 'level') op.y = this.at(x, z);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * C - H - x, j * C - H - z); if (d > r) continue; const f = smooth(r, r * (op.t === 'level' ? .55 : 0), d), q = j * N + i, o = this.h[q]; this.h[q] = op.t === 'raise' ? o + k * f : op.t === 'lower' ? o - k * f : lerp(o, op.y, f); vol += Math.abs(this.h[q] - o) * C * C; }
    if (record) this.edits.push(op); this.finish(); return vol;
  }
  /** Adds the height changes of a 'grade' edit: full on the run, fading out beside it. Returns cubic metres moved. */
  shape(op) {
    const D = new Map(), parts = typeof op.l[0][0] === 'number' ? [op.l] : op.l; for (const L of parts) for (let q = 1; q < L.length; q++) { const a = L[q - 1], b = L[q], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, R = op.w + 16 + 26 + Math.max(Math.abs(a[2]), Math.abs(b[2])) * 2;
      for (let j = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R + H) / C)); j <= Math.min(N - 1, (Math.max(a[1], b[1]) + R + H) / C); j++) for (let i = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R + H) / C)); i <= Math.min(N - 1, (Math.max(a[0], b[0]) + R + H) / C); i++) { const x = i * C - H, z = j * C - H, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d > R) continue; const k = j * N + i, o = D.get(k); if (!o || d < o[0]) D.set(k, [d, a[2] + (b[2] - a[2]) * t, R]); } }
    let vol = 0; for (const [k, [d, v, R]] of D) { let f = smooth(R, op.w + 16, d); if (f && op.keep.length) { const x = k % N * C - H, z = Math.floor(k / N) * C - H; for (const q of op.keep) { const e = Math.hypot(x - q[0], z - q[1]); if (e < q[2] + 22) f *= smooth(q[2], q[2] + 22, e); } } this.h[k] += v * f; vol += Math.abs(v * f) * C * C; } return vol;
  }
  replay(edits) { this.h = this.base.slice(); this.edits = []; for (const e of edits) this.edit(e); this.finish(); }
  /** Best route on the ground from a to b. grade = wanted fall (0.2 = 20 %). Uphill is costly unless climb is true. */
  route(a, b, grade = .2, o = {}) {
    const id = p => [clamp(Math.round((p[0] + H) / C), 0, N - 1), clamp(Math.round((p[1] + H) / C), 0, N - 1)], [ai, aj] = id(a), [bi, bj] = id(b), S = aj * N + ai, E = bj * N + bi, D = new Float32Array(N * N).fill(1e12), P = new Int32Array(N * N).fill(-1), done = new Uint8Array(N * N);
    const MV = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if ((x || y) && !(x % 2 === 0 && y % 2 === 0)) MV.push([x, y, Math.hypot(x, y) * C]);
    const heap = [[0, S]], push = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
    D[S] = 0; const own = o.own, hE = this.h[E], hS = this.h[S];
    while (heap.length) { const [, k] = pop(); if (done[k]) continue; done[k] = 1; if (k === E) break; const i = k % N, j = (k - i) / N;
      for (const [dx, dy, l] of MV) { const x = i + dx, y = j + dy; if (x < 1 || y < 1 || x > N - 2 || y > N - 2) continue; const q = y * N + x; if (done[q]) continue; const g = (this.h[k] - this.h[q]) / l;
        let c = l * (o.climb ? 1 + (Math.abs(g) / grade) ** 4 : 1 + (g < .03 ? (.03 - g) * 40 + (g < 0 ? 3 - g * 90 : 0) : 0) + (g > grade ? ((g - grade) / grade) ** 2 * 9 : 0)); if (!o.climb && this.h[q] < hE - 4) c *= 6; if (own && !own(x * C - H, y * C - H)) c *= 25;
        const d = D[k] + c; if (d < D[q]) { D[q] = d; P[q] = k; const w = Math.hypot(x - bi, y - bj) * C; push([d + w, q]); } } }
    if (!done[E]) return null; const pts = []; for (let k = E; k >= 0; k = P[k]) pts.push([(k % N) * C - H, Math.floor(k / N) * C - H]); pts.reverse(); pts[0] = [a[0], a[1]]; pts[pts.length - 1] = [b[0], b[1]];
    // Fewer points: keep the bends that matter.
    const keep = (s, e) => { let m = 0, w = -1; for (let i = s + 1; i < e; i++) { const d = nearLine([pts[s], pts[e]], pts[i][0], pts[i][1]).d; if (d > m) { m = d; w = i; } } return m > (o.tol || 26) ? [...keep(s, w), ...keep(w, e).slice(1)] : [pts[s], pts[e]]; };
    return keep(0, pts.length - 1);
  }
}
