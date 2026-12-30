// Weather for a resort, hour by hour. Simulated, or real recorded weather where the game has it.
import { clamp, lerp, Rng, hash, DEG, smooth } from './util.js';
import { CFG } from './config.js';
import { W } from './geo.js';
export const DAY0 = Date.UTC(2026, 0, 1);
export const dateOf = min => new Date(DAY0 + min * 60000);
export const doyOf = min => { const d = dateOf(min); return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5); };
/** Wet-bulb temperature (Stull 2011). */
export function wetBulb(t, rh) { rh = clamp(rh, 5, 99); return t * Math.atan(.151977 * Math.sqrt(rh + 8.313659)) + Math.atan(t + rh) - Math.atan(rh - 1.676331) + .00391838 * rh ** 1.5 * Math.atan(.023101 * rh) - 4.686035; }
export function sun(lat, min) { const d = -23.44 * DEG * Math.cos(2 * Math.PI * (doyOf(min) + 10) / 365), h = (mod(min, 1440) / 60 - 12) * 15 * DEG, s = Math.sin(lat * DEG) * Math.sin(d) + Math.cos(lat * DEG) * Math.cos(d) * Math.cos(h), el = Math.asin(clamp(s, -1, 1)); let az = Math.acos(clamp((Math.sin(d) - Math.sin(lat * DEG) * s) / Math.max(1e-6, Math.cos(lat * DEG) * Math.cos(el)), -1, 1)); if (h > 0) az = 2 * Math.PI - az; return { el, az }; }
const monthly = (a, min) => { const d = dateOf(min), m = d.getUTCMonth(), f = (d.getUTCDate() - 15) / 30.4, n = (m + (f < 0 ? 11 : 1)) % 12; return lerp(a[m], a[n], Math.abs(f)); };
const mod = (a, b) => ((a % b) + b) % b;
/* ---------- weather that hangs together ----------
   Every random part is a smooth wave through time (knots a few hours, days or years apart) and through space (neighbouring
   resorts share the same storms and the same kind of winter). The same seed always gives the same weather. */
const F = new WeakMap();
function knot(geo, seed, kind, k, freq) {
  let c = F.get(geo); if (!c) { const a = geo.lat * DEG, b = geo.lon * DEG; F.set(geo, c = { u: [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)], m: new Map() }); }
  if (c.s !== seed) { c.s = seed; c.m.clear(); } const id = kind + k; let v = c.m.get(id); if (v !== undefined) return v; if (c.m.size > 6000) c.m.clear();
  const r = new Rng(hash(seed, kind, k)); v = 0; for (let i = 0; i < 6; i++) { const z = r.range(-1, 1), p = r.range(0, 6.2832), q = Math.sqrt(1 - z * z); v += Math.cos(freq * (c.u[0] * q * Math.cos(p) + c.u[1] * q * Math.sin(p) + c.u[2] * z) + r.range(0, 6.2832)); } v *= .57735; c.m.set(id, v); return v;
}
/** Smooth noise with mean 0 and spread 1. x counts knots. */
const wave = (geo, seed, kind, x, freq = 5) => { const k = Math.floor(x), a = (x - k) * Math.PI / 2; return knot(geo, seed, kind, k, freq) * Math.cos(a) + knot(geo, seed, kind, k + 1, freq) * Math.sin(a); };
/** Winters are counted by the January (north) or July (south) in their middle. */
const winterX = (geo, min) => (min / 1440 - (geo.lat >= 0 ? 15 : 196)) / 365.25;
export const winterOf = (geo, min) => Math.round(winterX(geo, min));
/** How this year differs from normal: warmer or colder, wetter or drier, early or late. */
export function yearAnomaly(geo, seed, min) {
  const x = winterX(geo, min), h = min / 60, k = clamp(Math.abs(geo.lat) / 35, .3, 1), long = wave(geo, seed, 'era', x / 4, 2.5), g = x - Math.round(x);
  const dT = (.55 * long + .83 * wave(geo, seed, 'yt', x, 3)) * 1.5 * k + wave(geo, seed, 'mt', h / 720, 4) * 1.1 * k, pf = Math.exp(.23 * (.35 * wave(geo, seed, 'era2', x / 3, 2.5) + .94 * wave(geo, seed, 'yp', x, 4)) + .3 * wave(geo, seed, 'mp', h / 620, 6) - .07);
  const sh = lerp(knot(geo, seed, 'sa', Math.round(x), 4), knot(geo, seed, 'ss', Math.round(x), 4), smooth(-.09, .09, g)) * 9 * (1 - smooth(.33, .5, Math.abs(g))); return { dT, pf, shift: sh };
}
/* ---------- the deep freeze: a rare winter far colder than any normal one ----------
   ice = { t0, seed } sits with the weather settings of the game: the first one is the first winter whose middle lies after t0, then one in every four or five. All resorts have it together. */
/** Before the second winter of a new game, so the first deep freeze never hits a beginner. */
export const ICE0 = 918720;
/** Everyone in a shared world gets the same freezes. */
export const worldIce = id => ({ t0: ICE0, seed: hash('world', id) });
const firstIce = (geo, ice) => Math.ceil(winterX(geo, ice.t0) + .1);
export function isFreeze(geo, y, ice) { if (!ice) return false; const k = y - firstIce(geo, ice); if (k <= 0) return k === 0; const b = Math.floor((k - 1) / 5); return (k - 1) % 5 === 1 + new Rng(hash('ice', ice.seed, b)).int(4); }
/** How strongly a freeze holds now, 0 to 1. It arrives in autumn and leaves in spring. */
export function freezeAt(geo, min, ice) { if (!ice) return 0; const x = winterX(geo, min), y = Math.round(x); return isFreeze(geo, y, ice) ? 1 - smooth(.2, .32, Math.abs(x - y)) : 0; }
/** Degrees below normal: steady cold, and spells of some days that are far worse. */
const freezeDeg = (geo, min, ice, f) => f ? f * clamp(Math.abs(geo.lat) / 35, .4, 1) * (11 + 13 * smooth(.35, 1.5, wave(geo, ice.seed, 'ice', min / 60 / 130, 2))) : 0;
/** The character of one winter, in words the game can show. Only used once that winter is over, or for tests. */
export function winterType(geo, seed, y, ice) { let t = 0, p = 0; const c = (y * 365.25 + (geo.lat >= 0 ? 15 : 196)) * 1440; for (let i = -5; i <= 5; i++) { const a = yearAnomaly(geo, seed, c + i * 14 * 1440); t += a.dT / 11; p += Math.log(a.pf) / 11; } p = Math.exp(p); const sa = knot(geo, seed, 'sa', y, 4) * 9, ss = knot(geo, seed, 'ss', y, 4) * 9, o = []; if (t > 1) o.push('warm'); if (t < -1) o.push('cold'); if (p < .78) o.push('dry'); if (p > 1.2) o.push('snowy'); if (sa < -8) o.push('early'); if (sa > 8) o.push('late'); if (ss < -8) o.push('earlyspring'); if (ss > 8) o.push('latespring'); if (isFreeze(geo, y, ice)) return { y, dT: t - 14, pf: p, sa, ss, tags: ['ice', ...o.filter(k => k !== 'warm' && k !== 'cold')] }; return { y, dT: t, pf: p, sa, ss, tags: o }; }
const probit = p => { const q = p < .5 ? p : 1 - p, t = Math.sqrt(-2 * Math.log(q)), z = t - (2.30753 + .27061 * t) / (1 + .99229 * t + .04481 * t * t); return p < .5 ? z : -z; }; // z with P(X > z) = p
/** New weather state for a resort. seed is the world seed: all resorts in a game share it. */
export const newWeather = seed => ({ seed, now: null });
/** Weather at one moment, at the climate cell height. Pure: same inputs, same answer. o: sandbox {temp, snow, storm}. */
export function weatherAt(geo, seed, min, mode, o = {}, y0) {
  const cl = geo.cl, h = mod(min, 1440) / 60, hr = min / 60, A = o.flat ? { dT: 0, pf: 1, shift: 0 } : yearAnomaly(geo, seed, min), tm = min - A.shift * 1440, day = Math.sin((h - 9) / 24 * 2 * Math.PI);
  const t0 = monthly(cl.t, tm), pday = Math.max(.02, monthly(cl.p, min) * A.pf), wind0 = monthly(cl.w, min) + 1.7 * clamp((geo.relief || 0) / 1200), rh0 = monthly(cl.rh, min), dtr = Math.max(3.5, monthly(cl.dtr, min) * 1.05), cont = clamp(Math.abs(geo.lat) / 60, .25, 1) * 4.2;
  const f = clamp(.07 + pday * .062, .02, .6), z = probit(f), q = .8 * wave(geo, seed, 'w1', hr / 13, 11) + .6 * wave(geo, seed, 'w2', hr / 38, 7), wet = q > z, m = Math.exp(-z * z / 2) * .39894 / f - z, inten = wet ? (q - z) / m * Math.exp(.5 * wave(geo, seed, 'wi', hr / 9, 14) - .125) : 0;
  const cloud = clamp(.06 + .9 * smooth(z - 1.7, z + .05, q) + .06 * wave(geo, seed, 'cl', hr / 4, 20)), syn = cont * (.8 * wave(geo, seed, 's1', hr / 62, 5) + .6 * wave(geo, seed, 's2', hr / 24, 8)), gust = Math.exp(.4 * wave(geo, seed, 'g1', hr / 8, 14) + .34 * wave(geo, seed, 'g2', hr / 31, 7) - .14) * (wet ? 1.08 + .42 * Math.min(2.4, inten) : .9);
  let n = { t: t0 + A.dT + syn + .5 * wave(geo, seed, 'an', hr / 3, 20) + day * dtr / 2 * (1.2 - cloud * .7), p: wet ? pday / 24 / f * inten : 0, w: wind0 * gust + .4, dir: mod(275 + 75 * wave(geo, seed, 'di', hr / 26, 6), 360), cloud, rh: clamp(rh0 + (wet ? 20 : -5) - day * 10 + 2 * wave(geo, seed, 'rh', hr / 5, 15), 12, 99), src: 'sim' };
  if (mode === 'real') { const v = real(geo, min); if (v) { n = { ...n, ...v }; if (v.rh === undefined) n.rh = clamp(rh0 + (v.p > .05 ? 18 : -4) + (v.cloud - .5) * 14 - day * 9, 12, 99); if (v.src === 'era5' && y0 !== undefined && winterOf(geo, min) !== y0) { n.t += A.dT; n.p *= A.pf; n.vary = 1; } } }
  if (n.src !== 'live') { const f = freezeAt(geo, min, o.ice); if (f > 0) { n.ice = f; n.iceT = freezeDeg(geo, min, o.ice, f); n.t -= n.iceT; n.p *= 1 - .15 * f; n.src = 'sim'; n.stamp = ''; } }
  n.t += o.temp || 0; n.p *= o.snow === undefined ? 1 : o.snow; if (o.storm && min >= o.storm.t0 && min < o.storm.t1) { const k = smooth(0, 180, min - o.storm.t0) * smooth(0, 240, o.storm.t1 - min); n.p = Math.max(n.p, o.storm.p * k); n.w = Math.max(n.w, o.storm.w * k); n.cloud = Math.max(n.cloud, .95 * k); n.t = lerp(n.t, Math.min(n.t, o.storm.t), k); n.storm = 1; }
  n.fog = n.cloud > .5 && n.rh > 82 ? smooth(1, 1.9, wave(geo, seed, 'fg', hr / 7, 12)) * smooth(7, 2.5, n.w) : 0;
  n.elev = n.elev0 ?? cl.elev; n.day = day * dtr / 2 * (1.2 - n.cloud * .7); n.frz = Math.max(0, n.elev + n.t / CFG.lapse * 1000); const s = sun(geo.lat, min); n.sun = Math.max(0, Math.sin(s.el)) * (1 - .78 * n.cloud); n.up = s.el; n.an = A.dT - (n.iceT || 0); return n;
}
/** Move a resort's weather to this moment. */
export function hour(w, geo, min, mode, o = {}) { if (w.y0 === undefined) w.y0 = winterOf(geo, min); w.at = min; return w.now = weatherAt(geo, w.seed, min, mode, o, w.y0); }
/** Recorded weather. First a live download for this place (if this address allows it), then the built-in ERA5 year. */
function real(geo, min) {
  const L = W.live && W.live[geo.lat.toFixed(2) + ',' + geo.lon.toFixed(2)], d = dateOf(min);
  if (L) { const i = ((Math.floor((min - 0) / 60) % L.n) + L.n) % L.n, k = (Math.floor(doyOf(min)) * 24 + d.getUTCHours()) % L.n, j = k; if (L.t[j] != null) return { t: L.t[j], rh: L.rh[j], p: L.p[j], w: L.w[j] / 3.6, dir: L.d[j], cloud: L.c[j] / 100, src: 'live', stamp: L.time[j], elev0: L.elev }; }
  const Y = W.years && geo.site && W.years[geo.site]; if (!Y) return null;
  const st = new Date(Y.start + 'T00:00Z'), utc = min - Math.round(geo.lon / 15) * 60, off = st.getUTCMonth() === 6 ? 181 : 0, idx = ((doyOf(utc) - off + 365) % 365) * 24 + (((utc % 1440) + 1440) % 1440) / 60, i = Math.floor(idx / 6) % 1460, j = (i + 1) % 1460, u = idx / 6 - Math.floor(idx / 6), g = k => lerp(Y[k][i], Y[k][j], u);
  return { t: g('t') / 10, p: Y.p[j] / 60, w: g('w') / 10, dir: Y.d[i] * 10, cloud: g('c') / 10, src: 'era5', stamp: new Date(st.getTime() + Math.floor(idx) * 36e5).toISOString().slice(0, 13).replace('T', ' ') + ':00 UTC' };
}
/** Conditions at a given height and slope direction. */
export function atHeight(n, y) { const t = n.t - (n.day || 0) * clamp((y - n.elev) / 1800, 0, .6) - (y - n.elev) / 1000 * CFG.lapse, rh = clamp(n.rh + clamp((y - n.elev) / 1000, -1, 1.5) * 4, 10, 99), p = n.p * clamp(1.2 + .5 * (y - n.elev) / 1000, .7, 2), sf = smooth(2.2, -.6, t); return { t, rh, wb: wetBulb(t, rh), p, snow: p * sf, rain: p * (1 - sf), w: n.w * clamp(1 + (y - n.elev) / 1000 * .55, .6, 2.6) }; }
export const visibility = (n, y) => { const a = atHeight(n, y); return Math.round(clamp(20000 / (1 + a.snow * 16 + a.rain * 3 + Math.max(0, n.cloud - .9) * 8) * (1 - .985 * (n.fog || 0)), 40, 20000)); };
/** Forecast. It knows the coming weather only roughly: skill fades from hours to weeks and the error grows. sharp < 1 means better instruments. */
export function forecast(R, S, sharp = 1) {
  const geo = R.geo, w = R.wx, t = S.t, issue = Math.floor(t / 360), o = S.wx, skill = h => Math.exp(-((h / 24 / (7.5 / sharp ** .5)) ** 1.35)), out = { at: t, hours: [], days: [] };
  const point = h => { const m = t + h * 60, n = weatherAt(geo, w.seed, m, o.mode, o, w.y0), c = monthly(geo.cl.t, m) - 14 * (n.ice || 0), s = skill(h), e = wave(geo, w.seed, 'fe' + issue, h / 30, 9), g = wave(geo, w.seed, 'fp' + issue, h / 22, 9), sd = (.5 + .75 * Math.sqrt(h / 24)) * sharp, a = atHeight({ ...n, t: lerp(c + n.day, n.t, s) + e * sd, p: lerp(monthly(geo.cl.p, m) / 24, n.p * Math.exp((.12 + .2 * Math.sqrt(h / 24)) * g * sharp), s), w: lerp(monthly(geo.cl.w, m), n.w, s) * Math.exp(.1 * g * Math.sqrt(h / 24)) }, geo.mid); return { m, a, s, sd, cloud: lerp(.5, n.cloud, s), n }; };
  for (let h = 1; h <= 24; h++) { const q = point(h); out.hours.push({ min: q.m, t: q.a.t, sd: q.sd, snow: q.a.snow, rain: q.a.rain, w: q.a.w, cloud: q.cloud, conf: q.s }); }
  const h0 = Math.ceil((1440 - mod(t, 1440)) / 60) % 24; for (let d = 0; d < 14; d++) { let hi = -99, lo = 99, sn = 0, ra = 0, wd = 0, cl = 0, k = 0, cf = 0, sd = 0; for (let i = d ? 0 : 1 - (24 - h0); i < 24; i += d > 6 ? 3 : 1) { const h = d * 24 + i + (d ? h0 - 24 : 0); if (h < 1) { continue; } const q = point(h), st = d > 6 ? 3 : 1; hi = Math.max(hi, q.a.t); lo = Math.min(lo, q.a.t); sn += q.a.snow * st; ra += q.a.rain * st; wd = Math.max(wd, q.a.w); cl += q.cloud; cf += q.s; sd += q.sd; k++; } if (k) out.days.push({ min: t + (d * 24 + (d ? h0 - 12 : 1)) * 60, hi, lo, snow: sn, rain: ra, wind: wd, cloud: cl / k, conf: cf / k, sd: sd / k }); }
  return out;
}
/** Seasonal outlook: only chances, never a promise. */
export function outlook(R, S, sharp = 1) { const P = z => 1 / (1 + Math.exp(-1.7 * z)), out = [], issue = Math.floor(S.t / 43200); for (let k = 1; k <= 6; k++) { const m = S.t + k * 43200, y = yearAnomaly(R.geo, R.wx.seed, m), a = { pf: y.pf, dT: y.dT - 14 * freezeAt(R.geo, m, S.wx.ice) }, r = new Rng(hash('sea', R.wx.seed, issue, k)), s = clamp(.62 - k * .07, .15, .7) / sharp ** .3, e = (r.norm()) * (1 + k * .15) * sharp; out.push({ min: m, warm: clamp(P((a.dT * .8 + e) / 2.1 * s), .12, .88), snow: clamp(P((Math.log(a.pf) * 2.6 + r.norm() * 1.1 * sharp) * s * .8), .12, .88), conf: clamp(s * .8, .12, .6) }); } return out; }
