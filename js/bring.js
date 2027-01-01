// Takes a single-player company into a shared world: every date in it moves to the world's calendar, and the world's rules apply from then on.
import { pack, shift } from './exchange.js'; import { dateOf, winterOf, worldIce } from './weather.js';
const fail = k => Object.assign(new Error(k), { k });
/** Says why a saved game cannot come along, or nothing. */
export function check(S) { if (!S.resorts.length) throw fail('bringEmpty'); if (S.over) throw fail('bringOver'); if (S.mode === 'sandbox') throw fail('bringSandbox'); }
/** Moves the whole company by full days, so the time of day stays. It lands less than a day before `to`; the normal catch-up does the rest. */
export function moveTime(S, to) {
  const days = Math.floor((to - S.t) / 1440), dt = days * 1440, old = S.t, a = dateOf(old), b = dateOf(old + dt), dm = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(), mv = (o, ...k) => { if (o) for (const q of k) if (typeof o[q] === 'number') o[q] += dt; }, list = (l, ...k) => { for (const o of l || []) mv(o, ...k); }, rows = l => { for (const q of l || []) q[0] += dt; };
  shift(S, days); S.t += dt; list(S.tx, 't'); rows(S.news); list(S.ev, 't0'); list(S.evlog, 't0', 't1'); for (const q of S.books) q.d += days;
  for (const m of S.months) { const [y, n] = m.m.split('-').map(Number), k = y * 12 + n - 1 + dm; m.m = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; }
  for (const R of S.resorts) {
    const dy = winterOf(R.geo, old + dt - 720) - winterOf(R.geo, old - 720); mv(R, 'born', 'haul'); mv(R.wx, 'at'); if (R.wx.y0 !== undefined) R.wx.y0 += dy; list(R.ev, 't0'); list(R.reviews, 't'); rows(R.log); for (const h of R.hist) h.d += days; for (const k in R.evDone) R.evDone[k] += dt;
    for (const y of R.years) { y.y += dy; y.label += dy; mv(y, 'first', 'last'); } for (const l of [R.runs, R.lifts, R.blds, R.roads, R.zones || []]) list(l, 'born', 'gd');
  }
}
/** The same company, ready for the world w: same difficulty, weather and building speed as everybody there. */
export function bring(S, w, fast = 5) {
  check(S); pack(S); moveTime(S, w.time()); const quick = o => { if (o && o.ready > 0) { o.ready = Math.ceil(o.ready / fast); if (o.total) o.total = Math.max(o.ready, Math.ceil(o.total / fast)); } }; for (const R of S.resorts) { for (const l of [R.runs, R.lifts, R.blds, R.roads]) l.forEach(quick); for (const l of R.lifts) quick(l.next); }
  // The quarter ends on another day here. Tax for the old quarter would fall due at once, so it is dropped.
  Object.assign(S, { qProfit: 0, fast, world: w.id, applied: [], brought: true, started: true, diff: 'normal', wx: { mode: 'sim', temp: 0, snow: 1, ice: worldIce(w.id) } }); delete S.slot; return S;
}
