// The little map shown while skiing: the ground in relief, every run in its difficulty colour, the lifts, and the skier. North is up.
// Small, it follows the skier; opened, it shows the whole resort.
// Kept plain on purpose: every run is a smooth pale line, and only the run or lift in use stands out and has a name.
import { CFG, LEVELS } from './config.js';
import { clamp } from './util.js';
const H = CFG.site / 2, VIEW = 1500, FONT = '600 12px Inter,"Noto Sans TC",sans-serif';
/** A line without its small bends: points every 20 m, each averaged with its neighbours within reach metres. */
function smooth(line, reach) {
  const p = [line[0]]; let left = 20; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = left; for (; s <= n; s += 20) p.push([a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n]); left = s - n; } p.push(line[line.length - 1]);
  const w = Math.round(reach / 20); return p.map((_, i) => { const k = Math.min(w, i, p.length - 1 - i); let x = 0, z = 0; for (let j = i - k; j <= i + k; j++) { x += p[j][0]; z += p[j][1]; } return [x / (2 * k + 1), z / (2 * k + 1)]; });
}
export class MiniMap {
  constructor(R) {
    this.R = R; this.el = document.createElement('canvas'); this.big = false; this.far = new Map(R.runs.map(r => [r, smooth(r._st.line, 200)])); this.near = new Map(R.runs.map(r => [r, smooth(r._st.line, 60)])); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const add = (x, z) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); };
    for (const r of R.runs) for (const p of r._st.line) add(p[0], p[1]); for (const z of R.zones || []) for (const p of z._st.rings.flat()) add(p[0], p[1]); for (const l of R.lifts) { add(l.ax, l.az); add(l.bx, l.bz); }
    this.w = clamp(Math.max(b - a, d - c) * 1.12, 900, CFG.site); this.x = clamp((a + b) / 2, -H + this.w / 2, H - this.w / 2) - this.w / 2; this.z = clamp((c + d) / 2, -H + this.w / 2, H - this.w / 2) - this.w / 2;
  }
  /** The part that does not move, drawn once for each size. */
  base(px, dpr, big) {
    const n = 128, small = document.createElement('canvas'); small.width = small.height = n; const g = small.getContext('2d'), im = g.createImageData(n, n), T = this.R._t, s = this.w / n;
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const q = T.grad(this.x + (i + .5) * s, this.z + (j + .5) * s, 20), v = clamp(.95 + (q[0] + q[1]) * .14, .82, 1); im.data[k] = 238 * v; im.data[k + 1] = 243 * v; im.data[k + 2] = 247 * v; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); const c = this.bg = document.createElement('canvas'); c.width = c.height = Math.round(px * dpr); const o = c.getContext('2d'); o.scale(dpr, dpr); o.imageSmoothingQuality = 'high'; o.drawImage(small, 0, 0, px, px); o.lineCap = o.lineJoin = 'round';
    const runs = this.R.runs.filter(r => !(r.ready > 0));
    for (const z of this.R.zones || []) { this.rings(o, z, px); o.globalAlpha = .16; o.fillStyle = '#d98a2b'; o.fill('evenodd'); o.globalAlpha = .7; o.strokeStyle = '#d98a2b'; o.lineWidth = 1.4; o.setLineDash([5, 4]); o.stroke(); o.setLineDash([]); }
    for (const r of runs) { o.globalAlpha = r._hold ? .16 : .42; o.strokeStyle = LEVELS[r._st.level].color; o.lineWidth = big ? 3 : 2.6; this.path(o, this.far.get(r), px); o.stroke(); }
    o.globalAlpha = .5; o.strokeStyle = o.fillStyle = '#4a5a68'; o.lineWidth = 1; for (const l of this.R.lifts) { if (l.ready > 0) continue; const a = this.at(l.ax, l.az, px), b = this.at(l.bx, l.bz, px); o.beginPath(); o.moveTo(...a); o.lineTo(...b); o.stroke(); }
  }
  name(o, t, x, y, px) { o.font = FONT; o.textAlign = 'center'; o.textBaseline = 'middle'; const w = o.measureText(t).width / 2 + 7; x = clamp(x, w + 4, px - w - 4); y += y < 44 ? 26 : -26; o.fillStyle = '#101d2be6'; o.beginPath(); o.roundRect(x - w, y - 11, w * 2, 22, 6); o.fill(); o.fillStyle = '#fff'; o.fillText(t, x, y + 1); }
  at(x, z, px) { return [(x - this.x) / this.w * px, (z - this.z) / this.w * px]; }
  rings(o, z, px) { o.beginPath(); for (const r of z._st.rings) r.forEach((p, i) => o[i ? 'lineTo' : 'moveTo'](...this.at(p[0], p[1], px))); }
  path(o, line, px) { o.beginPath(); line.forEach((p, i) => { const q = this.at(p[0], p[1], px); i ? o.lineTo(...q) : o.moveTo(...q); }); }
  /** q = the ride. top = free height below the name box and buttons. */
  draw(q, top, name) {
    const px = Math.round(this.big ? Math.min(560, innerWidth - 16, innerHeight - top - (innerWidth < 760 ? 16 : 70)) : innerWidth < 760 || innerHeight < 481 ? 118 : 190), dpr = Math.min(2, devicePixelRatio || 1), full = this.big ? px : Math.round(px * Math.max(1, this.w / VIEW)), key = px + ',' + dpr + this.big, el = this.el; if (px < 60) { el.hidden = true; return; } el.hidden = false;
    if (key !== this.key) { this.key = key; el.width = el.height = Math.round(px * dpr); this.base(full, dpr, this.big); } el.style.cssText = `top:${top}px;width:${px}px;height:${px}px`;
    const o = el.getContext('2d'), p = this.at(q.x, q.z, full), ox = clamp(p[0] - px / 2, 0, full - px), oz = clamp(p[1] - px / 2, 0, full - px); o.setTransform(dpr, 0, 0, dpr, 0, 0); o.drawImage(this.bg, -ox, -oz, full, full); o.translate(-ox, -oz); o.lineCap = o.lineJoin = 'round';
    if (q.run && !q.lift) { this.path(o, this.near.get(q.run), full); o.strokeStyle = '#fff'; o.lineWidth = this.big ? 8 : 6; o.stroke(); o.strokeStyle = LEVELS[q.run._st.level].color; o.lineWidth = this.big ? 4.5 : 3.4; o.stroke(); }
    if (q.zone && !q.lift) { this.rings(o, q.zone, full); o.strokeStyle = '#d98a2b'; o.lineWidth = this.big ? 3.5 : 2.6; o.stroke(); }
    if (q.lift) { const l = q.lift; o.beginPath(); o.moveTo(...this.at(l.ax, l.az, full)); o.lineTo(...this.at(l.bx, l.bz, full)); o.strokeStyle = '#fff'; o.lineWidth = 6; o.stroke(); o.strokeStyle = '#101d2b'; o.lineWidth = 2.6; o.stroke(); }
    if (this.big && name) this.name(o, name, p[0], p[1], px); const yaw = q.lift && q.f ? q.f.yaw : q.yaw; o.translate(clamp(p[0], ox + 9, ox + px - 9), clamp(p[1], oz + 9, oz + px - 9)); o.rotate(Math.PI - yaw); o.scale(this.big ? 1.25 : 1, this.big ? 1.25 : 1); o.beginPath(); o.moveTo(0, -9); o.lineTo(6.5, 7); o.lineTo(0, 3.6); o.lineTo(-6.5, 7); o.closePath(); o.lineWidth = 4; o.strokeStyle = '#fff'; o.stroke(); o.fillStyle = '#ff5a1f'; o.fill();
  }
}
