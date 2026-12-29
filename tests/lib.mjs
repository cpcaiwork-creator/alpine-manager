// Shared set-up for the engine tests: a resort on real terrain, played without any screen.
import { io } from './io.mjs'; import { loadWorld, W, place } from '../js/geo.js'; import { Terrain } from '../js/terrain.js'; import * as X from '../js/sim.js'; import * as B from '../js/build.js'; import * as SN from '../js/snow.js'; import * as EV from '../js/events.js'; import { runStats, nearRun, crossings } from '../js/net.js';
export { X, B, SN, EV, W, runStats, nearRun, crossings };
await loadWorld(io); export const DAY = 288; export const sum = (a, f = v => v) => a.reduce((s, v) => s + f(v), 0);
let n = 0, bad = 0; export const ok = (c, t) => { n++; if (!c) bad++; console.log((c ? '  ok    ' : '  FAIL  ') + t); return c; }; export const done = () => { console.log(`\n${n - bad} of ${n} checks passed`); process.exitCode = bad ? 1 : 0; };
export async function resort(id, o = {}) { const s = W.sites.find(q => q.id === id), T = await Terrain.make(s.lat, s.lon, s.id), geo = place(s.lat, s.lon, T), S = X.newGame({ name: 'Test', mode: o.mode || 'sandbox', diff: 'normal', seed: o.seed || 7, wx: o.wx || 'sim' }); S.t = (o.day ?? (s.lat >= 0 ? 273 : 104)) * 1440 + (o.min || 0); const R = X.newResort(S, geo, geo.name, new Array(64).fill(0), T); if (o.land !== false) for (let i = 0; i < 64; i++) X.buyLand(S, R, i); return { S, R, T, geo }; }
export const put = (S, R, p) => { const q = X.commit(S, R, p); if (!q.ok) throw new Error('cannot build ' + p.t + ' ' + JSON.stringify(q.errs)); return q.item; };
export const spot = (S, R, k, at, max = 900) => { const p = B.findSpot(S, R, k, ...at, max); return p && put(S, R, p); };
export function village(S, R, near, list) { for (const k of list) if (!spot(S, R, k, near)) console.log('  no room for', k); }
export const BASIC = ['parking', 'parking', 'ticket', 'rental', 'cafe', 'mount', 'patrol', 'garage', 'reservoir', 'pump', 'lodge', 'hostel'];
export function start(S, R, groomers = 3, guns = 0) { const g = B.suggest(S, R); for (const p of g.plans) put(S, R, p); village(S, R, g.near, BASIC); X.buyGear(S, R, 'groomer', groomers); if (guns) X.buyGear(S, R, 'fan', guns); return g; }
export const ticks = (S, k, f) => { for (let i = 0; i < k; i++) { X.tick(S); if (f) f(); } }; export const until = (S, h) => { while (Math.round(S.t % 1440) !== h * 60) X.tick(S); };
export const run = (S, R, pts, o = {}) => B.runPlan(S, R, pts.map(p => [p[0], p[1], p[2] || null, p[3] || 0]), { width: 30, curve: 1, kind: 'piste', light: 0, snow: 0, ...o });
