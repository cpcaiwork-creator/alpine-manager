// The world: real data files, and the facts shown for a location.
// Every fact carries a source tag: real (measured data), calc (astronomy or geometry), est (estimated from real data), sim (invented by the game).
import { clamp, km, hash, Rng, DEG, smooth } from './util.js';
import { CFG } from './config.js';
export const W = { countries: [], cities: [], airports: [], sites: [], world: null, c1: null, c2: null, years: null };
/** loaders: json(name) and png(name) -> {w,h,d(RGBA or RGB bytes),n channels}. The page and the tests each bring their own. */
export async function loadWorld(io, progress = () => { }) {
  io.progress = progress; W.io = io; let n = 0; const p = x => x.then(v => (progress(++n / 7), v));
  [W.countries, W.cities, W.airports, W.sites, W.world, W.c1, W.c2] = await Promise.all([p(io.json('countries')), p(io.json('cities')), p(io.json('airports')), p(io.json('sites')), p(io.png('world')), p(io.png('climate1')), p(io.png('climate2'))]);
  for (const c of W.countries) { let a = 1e9, b = 1e9, x = -1e9, y = -1e9; for (const r of c.r) for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); x = Math.max(x, r[i]); b = Math.min(b, r[i + 1]); y = Math.max(y, r[i + 1]); } c.box = [a, b, x, y]; }
}
const px = (im, x, y, c) => im.d[(y * im.w + x) * im.n + c];
/** Average land height and local relief around a point (about 22 km cells). */
export function coarse(lat, lon) {
  const im = W.world, fx = ((lon + 540) % 360) / .2 - .5, fy = clamp((90 - lat) / .2 - .5, 0, im.h - 1.001), x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
  const at = (x, y) => { x = (x + im.w) % im.w; return [(px(im, x, y, 0) * 256 + px(im, x, y, 1)) * 4 - 8000, px(im, x, y, 2) * 16]; };
  const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1), f = k => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
  return { elev: f(0), relief: f(1) };
}
/** Monthly climate normals 1990-2019 (ERA5, 1.5 degree cells). */
export function climate(lat, lon) {
  const fx = ((lon + 360) % 360) / 1.5, fy = clamp((90 - lat) / 1.5, 0, 119.999), x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0;
  const get = (im, c, m) => { const g = (x, y) => px(im, x % 240, y + m * 121, c); return (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - v) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * v; };
  const M = [...Array(12).keys()];
  return { elev: get(W.c2, 2, 0) * 25 - 100, t: M.map(m => get(W.c1, 0, m) / 2 - 70), p: M.map(m => get(W.c1, 1, m) / 8), w: M.map(m => get(W.c1, 2, m) / 16), rh: M.map(m => get(W.c2, 0, m) / 2), dtr: M.map(m => get(W.c2, 1, m) / 8) };
}
export function countryAt(lat, lon) {
  const x = lon * 20, y = lat * 20;
  for (const c of W.countries) { const b = c.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; let inside = false;
    for (const r of c.r) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
    if (inside) return c; }
  return null;
}
export function daylight(lat, doy) { const d = -23.44 * DEG * Math.cos(2 * Math.PI * (doy + 10) / 365), c = -Math.tan(lat * DEG) * Math.tan(d); return c <= -1 ? 24 : c >= 1 ? 0 : 24 / Math.PI * Math.acos(c); }
const POWER = { US: .13, JP: .19, CH: .21, FR: .17, AT: .21, IT: .25, CA: .1, NZ: .15, AU: .2, AR: .07, CL: .15, KR: .12, SE: .1, FI: .1, NO: .08, IN: .1, TR: .1, GE: .08, CN: .09, TW: .11, MA: .11, AE: .11, DE: .24, GB: .28, ES: .16, IS: .07, KZ: .05, RU: .07, IR: .03 };
// Volcanic and hot spring areas (approximate points) for the geothermal estimate.
const HOT = [[42.8, 140.7], [43.6, 142.8], [40.6, 140.9], [38.1, 140.5], [36.6, 138.5], [36.8, 138.9], [35.2, 139], [33.1, 131.2], [31.6, 130.7], [25.2, 121.5], [24.1, 121.2], [64, -21], [65.6, -17], [44.5, -110.6], [39.5, -107.3], [40.5, -111.5], [38, -122.7], [37.6, -118.9], [50, -123], [51.2, -115.6], [-38.6, 176], [-33.4, -70], [-38, -71.4], [-41, -71.9], [37.7, 15], [43.2, 10.9], [40.8, 14.3], [38.5, 35.5], [39.7, 44.3], [42.6, 44.5], [42, 128], [-1.2, 36.3], [-8.3, 115.5], [-7.2, 107.7], [15.1, 120.4], [19.4, -103], [19.4, -155.3], [56, 160], [46.6, 10.8], [47.1, 13.1], [46.1, 7.2], [45.9, 6.8], [34, 77.5], [31.6, -7.7], [30, 91]];
const COMPET = ['Norden Peak', 'Silverhorn', 'Karst Valley', 'Eagle Saddle', 'Tamura Highlands', 'Belmonde', 'Fjordline', 'Rosewall', 'Cedar Notch', 'Stellaberg', 'Yukimine', 'Granmonte', 'Larkspur Ridge', 'Obersee', 'Whitlock Pass'];
/** Everything the game knows about a location, before a site is made. `ter` (optional) is its terrain. */
export function place(lat, lon, ter) {
  const c = countryAt(lat, lon), g = coarse(lat, lon), cl = climate(lat, lon), site = W.sites.find(s => km(lat, lon, s.lat, s.lon) < 4), rng = new Rng(hash('place', lat.toFixed(2), lon.toFixed(2)));
  const gdp = c ? c.gdp : 12000, rich = clamp(Math.log(Math.max(700, gdp) / 700) / Math.log(120)), top = ter ? ter.max : g.elev + g.relief * .3, base = ter ? ter.min : Math.max(0, g.elev - g.relief * .2), mid = (top + base) / 2;
  let pop = 0, dayPop = 0, regPop = 0; const near = [];
  for (const q of W.cities) { if (Math.abs(q[2] - lat) > 6) continue; const d = km(lat, lon, q[2], q[3]); if (d < 150) pop += q[4]; if (d < 420) dayPop += q[4] / (1 + (d / 85) ** 2.6); if (d < 700) regPop += q[4] * Math.exp(-d / 260); if (d < 300) near.push([q[0], q[1], Math.round(d), q[4]]); }
  near.sort((a, b) => a[2] - b[2]);
  let air = [1e9, ''], big = [1e9, '']; for (const a of W.airports) { const d = km(lat, lon, a[1], a[2]); if (d < air[0]) air = [d, a[0]]; if (a[3] && d < big[0]) big = [d, a[0]]; }
  let hot = 1e9; for (const h of HOT) hot = Math.min(hot, km(lat, lon, h[0], h[1]));
  const T = z => cl.t.map(t => t - (z - cl.elev) / 1000 * CFG.lapse);
  const snowAt = z => T(z).reduce((s, t, m) => { const f = clamp((2.2 - t) / 6); return s + cl.p[m] * 30.4 * f * clamp(1.2 + .5 * (z - cl.elev) / 1000, .7, 2); }, 0); // cm: 10:1 snow to water
  const snow = snowAt(mid), tm = T(mid), cold = tm.filter(t => t < 0).length, rel = clamp(.42 * smooth(30, 420, snow) + .58 * smooth(0, 5, cold + tm.filter(t => t < -4).length * .4));
  const access = clamp(1.05 - Math.min(air[0], 260) / 330 - (near[0] ? Math.min(near[0][2], 160) / 420 : .35) + rich * .18, .08, 1), tourism = clamp(.12 + .55 * rich + .2 * clamp(1 - big[0] / 350) + (site ? .13 : 0));
  const comp = clamp((site ? .35 : .1) + clamp(rel - .3) * .45 * rich + (rng.next() - .5) * .16, .02, .9), wage = clamp(gdp * .55, 4200, 62000), kwh = c && POWER[c.id] || .13;
  const land = Math.round((700 + 7500 * rich * (.35 + .65 * tourism)) * (site ? 1.25 : .85) * (.8 + .4 * rng.next()) / 100) * 100, costK = .55 + .55 * rich, water = clamp(cl.p.reduce((a, b) => a + b) / 12 / 4.2), geo = clamp(1.1 - hot / 260);
  const comps = []; const n = Math.round(comp * 4.2); for (let i = 0; i < n; i++) { const k = .35 + rng.next() * .65; comps.push({ name: rng.pick(COMPET) + (rng.next() < .4 ? ' ' + rng.pick(['Resort', 'Alpine', 'Snow Park']) : ''), str: +k.toFixed(2), km: Math.round(rng.range(9, 85)), price: Math.round(38 + 60 * rich * k), owned: false, value: Math.round((8 + 46 * k * k) * costK) * 1e6 }); }
  return { lat, lon, cc: c ? c.id : '', country: c ? c.n : 'International waters', countryZh: c ? c.zh : '公海', land: !!c, site: site ? site.id : null, name: site ? site.n : near[0] ? near[0][0] : c ? c.n : '', nameZh: site ? site.zh : near[0] ? near[0][1] || near[0][0] : c ? c.zh : '', elev: g.elev, relief: g.relief, top, base, mid, cl, gdp, rich, pop, dayPop, regPop, near: near.slice(0, 3), air: { km: Math.round(air[0]), id: air[1] }, big: { km: Math.round(big[0]), id: big[1] }, snow, cold, rel, access, tourism, comp, comps, wage, kwh, landCost: land, costK, water, geo, day: [daylight(lat, 355), daylight(lat, 172)], tmid: tm, noise: rng.next() };
}
export function search(q) {
  q = q.trim().toLowerCase(); if (!q) return []; const m = q.match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
  if (m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180) return [{ n: `${m[1]}, ${m[2]}`, zh: `${m[1]}, ${m[2]}`, lat: +m[1], lon: +m[2], k: 'coord' }];
  const out = [], hit = (a, b) => a.toLowerCase().includes(q) || (b && b.includes(q));
  for (const s of W.sites) if (hit(s.n, s.zh)) out.push({ ...s, k: 'site' });
  for (const c of W.countries) if (hit(c.n, c.zh)) { let r = c.r.reduce((a, b) => b.length > a.length ? b : a), x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; } out.push({ n: c.n, zh: c.zh, lat: y / r.length * 2 / 20, lon: x / r.length * 2 / 20, k: 'country' }); }
  for (const c of W.cities) { if (out.length > 14) break; if (hit(c[0], c[1])) out.push({ n: c[0], zh: c[1] || c[0], lat: c[2], lon: c[3], k: 'city', cc: c[5] }); }
  return out.slice(0, 14);
}
