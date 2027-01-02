// The stock market: what a company owns, buys and sells there. The whole market is optional; a company that never opens it is not affected by it.
// Saved in S.ex: o = equipment orders of this company, own = shares it holds, w = watchlist, tr = trades, ipo = the company's own listing, ev = its news.
// Money only moves through the ledger (post), in accounts that do not count as operating revenue.
import { clamp, sum, Rng, hash } from './util.js'; import { post, bookValue, finance } from './sim.js'; import { Industry, MAKERS, HAPPEN, makerOf, D0 } from './makers.js';
/** fee on trades, cost of going public, largest share of a company one player may hold, smallest share the founder keeps, part of the profit paid out. */
export const EX = { fee: .005, ipoFee: .04, most: .2, keep: .51, payout: .25, founder: 10e6, days: 90, worth: 10e6, rep: 20, orders: 800, works: 3e5, push: .5, pushNew: .8, under: .03, again: 365, capFee: .02, capDays: 30, capFriends: 90, vow: .7, queue: 180, dear: 1.5 };
/** What new capital is for: [how hard the announcement moves the price, how far below the market the new shares are, how much more or less investors like it]. */
export const PLANS = { build: [.25, .05, .1], debt: [.3, .06, 0], cash: [.4, .07, -.2] };
const today = S => Math.floor(S.t / 1440); const fresh = () => ({ v: 1, o: [], own: {}, w: [], tr: [], ipo: null, ev: [] });
/** The saved part. An older save gets an empty one: what was built before the market existed is not counted as a sale. */
export const ex = S => S.ex || (S.ex = fresh());
export const seedOf = S => S.world ? hash('world', S.world) : S.seed;
/* ---------- orders for equipment ---------- */
/** A placed order counts from the next day on, so that the past of the market never changes. */
export function order(S, R, k, n, v, a) {
  if (makerOf(k) < 0 || !(v > 0)) return; const E = ex(S), t = today(S) + 1, now = a === undefined; v = Math.round(v); let o = now && E.o.find(q => q.t === t && q.k === k && q.a === undefined);
  if (o) { o.n += n; o.v += v; } else { o = { k, n, v, t }; if (now) o.d = t; else { o.a = a; o.r = R.id; } E.o.push(o); if (S._mk) S._mk.add(o); } if (E.o.length > EX.orders) { const i = E.o.findIndex(q => q.d !== undefined || q.x !== undefined); if (i >= 0) { E.o.splice(i, 1); S._mk = null; } }
}
const open = (S, R, a) => ex(S).o.findLast(o => o.a === a && o.r === R.id && o.d === undefined && o.x === undefined);
/** One thing can have two orders: the machine from its maker and the building work. */
export function delivered(S, R, a) { let o; while (o = open(S, R, a)) handOver(S, o); }
function handOver(S, o) { o.d = Math.max(o.t, today(S)); if (S._mk) { if (o.d > S._mk.day) S._mk.put('out', o.d, o); else S._mk = null; } }
/** Undone within two days: the whole price came back, so the order never happened. */
export function unorder(S, R, a) { const E = ex(S), n = E.o.length; E.o = E.o.filter(q => !(q.a === a && q.r === R.id)); if (E.o.length < n) S._mk = null; }
/** Torn down before it was finished: the maker keeps the deposit. Returns a way back for undo. */
export function cancel(S, R, a) { const l = []; let o; while (o = open(S, R, a)) { o.x = Math.max(o.t, today(S) + 1); l.push(o); } if (l.length) S._mk = null; return () => { for (const q of l) delete q.x; if (l.length) S._mk = null; }; }
/** Large building work goes to the listed construction companies: one for slopes and lifts, one for everything else. */
export const works = (S, R, v, a, k = 'works') => { if (v >= EX.works) order(S, R, k, 1, v, a); };
/* ---------- the market ---------- */
/** All makers up to today. Worked out only when somebody looks at the market or owns shares. */
export function market(S) {
  if (S._mk && S._mkOld && Date.now() - S._mkAt > 300000) S._mk = null; if (!S._mk) { const all = ex(S).o.slice(); for (const u in S._peers || {}) for (const o of S._peers[u].o || []) all.push({ ...o, u }); S._mk = new Industry(seedOf(S), all); S._mkAt = Date.now(); S._mkOld = false; } return S._mk.to(today(S));
}
/** Listings of the other players in a shared world: { player: listing }, or null while they are not known. */
export function setPeers(S, peers) { const sig = JSON.stringify(Object.entries(peers || {}).map(([u, p]) => [u, (p.o || []).length, sum(p.o || [], o => o.v + (o.d || 0) + (o.x || 0))])); if (S._peerSig !== undefined && S._peerSig !== sig) S._mkOld = true; else if (S._peerSig === undefined && peers) S._mk = null; if (peers) S._peerSig = sig; S._peers = peers; }
const last = a => a[a.length - 1];
/** Every listed company in one form: makers, friends and the player's own. px ends on day d1. */
export function companies(S) {
  const I = market(S), l = I.c.map((c, i) => ({ key: c.m.id, sym: c.m.id, name: c.m.name, col: c.m.col, ind: c.m.ind, kind: 'maker', px: c.px, d1: I.day, total: c.shares, out: c.shares, dv: c.dv, c, i, cap: c.ci.length && last(c.ci).end > I.day ? last(c.ci) : null })), me = ex(S).ipo;
  for (const [u, p] of Object.entries(S._peers || {})) if (p.sym) { const k = capOf(S, u, p.id), wait = k ? Math.max(0, k.s - (p.cg && p.cg[0] === k.id ? p.cg[1] : 0)) : 0; l.push({ key: 'u:' + u, u, sym: p.sym, name: p.co, col: p.col, ind: 'resort', kind: 'friend', px: p.px, d1: p.d1, total: p.total + wait, out: p.out + wait, cap: k && k.s < k.n && today(S) < k.end - 1 && today(S) >= k.d - 1 ? k : null, dv: p.dv || [], p }); }
  if (me) l.push({ key: 'me', sym: me.sym, name: S.company.name, col: S.company.col || S.company.color, ind: 'resort', kind: 'me', px: me.px, d1: me.d1, total: me.total, out: me.out, dv: me.dv }); return l;
}
export const find = (S, key) => companies(S).find(c => c.key === key);
export const priceOf = c => last(c.px) || 0;
/** Price n days ago, or the first one. */
export const before = (c, n) => c.px[Math.max(0, c.px.length - 1 - n)];
/** How many shares the player can still buy of a company. */
export function room(S, c) {
  const have = (ex(S).own[c.key] || {}).n || 0; if (c.kind === 'me' && ex(S).cap) return 0; if (c.kind === 'maker') return Math.max(0, Math.floor(c.total * EX.most) - have); const id = c.kind === 'me' ? ex(S).ipo.id : c.p.id, others = sum(Object.entries(S._peers || {}), ([u, p]) => u === c.u ? 0 : sum((p.own || []).filter(q => q[2] === id), q => q[1])), free = Math.max(0, c.out - others - (c.kind === 'me' ? 0 : have)); return free;
}
/* Large orders move the price against the one who places them, and the effect fades over some weeks. Selling and buying back at once therefore always costs money.
   For the player's own company the public price itself moves; for the others only the price of the player's next orders does. */
const push = (S, c) => { const q = (ex(S).pr || {})[c.key]; return q ? q.v * .95 ** Math.max(0, today(S) - q.d) : 0; };
const moved = (S, c, i) => { const E = ex(S); if (c.kind === 'me') { E.ipo.m += i; E.ipo.px[E.ipo.px.length - 1] *= Math.exp(i); } else { const P = E.pr || (E.pr = {}), v = push(S, c) + i; for (const k in P) if (Math.abs(P[k].v * .95 ** (today(S) - P[k].d)) < 1e-4) delete P[k]; P[c.key] = { v, d: today(S) }; } };
/** What an order of n shares really costs or brings: k = buy, sell, or issue (new shares of the own company). i = how far it moves the price. */
export function quote(S, c, n, k) { const i = (k === 'issue' ? EX.pushNew : EX.push) * n / c.total * (k === 'buy' ? 1 : -1), p = priceOf(c) * Math.exp(push(S, c) + i / 2) * (k === 'issue' ? 1 - EX.under : 1); return { p, i, v: n * p * (k === 'buy' ? 1 + EX.fee : 1 - (k === 'issue' ? EX.ipoFee : EX.fee)) }; }
export const canBuy = (S, c) => { let a = 0, b = Math.max(0, room(S, c)); if (quote(S, c, b, 'buy').v <= S.cash) return b; while (b - a > 1) { const m = Math.floor((a + b) / 2); if (quote(S, c, m, 'buy').v <= S.cash) a = m; else b = m; } return a; };
/** New shares the player's company may still sell. The founder always keeps 51%. */
export const canIssue = S => { const I = ex(S).ipo; return I && !ex(S).cap ? Math.max(0, Math.floor((I.total - I.out) * (1 - EX.keep) / EX.keep - I.out)) : 0; };
/** Sells more new shares of the listed company on the market. */
export function issue(S, n) { const c = find(S, 'me'), I = ex(S).ipo; n = Math.floor(n); if (!c || !(n > 0) || n > canIssue(S)) return 0; const q = quote(S, c, n, 'issue'); moved(S, c, q.i); I.total += n; I.out += n; post(S, null, 'equity', q.v, 'issue', c.sym); log(S, { k: 'issue', sym: c.sym, n, p: q.p }); news(S, 'issue', { n, p: q.p }); return n; }
const log = (S, o) => { const t = ex(S).tr; t.push({ t: S.t, ...o }); if (t.length > 80) t.shift(); };
export function buy(S, key, n) {
  const c = find(S, key); n = Math.floor(n); if (!c || !(n > 0) || n > canBuy(S, c)) return 0; const Q = quote(S, c, n, 'buy'), p = Q.p, cost = Q.v, E = ex(S); moved(S, c, Q.i);
  if (c.kind === 'me') { const I = E.ipo; I.out -= n; I.total -= n; post(S, null, 'equity', -cost, 'buyback', c.sym); log(S, { k: 'back', sym: c.sym, n, p }); news(S, 'back', { n }); if (I.out <= 0) { news(S, 'left', { sym: I.sym }); E.ipo = null; E.gone = today(S); } return n; }
  into(S, c, n, cost); post(S, null, 'shares', -cost, 'sharesBuy', c.sym); log(S, { k: 'buy', sym: c.sym, n, p }); return n;
}
function into(S, c, n, cost) { const E = ex(S), h = E.own[c.key] || (E.own[c.key] = { n: 0, c: 0, dd: c.dv.length ? last(c.dv)[0] : -1e9, id: c.p ? c.p.id : 0 }); h.n += n; h.c += cost; h.p = priceOf(c); h.s = c.sym; }
export function sell(S, key, n) { const c = find(S, key), h = ex(S).own[key]; n = Math.floor(n); if (!c || !h || !(n > 0) || n > h.n) return 0; const q = quote(S, c, n, 'sell'); out(S, key, n, q.p, c.sym, 'sell'); moved(S, c, q.i); return n; }
function out(S, key, n, p, sym, k) { const E = ex(S), h = E.own[key], v = n * p * (1 - (k === 'sell' ? EX.fee : 0)), won = v - h.c * n / h.n; h.c -= h.c * n / h.n; h.n -= n; if (h.n <= 0) delete E.own[key]; post(S, null, 'shares', v, 'sharesSell', sym); log(S, { k, sym, n, p, won }); }
/** Value of the shares held. Shares of other players' companies count at most at what they cost, so that two companies cannot make each other grow by owning each other. Money that came from the same friend's own investment here is not counted twice. */
export function holdings(S, careful) { const E = ex(S), k = Object.keys(E.own); if (!k.length) return 0; const l = companies(S); return sum(k, key => { const h = E.own[key], c = l.find(q => q.key === key), v = h.n * (c ? priceOf(c) : h.p || 0); return careful && key[1] === ':' ? Math.max(0, Math.min(v, h.c) - ((E.got || {})[key.slice(2)] || 0)) : v; }); }
/* ---------- the player's own company ---------- */
const news = (S, k, x) => { const e = ex(S).ev; e.push({ d: today(S), k, x }); if (e.length > 30) e.shift(); };
/** What investors think the company is worth: its money, most of what it built, and several years of its profit. */
export function worth(S) {
  const cash = S.cash - S.loan + holdings(S, true), book = sum(S.resorts, r => bookValue(S, r)), F = finance(S, 365), w = Math.min(1, F.n / 365), year = S.books.length ? F.net / F.n * 365 * w : 0, rep = S.resorts.length ? sum(S.resorts, r => r.rep) / S.resorts.length : 0, net = cash + book;
  return { cash, book, year, rep, net, days: S.books.length, v: Math.max(.3 * net, 1e5, cash + .7 * book + 6 * year * (year > 0 ? .7 + .6 * rep / 100 : .5)) };
}
export const rules = (S, w = worth(S)) => [['days', w.days, EX.days, w.days >= EX.days], ['worth', w.net, EX.worth, w.net >= EX.worth], ['rep', w.rep, EX.rep, w.rep >= EX.rep], ['open', 0, 0, S.resorts.some(r => r.lifts.some(l => l.ready <= 0) && r.runs.some(q => q.ready <= 0)) && !S.over], ...(ex(S).gone !== undefined && today(S) - ex(S).gone < EX.again ? [['again', today(S) - ex(S).gone, EX.again, false]] : [])];
/** An offer of pct per cent: how many new shares, at which price, and how many of them investors will probably take. */
export function offer(S, pct, w = worth(S)) { const f = clamp(pct, 1, 100 - EX.keep * 100) / 100, n = Math.round(EX.founder * f / (1 - f)), p = w.v / EX.founder, take = clamp(.5 + .45 * w.rep / 100 + (w.year > 0 ? .25 : -.1) - .35 * f, .3, 1), sold = Math.floor(n * take); return { n, p, take, sold, gross: sold * p, get: sold * p * (1 - EX.ipoFee), part: sold / (EX.founder + sold) }; }
export const symbolOk = (S, s) => /^[A-Z]{2,5}$/.test(s) && !companies(S).some(c => c.sym === s);
/** A suggestion from the letters of the company's name. */
export function symbolFor(S) { const l = (S.company.name.normalize('NFD').toUpperCase().match(/[A-Z]/g) || []).join(''), t = [l.slice(0, 4), l[0] + l.slice(1).replace(/[AEIOU]/g, '').slice(0, 3), l.slice(0, 3), 'SNOW', 'PEAK', 'ALPN', 'SKI']; return t.find(s => s && symbolOk(S, s)) || 'SKI' + 'ABCDEFGHIJKLM'[new Rng(S.seed).int(12)]; }
export function goPublic(S, sym, pct) {
  const E = ex(S), w = worth(S); if (E.ipo || !symbolOk(S, sym) || rules(S, w).some(r => !r[3])) return null; const o = offer(S, pct, w), d = today(S); if (!(o.sold > 0)) return null;
  E.ipo = { id: hash(S.seed, sym, S.t), sym, t0: d, p0: o.p, total: EX.founder + o.sold, out: o.sold, fair: o.p, m: 0, px: [o.p], d1: d, dv: [] }; post(S, null, 'equity', o.get, 'ipo', sym); news(S, 'ipo', { sym, n: o.sold, want: o.n, p: o.p }); return o;
}
/* ---------- once a day, and once a quarter ---------- */
export function day(S) {
  const E = S.ex; if (!E) return; const d = today(S); promises(S, d); if (E.cap && d >= E.cap.end) capEnd(S); if (E.lim && E.lim.length) limits(S); if (E.wait && E.wait.length) waiting(S);
  if (E.ipo) { const I = E.ipo, r = new Rng(hash(I.id, d)), w = worth(S), f = w.v / I.total; I.fair += (f - I.fair) * .08; I.m = I.m * .97 + .0125 * r.norm(); wanted(S, I); I.px.push(+Math.max(.01, I.fair * Math.exp(I.m)).toPrecision(6)); I.d1 = d; if (I.px.length > 1100) I.px.shift(); }
  const keys = Object.keys(E.own); if (!keys.length) return; const l = companies(S); for (const key of keys) { const h = E.own[key], c = l.find(q => q.key === key); if (c && c.kind === 'maker' && c.cap && c.cap.d === d && rights(S, c) > 0) tell(S, { k: 'raise', name: c.name }); if (key[1] === ':') { if (!S._peers) continue; if (!c || c.p.id !== h.id) { out(S, key, h.n, h.p, h.s, 'closed'); continue; } } for (const [q, v] of c.dv) if (q > h.dd) { h.dd = q; post(S, null, 'dividend', v * h.n, 'dividend', c.sym); log(S, { k: 'div', sym: c.sym, n: h.n, p: v }); } h.p = priceOf(c); }
}
/** Shareholders get a part of the quarter's profit. Nothing is paid after a quarter with a loss. */
export function quarter(S, profit) { const I = S.ex && S.ex.ipo; if (!I || !(profit > 0) || S.cash <= 0) return; const v = Math.min(profit * EX.payout, S.cash * .25) / I.total; I.dv.push([today(S), v]); if (I.dv.length > 24) I.dv.shift(); post(S, null, 'payout', -v * I.out, 'payout', I.sym); news(S, 'div', { v }); }
/* ---------- capital increase ---------- */
/* E.cap = the one that is open: { id, i listing, d, end, n shares, p price, w plan, g: { friend: shares already paid in } }. E.last = the one before, E.vows = what investors were promised, E.trust = how far they believe it. */
/** What a capital increase of n new shares would look like: its price, how far the announcement moves the market, and what investors will probably take. */
export function capTerms(S, n, w) {
  const E = ex(S), c = find(S, 'me'), [hit, off, like] = PLANS[w], i = -hit * n / c.total, p = priceOf(c) * Math.exp(i) * (1 - off), W = worth(S), f = n / (c.total + n), soon = E.last && today(S) - E.last.end < 180;
  const take = clamp((.6 + .4 * W.rep / 100 + (W.year > 0 ? .15 : -.15) + like - .6 * f - (soon ? .2 : 0)) * (E.trust ?? 1), .15, 1); return { n, p, i, take, soon, all: n * p, get: Math.floor(n * take) * p * (1 - EX.capFee), keep: (c.total - c.out) / (c.total + n), days: Object.keys(S._peers || {}).length ? EX.capFriends : EX.capDays };
}
export function capStart(S, n, w) {
  const E = ex(S); n = Math.floor(n); if (!E.ipo || E.cap || !PLANS[w] || !(n > 0) || n > canIssue(S) || w === 'debt' && !(S.loan > 0)) return null; const t = capTerms(S, n, w), d = today(S); moved(S, find(S, 'me'), t.i);
  E.cap = { id: 'c' + hash(E.ipo.id, S.t, n).toString(36), i: E.ipo.id, d, end: d + t.days, n, p: +t.p.toPrecision(6), w, g: {} }; news(S, 'cap', { n, p: t.p, w }); return E.cap;
}
const paidIn = k => sum(Object.values(k.g)); export const capLeft = k => Math.max(0, k.n - paidIn(k)); export { paidIn };
/** The time is over: investors decide about what friends left. */
function capEnd(S) {
  const E = S.ex, k = E.cap, I = E.ipo, fr = paidIn(k), n = Math.floor(capLeft(k) * capTerms(S, Math.max(1, capLeft(k)), k.w).take), v = n * k.p * (1 - EX.capFee); E.cap = null; E.last = k; k.ai = n; if (n > 0) { I.total += n; I.out += n; post(S, null, 'equity', v, 'capital', I.sym); log(S, { k: 'issue', sym: I.sym, n, p: k.p }); }
  const all = v + fr * k.p; news(S, 'capend', { n: n + fr, of: k.n, v: all }); tell(S, { k: 'capend', v: all, n: n + fr, of: k.n }); if (k.w !== 'cash' && all > 0) (E.vows = E.vows || []).push({ w: k.w, v: all * EX.vow, end: today(S) + 365, b: spent(S, k.w) });
}
/** Money that went into the plan so far, over the whole life of the company. */
const spent = (S, w) => w === 'debt' ? -S.loan : -sum(['build', 'land', 'equip', 'acquire', 'refund'], c => S.totals[c] || 0);
export const vowDone = (S, q) => clamp((spent(S, q.w) - q.b) / q.v);
function promises(S, d) { const E = S.ex; if (!E.vows || !E.vows.length) return; E.vows = E.vows.filter(q => { const ok = vowDone(S, q) > .999 || q.w === 'debt' && S.loan <= 0; if (!ok && d < q.end) return true; E.trust = ok ? Math.min(1, (E.trust ?? 1) + .15) : Math.max(.4, (E.trust ?? 1) * .75); if (!ok && E.ipo) E.ipo.m -= .05; if (E.ipo) news(S, ok ? 'kept' : 'broke', {}); tell(S, { k: ok ? 'kept' : 'broke' }); return false; }); }
/** Short messages for the screen. */
const tell = (S, x) => { (S._say = S._say || []).push(x); };
/* Friends: every open capital increase has a place in the shared world, caps/$owner/$id = { i, d, end, n, p, w, s: shares taken, b: { friend: shares } }. The friend's device adds to it, and both sides then book what they have not booked yet. So nothing is lost or paid twice, whoever is away. */
const capOf = (S, u, id) => { const l = Object.entries((S._caps || {})[u] || {}).filter(([, k]) => k && k.i === id); if (!l.length) return null; const [q, k] = l.reduce((a, b) => b[1].d >= a[1].d ? b : a); return { ...k, id: q }; };
export function setCaps(S, caps, me) {
  S._caps = caps; if (!caps) return; const E = ex(S), I = E.ipo; for (const k of [E.cap, E.last]) { const q = k && I && k.i === I.id && (caps[me] || {})[k.id]; if (!q) continue; for (const [u, n] of Object.entries(q.b || {})) { const m = n - (k.g[u] || 0); if (!(m > 0) || !Number.isInteger(m)) continue; k.g[u] = n; I.total += m; I.out += m; const v = m * k.p; E.got = E.got || {}; E.got[u] = (E.got[u] || 0) + v; post(S, null, 'equity', v, 'capfriend', I.sym); tell(S, { k: 'capin', u, v }); news(S, 'capin', { u, n: m, v }); } }
  const mine = []; for (const u in caps) if (u !== me) for (const [id, k] of Object.entries(caps[u] || {})) if (k && k.b && k.b[me]) mine.push([u, id, k]); if (!E.sub) { E.sub = Object.fromEntries(mine.map(([, id, k]) => [id, k.b[me]])); return; }
  for (const [u, id, k] of mine) { const n = k.b[me] - (E.sub[id] || 0); if (!(n > 0)) continue; const c = find(S, 'u:' + u); if (!c || c.p.id !== k.i) continue; E.sub[id] = k.b[me]; into(S, c, n, n * k.p); post(S, null, 'shares', -n * k.p, 'capbuy', c.sym); log(S, { k: 'join', sym: c.sym, n, p: k.p }); }
}
/** How many of the new shares the player may take now. Of an invented company only owners may, by their part; of a friend's company anybody, until they are gone. */
export function canJoin(S, c) { const k = c.cap; if (!k || c.kind === 'me') return 0; const afford = Math.max(0, Math.floor(S.cash / k.p)); if (c.kind === 'friend') return Math.min(afford, k.n - k.s); return Math.min(afford, rights(S, c)); }
export const rights = (S, c) => { const E = ex(S), h = E.own[c.key], had = ((E.sub || {})[c.key + c.cap.d]) || 0; return h ? Math.max(0, Math.floor(Math.max(0, h.n - had) * c.cap.r) - had) : 0; };
/** Takes new shares of an invented company. For friends' companies see World.invest in online.js. */
export function join(S, key, n) { const c = find(S, key); n = Math.floor(n); if (!c || c.kind !== 'maker' || !(n > 0) || n > canJoin(S, c)) return 0; const E = ex(S), v = n * c.cap.p, id = key + c.cap.d; if (!S.world || E.sub) (E.sub = E.sub || {})[id] = (E.sub[id] || 0) + n; else return 0; into(S, c, n, v); post(S, null, 'shares', -v, 'capbuy', c.sym); log(S, { k: 'join', sym: c.sym, n, p: c.cap.p }); return n; }
/* ---------- orders at the player's own price ---------- */
/* E.lim = [{ id, key, k: buy | sell, n, p, up }]: up = waits for the price to rise to p, otherwise to fall to it. Looked at once a day; the trade then gets the price of that day. */
export function limit(S, key, k, n, p) { const E = ex(S), c = find(S, key), l = E.lim || (E.lim = []); n = Math.floor(n); if (!c || c.kind === 'me' || !(n > 0) || !(p > 0) || l.length >= 20 || k === 'sell' && !(n <= ((E.own[key] || {}).n || 0))) return null; const o = { id: l.reduce((a, q) => Math.max(a, q.id), 0) + 1, key, s: c.sym, k, n, p, up: k === 'sell' && p >= priceOf(c) }; l.push(o); return o; }
export const unlimit = (S, id) => { const E = ex(S); E.lim = (E.lim || []).filter(o => o.id !== id); };
function limits(S) {
  const E = S.ex; for (const o of [...E.lim]) { const c = find(S, o.key); if (!c) { if (S._peers || o.key[1] !== ':') unlimit(S, o.id); continue; } const p = priceOf(c); if (o.up ? p < o.p : p > o.p) continue; let n;
    if (o.k === 'sell') { n = Math.min(o.n, (E.own[o.key] || {}).n || 0); if (!(n > 0)) { unlimit(S, o.id); continue; } n = sell(S, o.key, n); } else { n = Math.min(o.n, room(S, c)); if (!(n > 0) || quote(S, c, n, 'buy').v > S.cash) continue; n = buy(S, o.key, n); } if (n) { unlimit(S, o.id); tell(S, { k: 'lim', s: o.k, sym: c.sym, n, p: last(E.tr).p }); } }
}
/* ---------- waiting for a friend's sold-out company ---------- */
/* E.wait = [{ key, id listing, n shares, t since when, p highest price, f day when shares were first free }]. Every player sends the own list along with the market data. The owner's device lets the price rise while people wait; the waiting device buys when somebody sells. */
const heldBy = (S, id, not) => sum(Object.entries(S._peers || {}), ([u, p]) => u === not ? 0 : sum((p.own || []).filter(q => q[2] === id), q => q[1]));
export const soldOut = (S, c) => c.kind === 'friend' && room(S, c) <= 0 && heldBy(S, c.p.id, c.u) > 0;
/** Who waits for a listing, the longest first: [player, shares, since]. The own entry has no player. */
export const queue = (S, id) => [...Object.entries(S._peers || {}).flatMap(([u, p]) => (p.wt || []).filter(w => w[0] === id).map(w => [u, w[1], w[2]])), ...(ex(S).wait || []).filter(w => w.id === id).map(w => ['', w.n, w.t])].filter(w => S.t - w[2] < EX.queue * 1440).sort((a, b) => a[2] - b[2] || (a[0] < b[0] ? -1 : 1));
export const waitMost = (S, c) => Math.min(heldBy(S, c.p.id, c.u), Math.floor(S.cash / (priceOf(c) * (1 + EX.fee))));
export function wait(S, key, n) { const E = ex(S), c = find(S, key); n = Math.floor(n); if (!c || !soldOut(S, c) || !(n > 0) || n > waitMost(S, c)) return null; unwait(S, key); const o = { key, id: c.p.id, n, t: S.t, p: priceOf(c) * EX.dear, s: c.sym }; E.wait.push(o); return o; }
export function unwait(S, key) { const E = ex(S); E.wait = (E.wait || []).filter(o => o.key !== key); }
/** Once a day. Free shares go to the one who waited longest; the next in line gets a turn three days later, in case the first one is not playing. */
function waiting(S) {
  const E = S.ex, d = today(S); if (!S._peers) return; for (const o of [...E.wait]) { const c = find(S, o.key); if (!c || c.p.id !== o.id || S.t - o.t >= EX.queue * 1440) { unwait(S, o.key); if (c) tell(S, { k: 'waitend', sym: o.s }); continue; } const r = room(S, c); if (r <= 0) { delete o.f; continue; } o.f = o.f ?? d; if (d - o.f < 3 * queue(S, o.id).findIndex(w => !w[0])) continue;
    const n = Math.min(o.n, r), q = quote(S, c, n, 'buy'); if (q.p > o.p || q.v > S.cash || !buy(S, o.key, n)) continue; o.n -= n; if (o.n <= 0) unwait(S, o.key); S._send = true; tell(S, { k: 'waited', sym: o.s, n, p: q.p }); }
}
/** While all shares are in the hands of players and somebody waits, the price climbs, at most about a fifth above its normal level. */
function wanted(S, I) { const l = queue(S, I.id).filter(w => w[0]); if (l.length && I.out > 0 && heldBy(S, I.id) >= I.out) I.m += clamp(.15 * sum(l, w => w[1]) / I.total, .0015, .006); }
/** Tells owners once about everybody who would like to buy from them. */
export function wants(S) { const E = ex(S), seen = E.asked || (E.asked = []); for (const [u, p] of Object.entries(S._peers || {})) for (const [id, n, t] of p.wt || []) { const key = `${u}:${id}:${t}`; if (seen.includes(key) || S.t - t >= EX.queue * 1440) continue; const mine = E.ipo && E.ipo.id === id, h = Object.values(E.own).find(q => q.id === id && q.n > 0); if (!mine && !h) continue; seen.push(key); if (seen.length > 60) seen.shift(); tell(S, { k: 'want', u, n, sym: mine ? E.ipo.sym : h.s, mine }); } }
/* ---------- shared worlds ---------- */
const r4 = v => +v.toPrecision(5);
/** What the other players see: orders, holdings and the listing. No accounts, no names of people. */
export function share(S) { const E = ex(S), I = E.ipo, q = { o: E.o.map(({ k, n, v, t, d, x }) => ({ k, n, v, t, d, x })), own: Object.entries(E.own).map(([k, h]) => [k, h.n, h.id]), ev: E.ev.slice(-12).map(e => e.k === 'capin' ? { ...e, x: { n: e.x.n, v: e.x.v } }  : e), wt: (E.wait || []).map(w => [w.id, w.n, w.t]) }; if (I) { const k = E.cap || E.last; if (k && k.i === I.id) q.cg = [k.id, paidIn(k)]; const F = finance(S, 365); Object.assign(q, { id: I.id, sym: I.sym, co: S.company.name.slice(0, 40), col: S.company.col || S.company.color, t0: I.t0, p0: r4(I.p0), total: I.total, out: I.out, d1: I.d1, px: I.px.slice(-400).map(r4), dv: I.dv.slice(-12).map(v => [v[0], r4(v[1])]), rev: Math.round(F.rev / F.n * 365), net: Math.round(F.net / F.n * 365), rep: Math.round(worth(S).rep) }); } return JSON.stringify(q); }
/** Reads what another player's device sent, and keeps only what has the right form. */
export function parse(s) {
  try { const q = JSON.parse(s), num = v => typeof v === 'number' && isFinite(v), o = (q.o || []).filter(o => makerOf(o.k) >= 0 && num(o.n) && o.n > 0 && num(o.v) && o.v > 0 && o.v < 1e10 && num(o.t)).slice(0, EX.orders), own = (q.own || []).filter(h => num(h[1]) && h[1] > 0), ev = (q.ev || []).filter(e => e && num(e.d)); const r = { o, own, ev, wt: (q.wt || []).filter(w => Array.isArray(w) && num(w[1]) && w[1] > 0 && num(w[2])) }; if (/^[A-Z]{2,5}$/.test(q.sym || '') && Array.isArray(q.px) && q.px.length && q.px.every(v => num(v) && v > 0) && num(q.total) && num(q.out) && q.total > 0 && num(q.d1)) Object.assign(r, { id: q.id, sym: q.sym, co: String(q.co || q.sym).slice(0, 40), col: /^#[0-9a-f]{6}$/i.test(q.col) ? q.col : '#7fb4d6', t0: +q.t0 || 0, p0: +q.p0 || q.px[0], total: q.total, out: q.out, d1: q.d1, px: q.px, dv: (q.dv || []).filter(v => num(v[0]) && num(v[1]) && v[1] >= 0), rev: +q.rev || 0, net: +q.net || 0, rep: +q.rep || 0, cg: Array.isArray(q.cg) && num(q.cg[1]) ? q.cg : null }); return r; } catch (e) { return null; }
}
/** Before a company moves to another world: shares become money, orders stay behind, the company's own listing comes along. */
export function pack(S) { const E = S.ex; if (!E) return; for (const k of Object.keys(E.own)) { const h = E.own[k], c = k[1] === ':' ? null : find(S, k); out(S, k, h.n, c ? priceOf(c) : h.p, h.s, 'sell'); } E.o = []; E.w = []; E.ev = []; E.tr = []; E.cap = E.last = null; E.lim = []; E.wait = []; E.vows = []; delete E.sub; delete E.got; S._mk = null; }
export function shift(S, days) { const I = S.ex && S.ex.ipo; if (I) { I.t0 += days; delete S.ex.pr; delete S.ex.gone; I.d1 += days; for (const v of I.dv) v[0] += days; } }
/* ---------- for the pages ---------- */
/** The market as one number, 1000 on the first day. A company that joins or leaves does not move it: each day only companies present on both days count. */
export function index(S, pick = () => true) { const I = market(S), l = companies(S).filter(pick), n = I.day - D0, a = [1000]; for (let j = 1; j <= n; j++) { let p = 0, q = 0; for (const c of l) { const i = j - (c.d1 - D0) + c.px.length - 1; if (i < 1 || i >= c.px.length) continue; p += c.px[i - 1] * c.total; q += c.px[i] * c.total; } a.push(a[j - 1] * (p ? q / p : 1)); } return a; }
/** Why a maker's shares stand where they stand: [reason, effect from −1 to 1, number]. All taken from the simulation. */
export function reasons(S, c) {
  const I = market(S), m = c.c, l = []; if (c.kind === 'maker' && m.m.rev) { const M = m.m, yr = m.E * 365, n = m.N.length, now = m.ttmN, old = sum(m.N.slice(Math.max(0, n - 455), n - 90)), snow = sum(Object.entries(M.mix), ([k, v]) => v * (I.win[k] + I.now[k])) / 2, ev = I.news.findLast(e => e.k === 'event' && e.i === c.i && I.day - e.d < 240); if (ev) l.push(['event', HAPPEN[M.ind][ev.x.j][0] * 6, ev]); l.push(['sales', ((m.run + m.mo) / yr - 1) * 3, 0], ['profit', clamp((now - old) / (yr * .02), -1, 1), now], ['cycle', I.cyc * M.cyc * 3, 0], [M.snow < 0 ? 'claims' : 'snowy', snow * M.snow * 6, snow], ['mood', (I.mood + m.mood) * 8, 0]); } else if (c.kind === 'maker') { const yr = m.E * 365, ord = m.ord90 * 4 / yr - 1, n = m.N.length, old = sum(m.N.slice(Math.max(0, n - 455), n - 365)), now = sum(m.N.slice(-90)), snow = sum(Object.entries(m.m.mix), ([k, v]) => v * I.win[k]); l.push(['orders', ord, ord], ['profit', clamp((now - old) / (yr * .02), -1, 1), now], ['cycle', I.cyc, 0], [m.m.ind === 'snow' ? 'dry' : 'snow', (m.m.ind === 'snow' ? -1 : 1) * snow * 2, snow], ['mood', (I.mood + m.mood) * 8, I.mood + m.mood]); } return l.map(q => [q[0], clamp(q[1], -1, 1), q[2]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
}
