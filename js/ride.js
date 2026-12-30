// Ski your own resort: one skier on the real ground of the game, and a seat on any lift that is safe to ride.
// The resort's clock stands still meanwhile, so nothing is earned, spent or changed.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';
import { CFG } from './config.js';
import { LIFTS, BUILD } from './catalog.js';
import { nearRun } from './net.js'; import { zoneAt } from './zones.js';
import { depth, cellAt } from './snow.js';
import * as MD from './models.js';
const H = CFG.site / 2, G = 9.81, V3 = THREE.Vector3;
/** Closures that nobody may pass, not even the owner. */
const DANGER = ['safety', 'avalanche', 'fog', 'patrol'], NORIDE = ['build', 'broken', 'wind', 'blackout', ...DANGER];
export const canRide = l => !(l.ready > 0) && !NORIDE.includes(l._hold);
const runHold = r => r.ready > 0 ? '' : DANGER.includes(r._hold) ? r._hold : '';
const turnTo = (a, b, k) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
export class Ride {
  constructor(view, S, R) { this.v = view; this.S = S; this.R = R; this.T = R._t; Object.assign(this, { x: 0, z: 0, y: 0, vy: 0, yaw: 0, sp: 0, air: false, lean: 0, down: 0, lift: null, near: null, run: null, look: [0, 0], cy: 0, top: 0, dist: 0, drop: 0, crouch: 0, msg: '', first: false, t: 0 }); this.build(); }
  build() {
    const col = '#1c4f8a', geo = this.v.gb, mk = p => { const m = new THREE.Mesh(geo['me' + p] || (geo['me' + p] = MD.hero(p, col)), this.v.M.solid); m.castShadow = true; return m; }; this.g = new THREE.Group(); this.pose = {}; for (const p of ['ski', 'tuck', 'plow', 'sit']) { this.pose[p] = mk(p); this.pose[p].visible = p === 'ski'; this.g.add(this.pose[p]); } this.v.scene.add(this.g);
    // Two thin tracks in the snow behind the skis, and loose snow thrown up in turns.
    const n = this.tn = 260, tg = new THREE.BufferGeometry(); this.tp = new Float32Array(n * 4 * 3); tg.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); const ix = []; for (let i = 0; i < n - 1; i++) for (const s of [0, 2]) { const a = i * 4 + s; ix.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } tg.setIndex(ix); this.tm = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x6f8db0, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); this.tm.frustumCulled = false; this.tk = []; this.v.scene.add(this.tm);
    const m = 420, pg = new THREE.BufferGeometry(); this.pp = new Float32Array(m * 3).fill(-9999); this.pv = Array.from({ length: m }, () => [0, 0, 0, 0]); this.pi = 0; pg.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); this.pm = new THREE.Points(pg, new THREE.PointsMaterial({ map: this.v.dot, size: .2, transparent: true, opacity: .65, depthWrite: false, color: 0xf4f8fc })); this.pm.frustumCulled = false; this.v.scene.add(this.pm);
  }
  end() { this.leave(); for (const o of [this.g, this.tm, this.pm]) this.v.scene.remove(o); this.tm.geometry.dispose(); this.tm.material.dispose(); this.pm.geometry.dispose(); this.pm.material.dispose(); this.v.rideL = null; }
  /** Height of the snow under a point; bridges carry the skier. */
  gy(x, z) { const r = this.run; if (r && r._st.bridge) { const q = nearRun(r._st, x, z, 20); if (r._st.sp[q.i] === 1 && q.d < q.half + 1) { const a = r._st.s[q.i], b = r._st.s[q.i + 1]; return lerp(r._st.y[q.i], r._st.y[q.i + 1], clamp((q.s - a) / Math.max(.01, b - a))); } } return this.T.at(x, z); }
  /** Snow under a point in cm: the prepared run if there is one, otherwise the mountain. */
  snow() { const r = this.run; if (r && this.at) { const i = Math.min(r.seg.length - 1, Math.floor(this.at.s / r._st.flat * r.seg.length)); return r._sg[i].kind === 1 ? 60 : depth(r.seg[i]); } return depth(this.R._g.c[cellAt(this.x, this.z)]); }
  where() { let best = null, bd = 0; this.at = null; for (const r of this.R.runs) { if (r.ready > 0) continue; const q = nearRun(r._st, this.x, this.z, 40), d = q.d - q.half; if (d < bd) { bd = d; best = r; this.at = q; } } this.run = best; this.zone = best ? null : zoneAt(this.R, this.x, this.z); }
  /** From the highest open spot of a countryside area, facing downhill. */
  startZone(z) { const [x, y] = z._st.top; let best = null, far = -1; for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i) * 8, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; if (zoneAt(this.R, u, v) !== z || this.hit(u, v)) continue; const g = this.T.grad(u, v, 20), w = Math.atan2(-g[0], -g[1]); for (const d of [0, .3, -.3, .6, -.6]) { let n = 0; while (n < 30 && !this.hit(u + Math.sin(w + d) * n * 2, v + Math.cos(w + d) * n * 2)) n++; if (n > far) { far = n; best = [u, v, w + d]; } } if (far >= 30) break; } this.place(...(best || [x, y, 0])); }
  place(x, z, yaw) { Object.assign(this, { x, z, yaw, cy: yaw, sp: 0, vy: 0, air: false, down: 0, lift: null }); this.where(); this.y = this.gy(x, z); this.top = this.y; this.tk = []; this.look = [0, 0]; this.snap = true; }
  startRun(r) { const L = r._st.line, k = Math.min(L.length - 1, 2), n = Math.min(L.length - 1, k + 3); this.place(L[k][0], L[k][1], Math.atan2(L[n][0] - L[k][0], L[n][1] - L[k][1])); }
  /** From the top station: beside the start of the nearest open run, facing down it. */
  offTop(l) { const runs = this.R.runs.filter(r => r.ready <= 0 && !runHold(r)).map(r => [r, Math.hypot(r._st.line[0][0] - l.bx, r._st.line[0][1] - l.bz)]).sort((a, b) => a[1] - b[1])[0]; if (runs && runs[1] < 160) { this.startRun(runs[0]); return; } const dx = l.bx - l.ax, dz = l.bz - l.az, d = Math.hypot(dx, dz); this.place(l.bx + dx / d * 14, l.bz + dz / d * 14, Math.atan2(dx, dz)); }
  /** Where to begin when nothing was chosen: the longest safe run with the most snow. */
  best() { const ok = this.R.runs.filter(r => r.ready <= 0 && !runHold(r)); return ok.sort((a, b) => (b.stop === '' || b.stop === 'dark' || b.stop === 'hours') - (a.stop === '' || a.stop === 'dark' || a.stop === 'hours') || b._st.drop - a._st.drop)[0] || null; }
  board(l) { const f = this.v.LF.find(q => q.l === l); if (!f || !canRide(l)) return false; this.lift = l; this.f = f; f.p = 0; f.v = .3; this.v.rideL = l; this.near = null; this.sp = 0; this.down = 0; this.look = [0, 0]; this.tk = []; this.cy = f.yaw; this.snap = true; return true; }
  leave() { this.lift = null; this.f = null; this.v.rideL = null; }
  skip() { if (!this.lift) return; const l = this.lift; this.leave(); this.offTop(l); }
  step(dt, k) {
    this.t += dt; if (this.lift && this.v.LF && !this.v.LF.includes(this.f)) { const f = this.v.LF.find(q => q.l === this.lift); if (f) { f.p = this.f.p; f.v = this.f.v; this.f = f; } else this.leave(); } if (this.lift) { this.sit(dt, k); return; } const n = Math.max(1, Math.ceil(dt / .02)); for (let i = 0; i < n; i++) this.move(dt / n, k); this.where();
    const h = this.run ? runHold(this.run) : this.zone && DANGER.includes(this.zone._hold) ? this.zone._hold : ''; if (h) { const r = this.best(), l = this.R.lifts.find(canRide); this.msg = h; if (r) this.startRun(r); else if (l) this.place(l.ax, l.az, 0); else this.stopped = true; }
    this.near = null; for (const l of this.R.lifts) if (canRide(l) && Math.hypot(l.ax - this.x, l.az - this.z) < 45) { this.near = l; break; }
    this.trail(); this.draw(dt, k);
  }
  move(dt, k) {
    if (this.down > 0) { this.down -= dt; this.sp = 0; return; } const e = 3, dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), here = this.gy(this.x, this.z), g = (this.gy(this.x + dx * e, this.z + dz * e) - this.gy(this.x - dx * e, this.z - dz * e)) / (2 * e), cos = 1 / Math.sqrt(1 + g * g), sn = this.sn ?? 50, turn = (k.left ? 1 : 0) - (k.right ? 1 : 0);
    if (!this.air) {
      const mu = sn < 3 ? .2 : this.run ? .045 : .085, drag = k.up ? .0032 : .0062; let a = -G * g * cos; const slow = mu * G * cos + drag * this.sp * this.sp + (k.down ? 5.5 : 0) + Math.abs(turn) * this.sp * .09;
      if (k.up && this.sp < (sn < 3 ? 2.2 : 4.5)) a += (sn < 3 ? 4 : 2.6) + Math.max(0, g) * G; // skating on the flat, walking where the ground is bare
      if (this.sp > .05 || a > slow) this.sp = Math.max(0, this.sp + (a - slow) * dt); else this.sp = 0; this.sp = Math.min(this.sp, 38);
      const rate = clamp(2.3 - this.sp * .05, .85, 2.3); this.yaw += turn * rate * dt; if (!turn && this.sp < 9) { const q = this.T.grad(this.x, this.z, 8), m = Math.hypot(q[0], q[1]); if (m > .06 && !k.down && !k.up) this.yaw = turnTo(this.yaw, Math.atan2(-q[0], -q[1]), dt * .35); }
      this.lean += (clamp(-turn * (.12 + this.sp * .028), -.62, .62) - this.lean) * Math.min(1, dt * 6); if (k.jump) { this.vy = 4.2 + g * this.sp * .5; this.air = true; k.jump = 0; }
    } else { this.yaw += turn * .9 * dt; this.lean *= 1 - dt * 3; }
    const m = this.sp * (this.air ? 1 : cos) * dt; let nx = this.x + Math.sin(this.yaw) * m, nz = this.z + Math.cos(this.yaw) * m; const hit = this.hit(nx, nz); if (hit) { if (this.sp > 7) this.down = 1.5; const o = Math.hypot(this.x - hit[0], this.z - hit[1]) || 1; nx = hit[0] + (this.x - hit[0]) / o * (hit[2] + .5); nz = hit[1] + (this.z - hit[1]) / o * (hit[2] + .5); this.sp *= .15; }
    const E = H - 30; if (Math.abs(nx) > E || Math.abs(nz) > E) { nx = clamp(nx, -E, E); nz = clamp(nz, -E, E); this.sp *= .5; } this.dist += Math.hypot(nx - this.x, nz - this.z); this.x = nx; this.z = nz; const y = this.gy(nx, nz), was = this.y;
    if (this.air) { this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= y) { this.y = y; this.air = false; if (this.vy < -13) this.down = 1.2; this.land = Math.min(1, -this.vy / 8); this.vy = 0; } } else { const v = (y - here) / dt; if (v < this.vy - G * dt * 3 && this.sp > 9 && this.vy > -1 && this.vy - v > 2.5) { this.air = true; this.y += this.vy * dt; } else { this.y = y; this.vy = v; } } if (this.y < was) this.drop += was - this.y;
  }
  /** The first tree trunk or building in the way: [x, z, radius]. */
  hit(x, z) {
    if (this.y - this.T.at(x, z) < 6) { const g = this.v.TP, c = 40; if (g) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const [a, b, s] of g.get((Math.floor(z / c) + j) * 1000 + Math.floor(x / c) + i) || []) { if (Math.abs(a - x) > 12 || Math.abs(b - z) > 12) continue; const co = Math.cos(a), si = Math.sin(a); for (const [u, w, q] of MD.STAND) { const p = a + (u * co + w * si) * s, r = b + (w * co - u * si) * s; if ((p - x) ** 2 + (r - z) ** 2 < .55 + q * .2) return [p, r, .8]; } } }
    for (const b of this.R.blds) { const B = BUILD[b.k], r = Math.min(B.w, B.d) * .5 + 1; if (['lot', 'panels', 'lake'].includes(B.look) || Math.abs(b.x - x) > r || Math.abs(b.z - z) > r) continue; if (Math.hypot(b.x - x, b.z - z) < r) return [b.x, b.z, r]; } return null;
  }
  trail() { if (this.air || this.down > 0) return; const l = this.tk[this.tk.length - 1]; if (l && Math.hypot(l[0] - this.x, l[2] - this.z) < .9) return; this.tk.push([this.x, this.y, this.z, this.yaw]); if (this.tk.length > this.tn) this.tk.shift(); const p = this.tp, n = this.tk.length; for (let i = 0; i < this.tn; i++) { const q = this.tk[Math.min(i, n - 1)], c = Math.cos(q[3]), s = Math.sin(q[3]); [-.24, -.13, .13, .24].forEach((w, j) => { const o = (i * 4 + j) * 3, x = q[0] + c * w, z = q[2] - s * w; p[o] = x; p[o + 1] = q[1] + .05; p[o + 2] = z; }); } this.tm.geometry.attributes.position.needsUpdate = true; }
  draw(dt, k) {
    const g = this.g, e = 1.2, dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), s = this.air ? clamp(-this.vy / Math.max(4, this.sp), -.4, .5) : Math.atan2(this.gy(this.x - dx * e, this.z - dz * e) - this.gy(this.x + dx * e, this.z + dz * e), 2 * e); this.pitch = lerp(this.pitch ?? s, s, Math.min(1, dt * 12)); g.position.set(this.x, this.y + .03, this.z); g.rotation.set(this.pitch, this.yaw, this.down > 0 ? 1.45 * Math.min(1, (1.5 - this.down) * 5) : this.lean, 'YXZ'); const p = k.down && !this.air ? 'plow' : k.up && this.sp > 5 || this.air ? 'tuck' : 'ski'; for (const q in this.pose) this.pose[q].visible = q === p; g.visible = !this.first; this.sn = this.snow();
    const spray = !this.air && this.sn > 3 && this.down <= 0 ? this.sp * (Math.abs(this.lean) * 2.2 + (k.down ? 1.3 : .06)) : this.down > 1 ? 30 : 0; let c = Math.min(16, spray * dt * 22 + Math.random()); while (c-- > 1) { const i = this.pi++ % this.pv.length, w = this.lean ? Math.sign(this.lean) : Math.random() - .5; this.pp.set([this.x - dx * .6 + (Math.random() - .5) * .5, this.y + .1, this.z - dz * .6 + (Math.random() - .5) * .5], i * 3); this.pv[i] = [dx * this.sp * .3 + dz * w * (1 + this.sp * .16) * Math.random(), 1 + Math.random() * (1 + this.sp * .09), dz * this.sp * .3 - dx * w * (1 + this.sp * .16) * Math.random(), .35 + Math.random() * .35]; }
    for (let i = 0; i < this.pv.length; i++) { const q = this.pv[i]; if (q[3] <= 0) continue; q[3] -= dt; q[1] -= 6 * dt; for (let j = 0; j < 3; j++) this.pp[i * 3 + j] += q[j] * dt; if (q[3] <= 0) this.pp[i * 3 + 1] = -9999; } this.pm.geometry.attributes.position.needsUpdate = true;
  }
  /** On the lift: the seat moves with the lift; W makes the ride faster. */
  sit(dt, k) {
    const l = this.lift, f = this.f; if (!this.v.LF.includes(f) || !canRide(l)) { this.skip(); return; } f.p += dt * LIFTS[l.k].speed * (l.power || 1) * (k.up ? 8 : 2); const s = f.p; // the lift's own drawing leaves this rope to us, so seat and skier stay together
    if (s >= f.flat - Math.max(3, LIFTS[l.k].speed)) { this.skip(); return; } if (!f.at) return; const a = f.at(s, LIFTS[l.k].look === 'rail' ? 0 : 1), look = f.L.look, y = look === 'chair' ? -4.45 : look === 'belt' ? .1 : look === 'tow' ? -4.2 : look === 'rail' ? 1.6 : -4.7; const px = this.x, pz = this.z; const side = look === 'chair' ? .55 : 0; this.x = a[0] - Math.cos(f.yaw) * side; this.z = a[2] + Math.sin(f.yaw) * side; this.y = a[1] + y; this.yaw = f.yaw; this.prog = s / f.flat; const sit = look === 'chair', show = sit || look === 'tow' || look === 'belt'; for (const q in this.pose) this.pose[q].visible = show && q === (sit ? 'sit' : 'ski'); this.g.visible = show && !this.first; this.g.position.set(this.x, this.y, this.z); this.g.rotation.set(sit ? 0 : -a[3], this.yaw, 0, 'YXZ'); this.sp = dt ? Math.hypot(this.x - px, this.z - pz) / dt : 0; this.pm.geometry.attributes.position.needsUpdate = true;
  }
  /** The camera behind the skier, or from the skier's own eyes. */
  camera(cam, dt) {
    const on = !!this.lift, k = this.snap ? 1 : 1 - Math.exp(-dt * (on ? 8 : 4)); this.cy = turnTo(this.cy, this.yaw, k); if (!this.held && !on) { this.look[0] *= Math.exp(-dt * 1.6); this.look[1] *= Math.exp(-dt * 1.6); } const a = this.cy + this.look[0], c = this.v.c; let px, py, pz, tx, ty, tz;
    if (this.first) { const dx = Math.sin(a), dz = Math.cos(a), h = on ? 1.1 : 1.65; px = this.x + dx * .3; pz = this.z + dz * .3; py = this.y + h; tx = px + dx * 10; tz = pz + dz * 10; ty = py - 10 * Math.sin((on ? -.1 : this.pitch || 0) * .9 + .06 - this.look[1]); }
    else { const big = on && !['chair', 'tow', 'belt'].includes(this.f.L.look), d = on ? big ? 17 : 6.5 : 5.6 + this.sp * .07, slope = Math.max(-.08, this.pitch || 0), e = clamp((on ? .16 : .3 - slope * .45) + this.look[1], -.5, 1.3), dx = Math.sin(a), dz = Math.cos(a); px = this.x - dx * d * Math.cos(e); pz = this.z - dz * d * Math.cos(e); py = this.y + 1.5 + d * Math.sin(e); py = Math.max(py, this.gy(clamp(px, -H, H), clamp(pz, -H, H)) + 1.1); const n = on ? 1 : 3.5; tx = this.x + dx * n; tz = this.z + dz * n; ty = this.y + 1.2 - (on ? 0 : n * Math.tan(slope) * .8); }
    this.fy = this.snap || this.first ? py : lerp(this.fy, py, 1 - Math.exp(-dt * 12)); cam.position.set(px, this.first ? py : this.fy, pz); cam.up.set(0, 1, 0); const fov = clamp(58 + this.sp * (on ? 0 : .5), 58, 76); cam.fov = this.snap ? fov : lerp(cam.fov, fov, Math.min(1, dt * 3)); cam.near = .4; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.lookAt(tx, ty, tz); Object.assign(c, { x: this.x, z: this.z, y: this.y, d: 90, yaw: a + Math.PI, pitch: .3 }); Object.assign(this.v.t, { x: this.x, z: this.z, d: 90, yaw: c.yaw, pitch: .3 }); this.snap = false;
  }
}
