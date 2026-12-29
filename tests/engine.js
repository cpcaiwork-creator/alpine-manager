// Quick checks of the rules: npm test. The seven big acceptance tests are in accept.mjs.
import { X, SN, ok, done, resort, start, ticks, DAY, sum, put, run } from './lib.mjs'; import { CATS } from '../js/config.js';
const game = async seed => { const g = await resort('niseko', { day: 325, seed, mode: 'career', land: false }); g.adj = 5e7 - g.S.cash; g.S.cash = 5e7; for (const i of Array(64).keys()) X.buyLand(g.S, g.R, i); start(g.S, g.R, 2, 4); return g; };
const a = await game(4), b = await game(4), c0 = a.S.cash; ticks(a.S, DAY * 30); ticks(b.S, DAY * 30);
ok(a.S.cash === b.S.cash && a.R.hist.at(-1).vis === b.R.hist.at(-1).vis, 'same seed and same choices give exactly the same game');
ok(Math.abs(Object.entries(a.S.totals).reduce((t, [k, v]) => t + (CATS[k][2] === 'N' ? 0 : v), 0) + a.adj - a.S.cash) < .01, 'every dollar in the cash balance is in the ledger');
const L = await X.load(JSON.parse(X.dump(a.S))); ok(Math.abs(L.cash - a.S.cash) < .01 && L.resorts[0].runs.length === a.R.runs.length, 'a save loads with the same cash and runs');
b.S.cash = 5e7; const { S, R, T } = b, l = R.lifts[0], n = R.runs.length, c = S.cash, line = T.route([l.bx, l.bz], [l.ax, l.az], .3, { own: () => true }), p = run(S, R, line.filter((_, i) => i % 4 === 0 || i === line.length - 1)); ok(p.ok, 'a run can be planned'); put(S, R, p); ok(Math.abs(c - S.cash - p.cost) < 1, 'building costs what the plan said'); X.undo(S); ok(S.resorts[0].runs.length === n && Math.abs(S.cash - c) < 1, 'undo gives the run and the money back'); X.redo(S); ok(S.resorts[0].runs.length === n + 1, 'redo builds it again');
ok(R._g.c.every(q => SN.depth(q) >= 0), 'no negative snow'); done();
