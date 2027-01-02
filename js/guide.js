// The guide for a first game: a small card with one step at a time, and a ring around the button to press. Where the player is gets read from the game itself, so steps done early are passed over.
// Saved in S.guide (the step), so that it goes on after a break. Anybody can end it, and start it again in Settings.
import { L, money } from './i18n.js'; import { BUILD } from './catalog.js';
const KEY = 'am-guided'; const store = f => { try { return f(localStorage); } catch (e) { return null; } };
/** True until somebody on this device has finished or ended the guide, or has a saved game. */
export const isNew = A => !store(l => l.getItem(KEY)) && !Object.keys(A.saves || {}).length;
const nav = id => [`#nav [data-a="page:${id}"]`, `#menu [data-a="page:${id}"]`, '#nav .moreb'], has = (R, k) => R.blds.some(b => BUILD[b.k].kind === k), lit = (t, k) => t && t.t === k;
/* t text, at buttons to point at (the first one on the screen), done when it is finished, help = a button that does it for the player, tool = this step uses the building bar. */
const STEPS = [
  { t: () => L('Welcome! First, choose a mountain. Tap a white triangle on the map, or let me pick a good one for beginners.', '歡迎！先選一座山。點選地圖上的白色三角形，或讓我幫你挑一座適合新手的。'), at: [], help: ['pick', () => L('Pick one for me', '幫我挑一座')] },
  { t: () => L('Good choice. Look at the mountain up close.', '很好！靠近看看這座山。'), at: ['#panel [data-a="site:see"]'] },
  { t: () => L('The bright squares will be your land. They are already a good place, so just buy them.', '亮起的方格就是你的土地，位置已經幫你選好，直接購買就可以。'), at: ['#panel [data-a="site:buy"]'] },
  { t: () => L('Every resort needs a lift and ski runs. The game can plan them for you.', '滑雪場需要纜車和雪道，遊戲可以幫你規劃。'), at: ['#panel [data-a="auto"]', ...nav('resort')], done: A => lit(A.tool, 'auto') || A.R.lifts.length },
  { t: () => L('This is the plan: a lift, two runs, parking and the first buildings. Build it all.', '這是規劃好的一座纜車、雪道、停車場和基本建築，全部建造吧。'), at: ['#tool [data-a="autook"]', '#panel [data-a="auto"]', ...nav('resort')], tool: 'auto', done: A => A.R.lifts.length && A.R.runs.length },
  { t: A => lit(A.tool, 'bld') ? A.tool.plan ? L('Good. Press Build.', '很好，按下建造。') : L('Tap flat ground near your lift, or let me choose.', '點選纜車附近的平地，或讓我幫你選。') : L('Guests from far away need a bed. Build a small hotel: Build, Lodging, Budget hostel.', '遠道而來的遊客需要住宿。到「建造」的住宿，蓋一間平價青年旅館。'), at: ['#tool [data-a="ok"]:not(:disabled)', '#panel [data-a="tool:bld:hostel"]', '#panel [data-a="cat:stay"]', ...nav('build')], tool: 'bld', help: ['spot', () => L('Choose the place for me', '幫我選位置'), A => lit(A.tool, 'bld') && !A.tool.plan], done: A => has(A.R, 'hotel') },
  { t: () => L('Groomers keep the slopes smooth at night. Buy one with +.', '壓雪車會在晚上把雪道壓平，按 + 買一台。'), at: ['#panel [data-a="gear:groomer:1"]', ...nav('snow')], done: A => A.R.gear.groomer > 0 },
  { t: () => L('Here are all your prices. Turn on automatic prices, and the game sets them for you.', '這裡有所有價格。打開自動定價，遊戲就會幫你調整。'), at: ['#panel [data-a="autoprice"]', ...nav('prices')], done: A => A.S.autoPrice },
  { t: A => A.on ? L('Building takes some minutes. The resort opens when it is finished and there is enough snow. You can look around meanwhile, and then go on here.', '施工需要幾分鐘。完工而且雪量足夠後就會開放，這段時間可以先到處看看，再按下一步。') : L('Now let the time run: press 80×. Building takes some weeks, and the first guests come when there is enough snow.', '現在讓時間前進，按 80×。施工需要幾週，雪量足夠後就會有第一批遊客。'), at: A => A.on || A.spd >= 20 ? [] : ['#clock [data-a="spd:80"]'], done: A => A.R._skiable && A.R.hist.some(h => h.vis > 0) },
  { t: () => L('Your first guests are here! On this page you see visitors, satisfaction and profit. If something is wrong, it is listed here. Tap it to see where it is.', '第一批遊客來了！這一頁可以看到遊客數、滿意度和獲利。有問題時也會列在這裡，點一下就能看到位置。'), at: A => A.page === 'resort' ? [] : nav('resort') },
  { t: () => L('You can ski here yourself: close this page and tap the skier. Or press Next.', '你也可以親自滑雪！關閉頁面，點一下滑雪的圖示。不想滑就按下一步。'), at: ['#views [data-a="ski"]', '#panel [data-a="close"]'], done: A => A.ski || A.skied },
  { t: A => L(`That is all you need. Save some money for slow months, then add more lifts, runs and hotels. ${A.on ? 'Your friends are under More.' : 'Loans and the stock market are under Finance.'} Have fun!`, `這樣就學會了！留一些錢度過淡季，再慢慢增加纜車、雪道和飯店。${A.on ? '好友在「更多」裡。' : '貸款和股市在「財務」裡。'}祝你玩得開心！`), at: [], end: 1 },
];
const page = (id, en, zh) => ({ t: () => L(en, zh), at: A => A.page === id ? [] : nav(id) });
/** For a resort that is already running: the same subjects as a tour. Nothing is passed over, the player goes on with Next. */
const TOUR = [
  page('world', 'This is the world map. Here you choose a mountain and buy land, also for your next resort.', '這是世界地圖。在這裡選山、買土地，想開下一座度假村也是從這裡開始。'),
  page('lifts', 'Lifts bring guests up the mountain. Add new ones here, and replace old ones with faster ones.', '纜車把遊客送上山。在這裡可以蓋新纜車，也可以把舊的換成更快的。'),
  page('runs', 'These are your ski runs. Choose a lift and a difficulty, and the game finds the way down.', '這裡是你的雪道。選一座纜車和難度，遊戲就會幫你規劃路線。'),
  page('build', 'Hotels, restaurants, parking and fun for guests are all here. Guests from far away need a bed.', '飯店、餐廳、停車場和各種設施都在這裡。遠道而來的遊客需要住宿。'),
  page('snow', 'Groomers keep the slopes smooth at night, and snow guns help when there is not enough snow.', '壓雪車會在晚上把雪道壓平，雪不夠時可以用造雪砲。'),
  page('prices', 'Here are all your prices. With automatic prices, the game sets them for you.', '這裡有所有價格。打開自動定價，遊戲就會幫你調整。'),
  { t: A => A.on ? L('In a shared world the time runs at the same speed for everybody, and it cannot be paused.', '在共同世界裡，大家的時間速度都一樣，也不能暫停。') : L('Here you pause the game or make the time run faster.', '在這裡可以暫停，或讓時間走快一點。'), at: A => A.on ? [] : ['#clock [data-a="spd:80"]'] },
  page('resort', 'On this page you see visitors, satisfaction and profit. If something is wrong, it is listed here. Tap it to see where it is.', '這一頁可以看到遊客數、滿意度和獲利。有問題時也會列在這裡，點一下就能看到位置。'),
  STEPS[10], STEPS[11],
];
const steps = g => g.tour ? TOUR : STEPS, running = A => !!A.R && A.R.lifts.length > 0;
/** The guide of a new company. from = the step that counts as number 1. */
export const first = () => ({ i: 0, from: 0 });
export const begin = A => { A.S.guide = running(A) ? { i: 0, from: 0, tour: 1 } : { i: 0, from: null }; A.skied = false; };
export function stop(A) { if (A.S) A.S.guide = null; store(l => l.setItem(KEY, '1')); draw(A); }
export const next = A => { const g = A.S.guide; if (!g) return; if (g.i >= steps(g).length - 1) stop(A); else { g.i++; draw(A); } };
const seen = s => { for (const q of document.querySelectorAll(s)) { const r = q.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && getComputedStyle(q).visibility !== 'hidden' && !q.closest('[hidden]')) return q; } return null; };
let last = '', lastKey = '';
/** Called a few times a second. */
export function draw(A) {
  let el = document.getElementById('guide'), ring = document.getElementById('ring'); const S = A.S, g = S && S.guide; if (!g || A.ski || A.visit || A.catch || S.over) { if (A.ski) A.skied = true; if (el) { el.hidden = ring.hidden = true; document.body.classList.remove('guided'); } return; }
  if (!el) { el = document.createElement('section'); el.id = 'guide'; el.setAttribute('aria-live', 'polite'); ring = document.createElement('div'); ring.id = 'ring'; document.body.append(ring, el); }
  if (g.from === undefined) { if (A.R && A.R.lifts.length > 3) Object.assign(g, { i: 0, tour: 1 }); g.from = 0; } // v53 passed over everything in a big resort
  const list = steps(g); if (g.tour) { if (list[g.i].done && list[g.i].done(A)) g.i++; } else if (!S.resorts.length) g.i = A.site && A.site.geo.land ? A.site.R ? 2 : 1 : 0; else { if (g.i < 3) g.i = 3; while (g.i < STEPS.length - 1 && STEPS[g.i].done && STEPS[g.i].done(A)) g.i++; }
  if (g.from === null) g.from = g.i; if (g.i < g.from) g.from = g.i;
  const s = list[g.i], busy = !g.tour && A.tool && S.resorts.length && s.tool !== A.tool.t, text = busy ? L('Done. Press Cancel to stop building.', '完成了，按「取消」結束建造。') : s.t(A), at = busy ? ['#tool [data-a="cancel"]'] : (typeof s.at === 'function' ? s.at(A) : s.at).filter(k => !A.tool || k.startsWith('#tool')), help = !busy && s.help && (!s.help[2] || s.help[2](A)) ? s.help : null;
  const btn = (t, a, c = '') => `<button class="btn ${c}" data-a="guide:${a}">${t}</button>`, h = `<small>${L('Guide', '新手教學')} ${g.i - g.from + 1} / ${list.length - g.from}</small><p>${text}</p><div class="act">${help ? btn(help[1](), help[0], 'main') : ''}${s.end ? btn(L('Start playing', '開始玩'), 'stop', 'main') : !g.tour && g.i < 3 || busy ? '' : btn(L('Next', '下一步'), 'next')}${s.end ? '' : btn(L('End guide', '結束教學'), 'stop', 'plain')}</div>`;
  if (h !== last || !el.innerHTML) el.innerHTML = last = h; el.hidden = false; document.body.classList.add('guided'); document.documentElement.style.setProperty('--gh', el.offsetHeight + 10 + 'px');
  let q = null, sel = ''; for (const k of at) if (q = seen(k)) { sel = k; break; } if (!q) { ring.hidden = true; lastKey = ''; return; }
  const box = q.closest('.body, .tabs, #nav, #menu'); if (lastKey !== g.i + sel) { lastKey = g.i + sel; if (box) q.scrollIntoView({ block: 'center', inline: 'center' }); } const r = q.getBoundingClientRect(), b = q.closest('.body'), v = b && b.getBoundingClientRect(); ring.hidden = !!v && (r.bottom < v.top + 8 || r.top > v.bottom - 8); ring.style.cssText = `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px`;
}
/** Mountains that are easy to begin with: much snow and a fair price. */
export const EASY = ['hakuba', 'niseko', 'whistler', 'chamonix', 'solden', 'aspen', 'vail'];
