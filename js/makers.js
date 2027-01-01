// The eight equipment makers as companies. Everything here is worked out from the world's seed, the date and the recorded orders of the players:
// the same inputs give the same company history on every device, so saves keep only the orders. All companies are fictional and all numbers are simulated.
import { clamp, sum, Rng, hash } from './util.js'; import { LIFTS, GEAR } from './catalog.js'; import { yearAnomaly } from './weather.js';
/** Regions of the background demand: a point for the weather, half a year's shift for the south, and countries for the news. */
export const REGIONS = {
  eu: { lat: 46, lon: 9, en: 'Europe', zh: '歐洲', in: [['Austria', '奧地利'], ['Switzerland', '瑞士'], ['France', '法國'], ['Italy', '義大利'], ['Norway', '挪威']] },
  na: { lat: 44, lon: -112, en: 'North America', zh: '北美', in: [['the United States', '美國'], ['Canada', '加拿大']] },
  as: { lat: 38, lon: 138, en: 'East Asia', zh: '東亞', in: [['Japan', '日本'], ['South Korea', '南韓'], ['China', '中國']] },
  so: { lat: -36, lon: -70, south: 1, en: 'the south', zh: '南半球', in: [['Chile', '智利'], ['Argentina', '阿根廷'], ['New Zealand', '紐西蘭'], ['Australia', '澳洲']] },
};
/** The registry. New makers can be added here. u = units a year sold to other resorts, len = typical length in metres, p0 = first share price. Every key in u must name this maker in catalog.js. */
export const MAKERS = [
  { id: 'LUMN', name: 'Lumen', col: '#d98a2b', ind: 'lift', from: ['Canada', '加拿大'], hq: ['Calgary', '卡加利'], y: 1988, mix: { eu: .3, na: .45, as: .2, so: .05 }, u: { magic: 130, rope: 40 }, len: 150, p0: 14, about: ['Carpets and tows for first-time skiers.', '專做初學者的魔毯與拖索。'] },
  { id: 'HALD', name: 'Haldorsen', col: '#3a7d5c', ind: 'lift', from: ['Norway', '挪威'], hq: ['Lillehammer', '利勒哈默爾'], y: 1951, mix: { eu: .6, na: .2, as: .1, so: .1 }, u: { tbar: 15, chair2: 12 }, len: 750, p0: 22, about: ['Simple, sturdy lifts that work in the cold.', '耐寒、簡單又堅固的纜車。'] },
  { id: 'CORV', name: 'Corvane', col: '#a33b4a', ind: 'lift', from: ['France', '法國'], hq: ['Grenoble', '格勒諾布爾'], y: 1962, mix: { eu: .55, na: .3, as: .08, so: .07 }, u: { chair4: 14, chair6: 9 }, len: 1000, p0: 35, about: ['The everyday chairlifts of many resorts.', '許多雪場最常見的吊椅。'] },
  { id: 'KTYM', name: 'Kitayama', col: '#2f6fb0', ind: 'lift', from: ['Japan', '日本'], hq: ['Nagano', '長野'], y: 1957, mix: { eu: .2, na: .25, as: .48, so: .07 }, u: { detach: 9, chair8: 6, gondola: 7 }, len: 1700, p0: 88, about: ['Fast chairlifts and gondolas.', '高速吊椅與纜車車廂。'] },
  { id: 'NORD', name: 'Nordwand', col: '#39424e', ind: 'lift', from: ['Switzerland', '瑞士'], hq: ['Interlaken', '因特拉肯'], y: 1934, mix: { eu: .62, na: .15, as: .17, so: .06 }, u: { tri: 2.3, tram: 1.7, funi: 1.4 }, len: 2400, p0: 140, about: ['Cable cars and mountain railways. Few orders, but very large ones.', '大型空中纜車與登山鐵道，訂單少但金額大。'] },
  { id: 'HIBR', name: 'Hibari', col: '#4aa3c7', ind: 'snow', from: ['Japan', '日本'], hq: ['Sapporo', '札幌'], y: 1979, mix: { eu: .4, na: .25, as: .28, so: .07 }, u: { fan: 900, lance: 1700 }, p0: 27, about: ['Snow guns. Sells more after dry, warm winters.', '造雪機。冬天越乾越暖，賣得越好。'] },
  { id: 'FJEL', name: 'Fjellsno', col: '#6a5fb0', ind: 'snow', from: ['Norway', '挪威'], hq: ['Trondheim', '特隆赫姆'], y: 2009, mix: { eu: .5, na: .2, as: .18, so: .12 }, u: { cannon: 72 }, p0: 19, about: ['A young company whose cannons make snow above freezing.', '年輕公司，能在零度以上造雪。'] },
  { id: 'BREK', name: 'Brekken', col: '#c0392f', ind: 'groom', from: ['Sweden', '瑞典'], hq: ['Östersund', '厄斯特松德'], y: 1968, mix: { eu: .5, na: .28, as: .15, so: .07 }, u: { groomer: 265 }, p0: 54, about: ['Snow groomers for every size of resort.', '各種規模雪場都在用的壓雪車。'] },
];
export const IND = { lift: ['Lift makers', '纜車製造'], snow: ['Snowmaking', '造雪設備'], groom: ['Groomers', '壓雪車'], resort: ['Ski resorts', '滑雪度假村'] };
export const makerOf = k => MAKERS.findIndex(m => k in m.u);
/** What one typical unit costs, without building work. */
export const unitPrice = (m, k) => GEAR[k] ? GEAR[k].cost : LIFTS[k].base * .72 + LIFTS[k].perM * .55 * clamp(m.len, LIFTS[k].min, LIFTS[k].max);
/** First day with a recorded price, counted from 1 January 2026: three years of history before the earliest game. */
export const D0 = -1095; const WARM = 540, TAX = .24, COGS = .58, FIX = .235, RD = .045, DEPOSIT = .3, KEEP = 900;
const doy = d => ((d % 365.25) + 365.25) % 365.25, soft = v => Math.tanh(v);
const poisson = (r, l) => { if (l > 30) return Math.max(0, Math.round(l + Math.sqrt(l) * r.norm())); let k = 0, p = Math.exp(-l), s = p, u = r.next(); while (u > s && k < 90) { k++; p *= l / k; s += p; } return k; };
export class Industry {
  /** orders: [{ k, n, v, t, d, x }] of all players: model, number, equipment value, day ordered, day delivered, day cancelled. */
  constructor(seed, orders) {
    this.seed = seed; this.day = D0 - WARM - 1; this.mood = 0; this.cyc = 0; this.geo = Object.fromEntries(Object.entries(REGIONS).map(([k, r]) => [k, { lat: r.lat, lon: r.lon }])); this.win = { eu: 0, na: 0, as: 0, so: 0 }; this.now = { eu: 0, na: 0, as: 0, so: 0 }; this.news = []; this.ph = [0, 1, 2].map(i => new Rng(hash(seed, 'cyc', i)).range(0, 6.2832));
    this.in = new Map(); this.out = new Map(); this.off = new Map(); for (const o of orders) { this.add(o); if (o.d === undefined && o.x !== undefined) this.put('off', o.x, o); }
    this.c = MAKERS.map((m, i) => { const rev = sum(Object.entries(m.u), ([k, u]) => u * unitPrice(m, k)), e = rev / 365; return { m, i, base: rev, E: e, cash: rev * .25, plant: rev * .5, debt: rev * .15, owed: 0, back: 0, due: [], mood: 0, s: 0, ttmR: rev, ttmN: rev * .06, R: [], N: [], O: [], px: [], dv: [], rep: [], q: null, units: 0, mine: 0, shares: 0, ord90: rev / 365 * 90, sold: {} }; });
  }
  put(w, d, o) { const m = this[w]; if (!m.has(d)) m.set(d, []); m.get(d).push(o); }
  add(o) { this.put('in', o.t, o); if (o.d !== undefined) this.put('out', o.d, o); }
  /** Works through the days up to and including d. */
  to(d) { while (this.day < d) this.step(++this.day); return this; }
  step(d) {
    const g = new Rng(hash(this.seed, 'mk', d)), yr = d / 365.25, D = new Date(Date.UTC(2026, 0, 1) + d * 864e5), first = D.getUTCDate() === 1, qday = first && D.getUTCMonth() % 3 === 0;
    // The ski industry has good and bad years. Resorts order less when business is slow.
    this.cyc = .62 * Math.sin(yr * 6.2832 / 6.3 + this.ph[0]) + .38 * Math.sin(yr * 6.2832 / 2.7 + this.ph[1]); this.mood = this.mood * .985 + .0075 * g.norm();
    // The weather of each region, from the same weather the resorts have: now = snowier and colder (+) or drier and warmer (−) than normal; win = how the last winter was.
    if (d % 5 === 0) for (const k in this.now) { const a = yearAnomaly(this.geo[k], this.seed, d * 1440), x = doy(d + (REGIONS[k].south ? 182.6 : 0)), w = x < 105 || x > 320; this.now[k] = w ? soft(Math.log(a.pf) * 1.5 - a.dT * .4) : 0; if (w) this.win[k] += (this.now[k] - this.win[k]) * .07; }
    for (const c of this.c) this.company(c, d, yr, qday, first, D);
  }
  company(c, d, yr, qday, first, D) {
    const m = c.m, r = new Rng(hash(this.seed, m.id, d)), lift = m.ind === 'lift', q = c.q || (c.q = { rev: 0, cogs: 0, fix: 0, rd: 0, dep: 0, int: 0, tax: 0, ni: 0, ord: 0, mine: 0, n: 0 }); let rev = 0, ord = 0, keep = 0;
    // How well the maker's own products do against the others: slow, and different for every maker.
    c.s = c.s * .9975 + .0065 * r.norm();
    // Orders from resorts that no player runs.
    for (const k in m.u) { let rate = 0; const w = {}; for (const a in m.mix) { const x = doy(d + (REGIONS[a].south ? 182.6 : 0)), sea = lift ? 1 + .7 * Math.cos((x - 130) * 6.2832 / 365.25) : 1 + .75 * Math.cos((x - 255) * 6.2832 / 365.25), eco = Math.exp((lift ? .24 : .16) * this.cyc), sky = m.ind === 'snow' ? Math.exp(-.45 * this.win[a] - .3 * this.now[a]) : Math.exp(.25 * this.win[a]); rate += w[a] = m.mix[a] * sea * eco * sky; } const big = LIFTS[k] ? 1 : k === 'groomer' ? 4 : k === 'cannon' ? 3 : 12, n0 = poisson(r, m.u[k] / 365.25 / big * rate * Math.exp(c.s + .01 * yr));
      for (let i = 0; i < n0; i++) { const n = big === 1 ? 1 : 1 + r.int(big * 2 - 1), v = n * unitPrice(m, k) * (LIFTS[k] ? Math.exp(.28 * r.norm() - .04) : 1); let z = r.next() * rate, a = 'eu'; for (const j in w) { a = j; if ((z -= w[j]) < 0) break; } const land = r.pick(REGIONS[a].in); c.due.push([d + (lift ? 190 + r.int(150) : 20 + r.int(45)), v, n, k]); c.back += v; ord += v; if (d >= D0) this.say(d, LIFTS[k] ? 'order' : 'gear', c.i, { k, n, v, a, land }); } }
    // Orders from players, each counted once: booked when ordered, earned when delivered.
    for (const o of this.in.get(d) || []) if (makerOf(o.k) === c.i) { c.back += o.v; ord += o.v; c.mine += o.v; q.mine += o.v; this.say(d, 'mine', c.i, o); }
    for (const o of this.out.get(d) || []) if (makerOf(o.k) === c.i) { c.back -= o.v; rev += o.v; c.units += o.n; q.n += o.n; c.sold[o.k] = (c.sold[o.k] || 0) + o.n; }
    for (const o of this.off.get(d) || []) if (makerOf(o.k) === c.i) { c.back -= o.v; keep += o.v * DEPOSIT; }
    if (c.due.length) { let j = 0; for (const o of c.due) if (o[0] <= d) { rev += o[1]; c.back -= o[1]; c.units += o[2]; q.n += o[2]; if (d >= D0) c.sold[o[3]] = (c.sold[o[3]] || 0) + o[2]; } else c.due[j++] = o; c.due.length = j; }
    // Money. Customers pay 30% when they order and the rest at delivery.
    const dep = c.plant * .07 / 365, int = c.debt * .05 / 365, cogs = rev * COGS, fix = (c.E * .6 + rev * .4) * FIX, rd = c.E * RD, pre = rev + keep - cogs - fix - rd - dep - int, tax = pre * TAX, ni = pre - tax; c.E += (rev - c.E) / 420;
    const inv = Math.max(0, c.E * 365 * .5 - c.plant) * .004 + dep * .9; c.cash += ord * DEPOSIT + rev * (1 - DEPOSIT) - cogs - fix - rd - int - tax - inv; c.plant += inv - dep; c.owed = c.back * DEPOSIT;
    const low = c.E * 365 * .06, high = c.E * 365 * .35; if (c.cash < low) { c.debt += low - c.cash; c.cash = low; } else if (c.cash > high && c.debt > 0) { const p = Math.min(c.debt, (c.cash - high) * .05); c.debt -= p; c.cash -= p; }
    c.R.push(rev); c.N.push(ni); c.O.push(ord); if (c.R.length > 365) { c.ttmR += rev - c.R[c.R.length - 366]; c.ttmN += ni - c.N[c.N.length - 366]; } else { c.ttmR += rev - c.base / 365; c.ttmN += ni - c.base * .06 / 365; } const L = c.O.length; c.ord90 += ord - (L > 90 ? c.O[L - 91] : c.base / 365); if (L > KEEP) { const z = L - 500; c.R.splice(0, z); c.N.splice(0, z); c.O.splice(0, z); }
    q.rev += rev + keep; q.cogs += cogs; q.fix += fix; q.rd += rd; q.dep += dep; q.int += int; q.tax += tax; q.ni += ni; q.ord += ord;
    // What the company is worth: part its own assets, part its yearly profit, part the orders that will become profit.
    const book = c.cash + c.plant - c.debt - c.owed, yrO = c.ord90 * 4 * .35 + sum(c.O.slice(-365)) / Math.min(365, L) * 365 * .65, norm = c.E * 365 * .068, soon = norm + (yrO - c.ttmR) * .09, earn = .3 * c.ttmN + .35 * norm + .35 * soon, pe = 13.5 * Math.exp(.16 * this.cyc + .5 * clamp(c.s, -.5, .5)), fair = Math.max(.3 * book, .35 * book + .65 * Math.max(0, earn) * pe); c.fair = c.fair === undefined ? fair : c.fair + (fair - c.fair) * .03; c.book = book; c.mood = c.mood * .97 + .0125 * r.norm();
    if (d < D0) return; if (!c.shares) c.shares = Math.max(1000, Math.round(c.fair / m.p0 / 1000) * 1000); c.px.push(Math.max(.05, c.fair / c.shares * Math.exp(this.mood + c.mood)));
    if (qday) { const pay = c.ttmN > 0 && c.cash > low * 1.5 ? Math.min(c.ttmN * .1, (c.cash - low) * .6) : 0; if (pay) { c.cash -= pay; c.dv.push([d, pay / c.shares]); } const prev = c.rep[c.rep.length - 4]; c.rep.push({ d, y: new Date(D - 864e5).getUTCFullYear(), q: Math.floor(new Date(D - 864e5).getUTCMonth() / 3) + 1, ...q, pay, cash: c.cash, plant: c.plant, debt: c.debt, owed: c.back * DEPOSIT, back: c.back }); if (prev) this.say(d, 'report', c.i, { ni: q.ni, rev: q.rev, was: prev.rev }); c.q = null; }
  }
  say(d, k, i, x) { const l = this.news; l.push({ d, k, i, x }); if (l.length > 2600) l.splice(0, 600); }
  price(i, d = this.day) { const p = this.c[i].px; return p[clamp(d - D0, 0, p.length - 1)]; }
}
