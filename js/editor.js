// The freeform run editor: control points, freehand drawing, widths, bridges and tunnels, live height and slope profiles.
import { clamp, sum } from './util.js';
import { CFG, LEVELS } from './config.js';
import { LIFTS } from './catalog.js';
import { L, num, money, esc, nm } from './i18n.js';
import * as X from './sim.js'; import * as B from './build.js';
import { nearRun, crossings } from './net.js'; import * as SN from './snow.js';
import { chart } from './chart.js'; import * as T from './text.js';
const H = CFG.site / 2, STEEP = LEVELS[2].max;
export const COL = { flat: '#87b9d6', steep: '#d9533f', up: '#a066d3', thin: '#e0a02e', join: '#ffffff' };
export const newTool = (edit, from) => edit ? { t: 'run', k: 'run', edit, pts: edit.pts.map(p => [...p]), o: { width: edit.width, curve: edit.curve ?? 1, kind: edit.kind, light: edit.light, snow: edit.snow }, sel: null, tab: 'shape', from: from || 'end', h: [], f: [] } : { t: 'run', k: 'run', pts: [], o: { width: 34, curve: 1, kind: 'piste', light: 0, snow: .8 }, sel: null, tab: 'shape', from: 'end', h: [], f: [] };
/* ---------- history of the drawing itself ---------- */
const copy = t => JSON.stringify([t.pts, t.o]);
export function remember(t) { const s = copy(t); if (t.h[t.h.length - 1] === s) return; t.h.push(s); if (t.h.length > 100) t.h.shift(); t.f.length = 0; }
export function step(t, back) { const a = back ? t.h : t.f, b = back ? t.f : t.h; if (!a.length) return false; b.push(copy(t)); [t.pts, t.o] = JSON.parse(a.pop()); t.sel = null; return true; }
/* ---------- points ---------- */
/** Add a point: in the middle when the line was touched, otherwise at the open end. Returns its index. */
export function addPoint(t, p, st, lim = 0) {
  remember(t); if (st && t.pts.length > 1) { const q = nearRun(st, p[0], p[1]); if (q.d < q.half + lim && q.s > 8 && q.s < st.flat - 8) { const k = Math.floor(st.ci[q.i]) + 1, a = t.pts[k - 1]; t.pts.splice(k, 0, [p[0], p[1], null, a[3] || 0]); return k; } }
  if (t.from === 'start') { t.pts.unshift([p[0], p[1], null, 0]); return 0; } t.pts.push([p[0], p[1], null, 0]); return t.pts.length - 1;
}
export function removePoint(t, i) { if (t.pts.length <= (t.edit ? 2 : 1)) return; remember(t); t.pts.splice(i, 1); t.sel = null; }
/** Freehand line to a small number of control points that keep its shape. */
export function simplify(p, tol = 7) { if (p.length < 3) return p.slice(); let k = 0, m = 0; const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (let i = 1; i < p.length - 1; i++) { const u = clamp(((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dz) / l / l), d = Math.hypot(p[i][0] - a[0] - dx * u, p[i][1] - a[1] - dz * u); if (d > m) { m = d; k = i; } } return m > tol ? [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)] : [a, b]; }
export function freehand(t, p) { if (p.length < 2) return; remember(t); let q = simplify(p); if (t.pts.length && t.from === 'start') { if (Math.hypot(q[0][0] - t.pts[0][0], q[0][1] - t.pts[0][1]) < 90) q.shift(); t.pts.unshift(...q.reverse().map(v => [v[0], v[1], null, 0])); } else { const e = t.pts[t.pts.length - 1]; if (e && Math.hypot(q[0][0] - e[0], q[0][1] - e[1]) < 90) q.shift(); t.pts.push(...q.map(v => [v[0], v[1], null, 0])); } }
/* ---------- checks shown on the ground ---------- */
/** Is this end of the run joined to something? */
export function joined(R, x, z, top, skip) {
  for (const l of R.lifts) { if (Math.hypot((top ? l.bx : l.ax) - x, (top ? l.bz : l.az) - z) < CFG.snap) return true; if (l.mid && Math.hypot(l.ax + (l.bx - l.ax) * l.mid - x, l.az + (l.bz - l.az) * l.mid - z) < CFG.snap) return true; }
  for (const r of R.runs) { if (r === skip) continue; const q = nearRun(r._st, x, z); if (q.d < q.half + 45) return true; } return !top && R.blds.some(b => b.linked && Math.hypot(b.x - x, b.z - z) < CFG.walkRadius);
}
export function study(S, R, t) {
  const p = t.plan; if (!p) return; const st = p.st, n = st.line.length, cls = new Array(n).fill('flat'), len = { steep: 0, up: 0, thin: 0 }, cold = X.inSeason(S, R); const seg = i => i ? Math.hypot(st.s[i] - st.s[i - 1], st.y[i] - st.y[i - 1]) : 0;
  for (let i = 0; i < n; i++) { const thin = cold && st.sp[i] !== 2 && SN.depth(R._g.c[SN.cellAt(...st.line[i])]) < CFG.minDepth, up = st.g[i] < -3, steep = st.g[i] > STEEP; if (steep) len.steep += seg(i); if (up) len.up += seg(i); if (thin) len.thin += seg(i); cls[i] = up ? 'up' : steep ? 'steep' : thin ? 'thin' : 'flat'; }
  const a = st.line[0], b = st.line[n - 1], X0 = []; for (const r of R.runs) if (r !== t.edit) for (const c of crossings(st, r._st)) X0.push({ ...c, name: r.name });
  p.look = { cls, len, top: joined(R, a[0], a[1], true, t.edit), end: joined(R, b[0], b[1], false, t.edit), cross: X0 };
}
/* ---------- profiles ---------- */
const thin = (st, m = 110) => { const n = st.line.length, k = Math.max(1, Math.ceil(n / m)), o = []; for (let i = 0; i < n; i += k) o.push(i); if (o[o.length - 1] !== n - 1) o.push(n - 1); return o; };
export function profiles(st, id, h = 110, mini = true, sec) {
  const ix = thin(st), x = ix.map(i => num(st.s[i]) + ' m'), on = ix.map(i => st.line[i]); return `<div class="prof">${sec !== 'g' ? chart({ id: id + 'e', title: L('Height, m', '高度（m）'), x, series: [{ name: L('Height', '高度'), data: ix.map(i => st.y[i]) }], f: v => num(v), h, zero: false, area: 1, mini, on }) : ''}${sec !== 'e' ? chart({ id: id + 'g', title: L('Slope, %', '坡度（%）'), x, series: [{ name: L('Slope', '坡度'), data: ix.map(i => st.g[i]), c: 2 }], f: v => num(v), h, mini, on }) : ''}</div>`;
}
const fact = (k, v, c = '') => `<div class="fact"><span>${k}</span><b class="${c}">${v}</b></div>`, deg = v => num(Math.atan(v / 100) * 57.2958, 1) + '°';
/** Every measured number of a run, with prices from the plan when there is one. */
export function facts(st, r, p, S, R) {
  const m = v => num(v) + ' m', o = [[L('Start height', '起點海拔'), m(st.y[0])], [L('End height', '終點海拔'), m(st.y[st.y.length - 1])], [L('Highest and lowest', '最高與最低'), `${num(st.hi)} / ${m(st.lo)}`], [L('Map distance', '水平距離'), m(st.flat)], [L('Length on the ground', '實際長度'), m(st.len)], [L('Vertical drop', '垂直落差'), m(st.drop)], [L('Average slope', '平均坡度'), `${num(st.avg, 1)}% · ${deg(st.avg)}`], [L('Steepest', '最大坡度'), `${num(st.max, 1)}% · ${deg(st.max)}`], [L('Gentlest', '最小坡度'), `${num(st.min, 1)}% · ${deg(st.min)}`], [L('Uphill parts', '上坡路段'), `${m(st.up)}${st.upMax ? ` · ${L('longest', '最長')} ${m(st.upMax)}` : ''}`], [L('Width', '寬度'), st.wMin === st.wMax ? m(st.wAvg) : `${num(st.wMin)}–${m(st.wMax)}`], [L('Area', '面積'), num(st.area / 1e4, 2) + ' ha'], [L('Turns', '彎曲度'), num(st.curv) + L('° per 100 m', '°/100 m')], [L('Skiing time', '滑行時間'), num(st.time, 1) + L(' min', ' 分')], [L('Comfortable capacity', '舒適容量'), num(st.cap) + L(' people', ' 人')]];
  if (st.bridge) o.push([L('Bridges', '橋梁'), m(st.bridge)]); if (st.tunnel) o.push([L('Tunnels', '隧道'), m(st.tunnel)]);
  if (p) { const c = p.parts; o.push([L('Ground work', '整地'), money(c.ground, 1)], [L('Moving earth', '土方'), `${num(st.earth)} m³ · ${money(c.earth, 1)}`], [L('Trees to clear', '砍樹'), `${num(p.trees, 1)} ha · ${money(c.trees, 1)}`]); if (c.spans) o.push([L('Bridges and tunnels', '橋梁與隧道'), money(c.spans, 1)]); o.push([L('Snowmaking pipes', '造雪管線'), money(c.snow, 1)], [L('Lights', '照明'), money(c.light, 1)], [L('Construction time', '工期'), `${p.days} ${L('days', '天')}`]); }
  o.push([L('Water for 30 cm of snow', '造 30 cm 雪所需水量'), num(st.area * .3 * .45 * r.snow) + ' m³'], [L('Grooming cost each time', '每次壓雪費用'), money(p ? p.groomCost : st.area / 1e4 / 4 * 60)]); return o.map(q => fact(...q)).join('');
}
export const perSeg = r => { const st = r._st, n = r.seg.length; return r.seg.map((s, i) => { const k = Math.floor((i + .5) / n * (st.g.length - 1)), q = r._sg[i]; return { m: st.len * i / n, g: st.g[k], y: q.y, w: q.w, d: X.depth(s), c: SN.cond(s), open: r._open ? r._open[i] : true, kind: q.kind }; }); };
/* ---------- the tool bar ---------- */
export function bar(A, u) { // u = small HTML helpers from pages.js
  const t = A.tool, p = t.plan, S = A.S, R = A.R, { btn, slide, sel, seg, rating } = u, s = p && p.st, q = s && rating(A, s.level, R), cost = p ? t.edit ? X.changeCost(S, R, t.edit, p) : p.cost : 0, er = p && p.errs.length ? `<p class="err">${T.errText(p.errs[0])}</p>` : '', ok = p && p.ok && (S.cash >= cost || S.mode === 'sandbox'), k = p && p.look, P = t.sel !== null ? t.pts[t.sel] : null;
  const warn = []; if (k) { if (!k.top) warn.push([COL.steep, L('Start is not joined to a lift or run', '起點未連接纜車或雪道')]); if (!k.end) warn.push([COL.steep, L('End is not joined to a lift, run or village', '終點未連接纜車、雪道或基地')]); if (k.len.up > 15) warn.push([COL.up, L(`Uphill ${num(k.len.up)} m`, `上坡 ${num(k.len.up)} m`)]); if (k.len.steep > 15) warn.push([COL.steep, L(`Very steep ${num(k.len.steep)} m`, `極陡 ${num(k.len.steep)} m`)]); if (k.len.thin > 15) warn.push([COL.thin, L(`Thin snow ${num(k.len.thin)} m`, `積雪不足 ${num(k.len.thin)} m`)]); const j = k.cross.filter(c => !c.apart).length, a = k.cross.length - j; if (j) warn.push([COL.join, L(`${j} ${j > 1 ? 'crossings that join' : 'crossing that joins'} runs`, `${j} 處與雪道相接`)]); if (a) warn.push(['#8b949c', L(`${a} crossed by bridge or tunnel`, `${a} 處以橋或隧道跨越`)]); }
  const head = `<header><b>${t.edit ? esc(t.edit.name) : L('Ski run', '雪道')}</b>${p ? `<b class="${S.cash < cost ? 'neg' : ''}">${money(cost, 1)}</b>` : ''}</header>`;
  let body = ''; if (t.draw) body = `<p>${L('Drag on the mountain to draw. Use two fingers to move the view.', '在山上拖曳繪製，用兩指移動視角。')}</p>`; else if (!t.pts.length) body = `<p>${L('Tap the top of the run, or draw it by hand.', '點選雪道頂端，或直接手繪。')}</p>`; else if (t.pts.length < 2) body = `<p>${L('Tap the next points down the mountain.', '往山下繼續點選。')}</p>`;
  else body = `<div class="mini"><i class="lv ${q.k}" style="background:${q.c}"></i>${q.t} · ${num(s.len)} m · ${L('drop', '落差')} ${num(s.drop)} m · ${num(s.avg)}% / ${num(s.max)}% · ${num(s.time, 1)} ${L('min', '分')}</div>`;
  const lg = warn.length ? `<div class="flags">${warn.map(w => `<span><i style="background:${w[0]}"></i>${w[1]}</span>`).join('')}</div>` : ''; let mid = '';
  if (P) { const last = t.sel === t.pts.length - 1; mid = `<div class="pt"><b>${L(`Point ${t.sel + 1} of ${t.pts.length}`, `控制點 ${t.sel + 1}／${t.pts.length}`)}</b>${slide('pw', L('Width here', '此處寬度'), 8, 120, P[2] || t.o.width, v => v + ' m', 2)}${last ? '' : seg('pk', [[0, L('Ground', '地面')], [1, L('Bridge', '橋梁')], [2, L('Tunnel', '隧道')]], P[3] || 0)}<div class="act">${P[2] ? btn(L('Use run width', '使用整體寬度'), 'pauto') : ''}${btn(L('Delete point', '刪除此點'), 'pdel', '', t.pts.length < 2)}${t.edit && t.sel > 0 && !last ? btn(L('Split run here', '在此分成兩條'), 'psplit') : ''}${btn(L('Done', '完成'), 'poff')}</div></div>`; }
  else if (t.pts.length > 1) { mid = `${seg('rtab', [['shape', L('Shape', '形狀')], ['prof', L('Profile', '剖面')], ['facts', L('Facts', '數據')]], t.tab)}`; if (t.tab === 'shape') mid += `<div class="opts">${sel('rk', [['piste', L('Ski run', '一般雪道')], ['link', L('Traverse', '連接道')], ['park', L('Terrain park', '地形公園')], ['xc', L('Cross-country', '越野滑雪')]], t.o.kind)}${slide('rw', L('Width', '寬度'), 8, 120, t.o.width, v => v + ' m', 2)}${slide('rc', L('Bends', '彎道'), 0, 100, Math.round(t.o.curve * 100), v => v < 5 ? L('sharp', '銳利') : v > 95 ? L('round', '圓滑') : v + '%', 5)}${slide('rs', L('Snowmaking', '造雪覆蓋'), 0, 100, Math.round(t.o.snow * 100), v => v + '%', 10)}${slide('rl', L('Lights', '照明覆蓋'), 0, 100, Math.round(t.o.light * 100), v => v + '%', 10)}</div>`; else if (t.tab === 'prof') mid += profiles(s, 'ed', innerWidth < 760 ? 96 : 116); else mid += `<div class="more">${facts(s, t.o, p, S, R)}</div>`; }
  const n = t.pts.length; return `${head}${body}${er}${t.live ? '' : lg}${mid}<div class="act">${n > 1 && !P ? btn(t.edit ? L('Apply', '套用') : L('Build', '建造'), 'ok', 'main', !ok) : ''}${btn(t.draw ? L('Stop drawing', '結束手繪') : L('Draw by hand', '手繪'), 'draw', t.draw ? 'main' : '')}${n > 1 && !P ? btn(t.from === 'start' ? L('Extend: top', '延伸：頂端') : L('Extend: bottom', '延伸：底端'), 'flip') + btn(L('Find route', '自動路線'), 'smart') : ''}${btn(u.svg('M9 7L4 12l5 5M4 12h10a5 5 0 010 10'), 'pundo', 'ico', !t.h.length)}${btn(u.svg('M15 7l5 5-5 5M20 12H10a5 5 0 000 10'), 'predo', 'ico', !t.f.length)}${btn(L('Cancel', '取消'), 'cancel')}</div>`;
}
