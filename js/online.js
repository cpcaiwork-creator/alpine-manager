// Shared worlds: up to 11 players, each with an own company, on one calendar. Uses Firebase (sign-in and Realtime Database); who may write what is in online/rules.json.
// Every player's own device works out that player's resorts. The others get a copy to look at and ski in.
import config from './firebase-config.js'; import { zip, unzip } from './save.js'; import { dump, bookValue } from './sim.js'; import * as EX from './exchange.js';
/** Game minutes per real millisecond: always 4×. One game day is one real minute. */
export const RATE = .024, START = 393600; const GAP = 25000, BEAT = 8000, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LIMIT = 11;
const test = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('emu');
export const ready = !!(config || test) && !window.claude;
/** Google refuses to sign people in inside chat apps such as LINE, Instagram and Facebook. */
export const inApp = /\bLine\/|FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(navigator.userAgent);
let F = null, auth = null, db = null, off = 0, authWait = null; export const me = { id: null, name: '' };
const dev = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
export const now = () => Date.now() + off; const r = p => p ? F.ref(db, p) : F.ref(db);
/** Loads the online part only when somebody asks for it. */
let opening = null; export const open = changed => opening || (opening = connect(changed).catch(e => { opening = F = null; throw e; }));
async function connect(changed) {
  F = await import('../vendor/firebase.js'); const app = F.initializeApp(!test && config || { projectId: 'demo-alpine', apiKey: 'demo', databaseURL: 'http://127.0.0.1:9000?ns=demo-alpine' });
  if (test) { const [u, n] = test.split(':'); db = F.getDatabase(app); F.connectDatabaseEmulator(db, '127.0.0.1', 9000, { mockUserToken: { sub: u, user_id: u } }); me.id = u; me.name = n || u; } else { db = F.getDatabase(app); auth = F.getAuth(app); authWait = new Promise(ok => F.onAuthStateChanged(auth, u => { me.id = u ? u.uid : null; me.name = u ? (u.displayName || '').split(' ')[0] : ''; ok(); changed(); })); await authWait; }
  F.onValue(r('.info/serverTimeOffset'), s => { off = s.val() || 0; });
}
export async function signIn() { await F.signInWithPopup(auth, new F.GoogleAuthProvider()); }
export async function signOut() { if (auth) await F.signOut(auth); }
export async function myWorlds() { const s = await F.get(r(`users/${me.id}/worlds`)), o = s.val() || {}; return Object.entries(o).map(([id, name]) => ({ id, name })); }
export const clean = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''), show = c => c.slice(0, 5) + '-' + c.slice(5);
const fail = k => Object.assign(new Error(k), { k });
export async function create(name, cash, player) {
  const u = crypto.getRandomValues(new Uint32Array(10)); const w = [...u].map(v => ABC[v % ABC.length]).join(''); await F.set(r(`worlds/${w}/info`), { name, cash, owner: me.id, at: F.serverTimestamp(), v: 1 }); await join(w, player); return w;
}
export async function join(code, player) {
  const w = clean(code); if (!/^[A-Z2-9]{10}$/.test(w)) throw fail('code'); const i = (await F.get(r(`worlds/${w}/info`))).val(); if (!i) throw fail('code'); const s = (await F.get(r(`worlds/${w}/slots`))).val() || {}, taken = Object.values(s);
  if (!taken.includes(me.id)) { let ok = false; for (let n = 0; n < LIMIT && !ok; n++) { if (s[n]) continue; try { await F.update(r(`worlds/${w}`), { [`slots/${n}`]: me.id, [`players/${me.id}`]: { n: player.slice(0, 24), slot: String(n), dev } }); ok = true; } catch (e) { if (!/PERMISSION/i.test(e.code + e.message)) throw e; } } if (!ok) throw fail('full'); }
  await F.set(r(`users/${me.id}/worlds/${w}`), i.name); return w;
}
/** One place on Earth can belong to one player only. */
export const claimKey = g => g.site ? 's_' + g.site : `c_${Math.round((g.lat + 90) * 20)}_${Math.round((g.lon + 180) * 20)}`;
const km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (((a.lon - b.lon + 540) % 360) - 180) * 111.2 * Math.cos(a.lat * Math.PI / 180));
export class World {
  constructor(id, on) { this.id = id; this.on = on; this.players = {}; this.resorts = {}; this.online = {}; this.mail = []; this.clock = null; this.top = 0; this.stops = []; this.lastSave = 0; this.dead = false; this.busy = null; this.peers = null; this.pv = 0; this.raw = {}; this.caps = null; }
  get self() { return me.id; }
  p(s = '') { return r(`worlds/${this.id}${s ? '/' + s : ''}`); }
  async enter() {
    this.info = (await F.get(this.p('info'))).val(); if (!this.info) throw fail('code'); await F.set(this.p(`players/${me.id}/dev`), dev);
    const listen = (path, f) => new Promise((ok, no) => { let first = true; this.stops.push(F.onValue(this.p(path), s => { f(s.val()); if (first) { first = false; ok(); } else this.on('change'); }, no)); });
    await Promise.all([listen('players', v => { this.players = v || {}; const m = this.players[me.id]; if (m && m.dev !== dev && !this.dead) { this.dead = true; this.on('moved'); } }), listen('resorts', v => { this.resorts = v || {}; }), listen('online', v => { this.online = v || {}; }), listen('clock', v => { this.clock = v; }), listen('market', v => this.hear(v || {})), listen('caps', v => { this.caps = v || {}; this.pv++; }), listen(`inbox/${me.id}`, v => { this.mail = Object.entries(v || {}).map(([id, m]) => ({ id, ...m })); })]);
    this.stops.push(F.onValue(r('.info/connected'), s => { this.live = s.val() === true; if (this.live && !this.dead) { const c = this.p(`online/${me.id}/${dev}`); F.onDisconnect(c).remove(); if (!document.hidden) F.set(c, true).catch(() => { }); } this.on('change'); }));
    await this.beat(true); this.timer = setInterval(() => { if (!document.hidden && !this.dead) this.beat(); }, 3000);
    this.seen = () => { if (this.dead) return; const c = this.p(`online/${me.id}/${dev}`); (document.hidden ? F.remove(c) : F.set(c, true)).catch(() => { }); if (!document.hidden) this.beat(); }; document.addEventListener('visibilitychange', this.seen);
  }
  /** Listings, orders and holdings of the other players, read only where something changed. */
  hear(v) { const o = {}; for (const u in v) if (u !== me.id && typeof v[u] === 'string') { const q = this.raw[u]; this.raw[u] = q && q[0] === v[u] ? q : [v[u], EX.parse(v[u])]; if (this.raw[u][1]) o[u] = this.raw[u][1]; } this.peers = o; this.pv++; }
  /** Sent on its own, so that saving the company never depends on it. */
  async tell(S) { await this.offer(S); const s = EX.share(S); if (s === this.told || s.length > 190000) return; try { await F.set(this.p(`market/${me.id}`), s); this.told = s; this.shut = false; } catch (e) { this.shut = true; } }
  /** Shows the player's open capital increase to the others. Called after saving, so that friends never pay for one that got lost. */
  async offer(S) { const k = S.ex && S.ex.cap, l = (this.caps || {})[me.id] || {}; if (!k || l[k.id]) return; try { await F.set(this.p(`caps/${me.id}/${k.id}`), { i: k.i, d: k.d, end: k.end, n: k.n, p: k.p, w: k.w, s: 0 }); } catch (e) { this.shut = true; } }
  /** Takes n new shares of a friend's company. The first one gets them: if somebody was quicker, nothing happens. */
  async invest(u, id, n) { const t = await F.runTransaction(this.p(`caps/${u}/${id}`), q => { if (!q) return q; if (!(n > 0) || q.s + n > q.n) return; const b = q.b || {}; return { ...q, s: q.s + n, b: { ...b, [me.id]: (b[me.id] || 0) + n } }; }, { applyLocally: false }); return t.committed && t.snapshot.exists(); }
  /** The shared calendar moves on only while somebody is playing: players confirm it every few seconds, and without that it stops by itself after 25 seconds. */
  async beat(first) { const c = this.clock; if (!first && c && now() - c.at < BEAT + Math.random() * 3000) return; if (this.beating) return; this.beating = true; try { await F.runTransaction(this.p('clock'), q => q ? { t: Math.floor(q.t + Math.max(0, Math.min(now() - q.at, GAP)) * RATE), at: F.serverTimestamp() } : { t: START, at: F.serverTimestamp() }, { applyLocally: false }); } catch (e) { } this.beating = false; }
  time() { const c = this.clock; if (!c) return this.top; this.top = Math.max(this.top, c.t + Math.max(0, Math.min(now() - c.at, GAP)) * RATE); return this.top; }
  isOn(u) { return !!this.online[u]; } count() { return Object.keys(this.online).length; }
  async load() { const v = (await F.get(r(`saves/${me.id}/${this.id}`))).val(); return v ? JSON.parse(await unzip(v.z)) : null; }
  /** Saves the company for its owner, and a copy of each resort without the books for the visitors. One save at a time; all parts arrive together or not at all. */
  save(S, force) { if (this.dead) return Promise.resolve(false); if (!force && Date.now() - this.lastSave < 120000) return Promise.resolve(false); this.lastSave = Date.now(); return this.busy = (this.busy || Promise.resolve()).then(() => this.put(S)); }
  async put(S) {
    if (this.dead) return false; try {
      const text = dump(S), up = {}, w = `worlds/${this.id}/`, hs = S.resorts.map(q => q.hist[q.hist.length - 1]).filter(Boolean), P = this.players[me.id] || {}, val = Math.round(S.cash - S.loan + S.resorts.reduce((a, q) => a + bookValue(S, q), 0) + EX.holdings(S, true)), ids = JSON.parse(text).applied || [];
      const views = S.resorts.filter(q => q.claim).map(q => [q, this.view(S, q)]); up[`saves/${me.id}/${this.id}`] = { at: Date.now(), t: S.t, dev, z: await zip(text) };
      Object.assign(up, Object.fromEntries(Object.entries({ co: S.company.name, col: S.company.col || S.company.color, val, vis: hs.reduce((a, h) => a + h.vis, 0), sat: Math.round(hs.length ? hs.reduce((a, h) => a + (h.sat || 0), 0) / hs.length : 0), t: S.t, at: Date.now() }).map(([k, v]) => [`${w}players/${me.id}/${k}`, v])));
      for (const [q, v] of views) { const h = q.hist[q.hist.length - 1]; up[`${w}resorts/${q.claim}`] = { u: me.id, name: q.name.slice(0, 40), lat: q.geo.lat, lon: q.geo.lon, place: (q.placeName || '').slice(0, 80), price: q.price.day, vis: h ? h.vis : 0, rep: Math.round(q.rep), lifts: q.lifts.length, runs: q.runs.length }; up[`${w}views/${q.claim}`] = await zip(v); }
      if (this.dead) return false; await F.update(r(''), up); for (const id of ids) if (this.mail.some(m => m.id === id)) F.remove(this.p(`inbox/${me.id}/${id}`)).catch(() => { }); await this.tell(S); return true;
    } catch (e) { console.error('save', e); return false; }
  }
  view(S, q) { const all = { ...S, ex: undefined, cash: 1e9, loan: 0, books: [], months: [], tx: [], totals: {}, today: {}, news: [], campaigns: [], research: null, applied: [], evlog: [], resorts: [q] }, h = q.hist, v = q.reviews, l = q.log; q.hist = h.slice(-3); q.reviews = []; q.log = []; try { return dump(all); } finally { q.hist = h; q.reviews = v; q.log = l; } }
  near(k, q, g) { return k === claimKey(g) || km(q, g) < 7.3; }
  /** own: the player's own mountains may be close to each other. */
  async claim(g, name, own) { const k = claimKey(g); for (const [id, q] of Object.entries(this.resorts)) if (this.near(id, q, g) && !(own && q.u === me.id && id !== k)) return null; const t = await F.runTransaction(this.p(`resorts/${k}`), q => q ? undefined : { u: me.id, name: name.slice(0, 40), lat: g.lat, lon: g.lon }, { applyLocally: false }); return t.committed ? k : null; }
  taken(g) { return Object.entries(this.resorts).find(([id, q]) => id === claimKey(g) || km(q, g) < 7.3); }
  async visit(k) { const s = (await F.get(this.p(`views/${k}`))).val(); if (!s) throw fail('empty'); return JSON.parse(await unzip(s)); }
  async pay(u, v, name) { await F.set(F.push(this.p(`inbox/${u}`)), { from: me.id, k: 'ticket', v, r: name.slice(0, 40), at: F.serverTimestamp() }); }
  /** After a bankruptcy: gives the mountains back, so that the player can begin again. */
  async reset() { const up = { [`saves/${me.id}/${this.id}`]: null }; for (const [k, q] of Object.entries(this.resorts)) if (q.u === me.id) { up[`worlds/${this.id}/views/${k}`] = null; up[`worlds/${this.id}/resorts/${k}`] = null; } if (this.busy) await this.busy; await F.update(r(''), up); this.told = ''; await F.remove(this.p(`market/${me.id}`)).catch(() => { }); await F.remove(this.p(`caps/${me.id}`)).catch(() => { }); }
  async leave() { if (this.busy) await this.busy; clearInterval(this.timer); document.removeEventListener('visibilitychange', this.seen); for (const f of this.stops) f(); this.stops = []; if (!this.dead) F.remove(this.p(`online/${me.id}/${dev}`)).catch(() => { }); this.dead = true; }
}
