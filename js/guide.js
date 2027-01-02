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
  { t: () => L('Your resort is running! Save some money for slow months. Next, see the rest of the game: money, loans, the stock market and more.', '你的度假村開始營運了！記得留一些錢度過淡季。接著介紹其他功能：財務、貸款、股市等等。'), at: [], end: 1 },
];
/** One step of the tour: the chapter, the page it opens, what it says, and what to point at on that page (otherwise the menu button of the page). seen: the first steps of a new company have shown it already. */
const page = (ch, id, en, zh, at = [], o = {}) => ({ ch, id, t: () => L(en, zh), at: () => [...at, ...nav(id === 'exchange' ? 'finance' : id)], ...o }), MONEY = ['Money', '財務'], MT = ['Mountain', '山區'], RUN = ['Operations', '營運'], GROW = ['Growing', '成長'], MORE = ['Good to know', '其他'];
/** The whole game, page by page. Nothing is passed over, the player goes on with Next, which opens the next page. */
const TOUR = [
  page(MT, 'world', 'This is the world map. Here you choose a mountain and buy land, also for your next resort.', '這是世界地圖。在這裡選山、買土地，想開下一座度假村也是從這裡開始。', [], { seen: 1 }),
  page(MT, 'build', 'Everything you can build is here: lifts, runs, hotels, food, roads, power, winter fun and more land.', '能蓋的東西都在這裡：纜車、雪道、飯店、餐飲、道路、電力、冬季樂園，也可以買更多土地。'),
  page(MT, 'lifts', 'Lifts bring guests up the mountain. Tap one to change it or replace it with a faster one.', '纜車把遊客送上山。點一座纜車，可以調整或換成更快的。'),
  page(MT, 'runs', 'These are your ski runs. Choose a lift and a difficulty, and the game finds the way down.', '這裡是你的雪道。選一座纜車和難度，遊戲就會幫你規劃路線。', ['#panel [data-a="tool:run"]']),
  page(MT, 'snow', 'Groomers keep the runs smooth at night. Snow guns make snow when it is cold but there is not enough of it.', '壓雪車會在晚上把雪道壓平。天氣夠冷但雪不夠時，造雪砲可以造雪。'),
  page(RUN, 'resort', 'Visitors, satisfaction and profit of this resort. Problems are listed here too. Tap one to see where it is.', '這座度假村的遊客數、滿意度和獲利。有問題時也會列在這裡，點一下就能看到位置。', [], { seen: 1 }),
  page(RUN, 'control', 'Storms, avalanche danger and breakdowns show up here, and you decide what to do. Dangerous runs and lifts close by themselves.', '暴風雪、雪崩危險和故障都會出現在這裡，由你決定怎麼處理。危險的雪道和纜車會自動關閉。'),
  page(RUN, 'weather', 'The weather on your mountain now and the forecast. Snow and wind decide what can open.', '山上現在的天氣和預報。雪量和風速會決定哪些設施能開放。'),
  page(RUN, 'hotels', 'Your hotels, restaurants and hot springs. Here you see how many beds are filled.', '你的飯店、餐廳和溫泉。這裡可以看到住了多少人。'),
  page(RUN, 'staff', 'Your employees. Leave automatic hiring on and the game finds the right number. Better pay keeps them happier.', '你的員工。打開自動聘用，遊戲就會配好人數。薪水高一點，士氣會比較好。', ['#panel [data-a="rset:auto"]']),
  page(RUN, 'prices', 'Here are all your prices. With automatic prices, the game sets them for you.', '這裡有所有價格。打開自動定價，遊戲就會幫你調整。', ['#panel [data-a="autoprice"]'], { seen: 1 }),
  page(MONEY, 'finance', 'Your money. Revenue is what guests pay, expenses are what the resort costs. The net profit is what you really keep.', '這裡看你的錢。營收是遊客付的錢，支出是度假村的花費，淨利才是你真正賺到的。', ['#panel [data-a="page:finance"]', '#panel .tabs.fin button']),
  page(MONEY, 'finance', 'Short of money? You can borrow here and pay it back any time. You pay interest as long as you owe money, so borrow for things that bring in more guests.', '錢不夠時可以在這裡借款，隨時都能還。欠款期間要付利息，所以最好借來蓋能吸引更多遊客的東西。', ['#panel [data-a="loan:5000000"]']),
  { ...page(MONEY, 'exchange', '', '', ['#panel [data-a="xfil:all"]'], { xt: 'list' }), t: A => A.on ? L('This is the stock market. It is optional. You can buy shares of invented companies and of your friends\' companies. Prices rise and fall, so you can win or lose money.', '這裡是股市，不玩也可以。你可以買虛構公司和好友公司的股票。股價有漲有跌，可能賺也可能賠。') : L('This is the stock market. It is optional. You can buy shares of invented companies. Prices rise and fall, so you can win or lose money.', '這裡是股市，不玩也可以。你可以買虛構公司的股票。股價有漲有跌，可能賺也可能賠。') },
  page(MONEY, 'exchange', 'The shares you own are here. Sell them when the price is good, or keep them: companies that earn money pay you a part of their profit.', '你買的股票都在這裡。價格好的時候可以賣出，也可以一直持有，賺錢的公司會分股利給你。', ['#panel [data-a="xtab:mine"]'], { xt: 'mine' }),
  page(MONEY, 'exchange', 'Your own company can go public too. You sell up to 49% of it and get money for building, and you always stay the boss. Later you can raise more with a capital increase.', '你的公司也可以上市。最多賣出 49% 的股份，拿到資金來建設，而你永遠是老闆。之後還可以用現金增資再募資。', ['#panel [data-a="xtab:ipo"]'], { xt: 'ipo' }),
  page(GROW, 'company', 'Your whole company: cash, debt, brand, and all your resorts side by side.', '整間公司的總覽：現金、負債、品牌，以及所有度假村的比較。'),
  page(GROW, 'market', 'Advertising brings more guests for some weeks. Partners bring guests every day for a daily fee.', '廣告能在幾週內帶來更多遊客。合作夥伴每天收費，也會持續帶來客人。'),
  page(GROW, 'research', 'Research makes your resort better for good. One project at a time.', '研發會永久改善你的度假村，一次進行一項。'),
  page(GROW, 'expand', 'Open resorts in other countries, or buy a competitor nearby and get its profit.', '到其他國家開新的度假村，或收購附近的競爭對手，拿到它的利潤。'),
  page(GROW, 'friends', 'Everybody in this world. Visit a friend\'s resort and ski there, or give friends the world code.', '這個世界的所有玩家。你可以到好友的度假村滑雪，也可以把世界代碼給朋友。', [], { on: 1 }),
  page(MORE, 'analysis', 'Maps that show steepness, snow, crowds and more. Good for finding a place to build.', '用圖層看坡度、積雪、人潮等資訊，很適合用來找建造地點。'),
  { ch: MORE, id: null, seen: 1, t: A => A.on ? L('In a shared world the time runs at the same speed for everybody, and it cannot be paused. The game saves by itself.', '在共同世界裡，大家的時間速度都一樣，也不能暫停。遊戲會自動存檔。') : L('Here you pause the game or make the time run faster. The game saves by itself, and you can also press Save.', '在這裡可以暫停，或讓時間走快一點。遊戲會自動存檔，也可以自己按儲存。'), at: A => A.on ? ['#clock [data-a="save"]'] : ['#clock [data-a="spd:80"]'] },
  { ch: MORE, id: null, t: () => L('Look around with these buttons: zoom, see the whole resort, or change the view. This one shows slope colours.', '用這些按鈕看山：放大縮小、看全區或切換視角。這一個可以打開坡度上色。'), at: () => ['#views [data-a="layers"]'] },
  { ch: MORE, id: null, seen: 1, t: () => L('You can ski here yourself. Tap the skier, or press Next.', '你也可以親自滑雪！點一下滑雪的圖示，不想滑就按下一步。'), at: () => ['#views [data-a="ski"]'], done: A => A.skied },
  { ch: MORE, id: 'settings', t: () => L('That is the whole game! Language, graphics and this guide are in Settings. Have fun!', '整個遊戲都介紹完了！語言、畫質和這份教學都在「設定」裡。祝你玩得開心！'), at: () => [], end: 1 },
];
/** tour: 1 = the whole game, 2 = what the first steps of a new company have not shown yet. */
const steps = (g, A) => g.tour ? TOUR.filter(s => (!s.on || A.on) && !(g.tour === 2 && s.seen)) : STEPS, running = A => !!A.R && A.R.lifts.length > 0;
/** The guide of a new company. from = the step that counts as number 1. */
export const first = () => ({ i: 0, from: 0 });
export const begin = A => { A.S.guide = running(A) ? { i: 0, from: 0, tour: 1 } : { i: 0, from: null }; A.skied = false; };
export function stop(A) { if (A.S) A.S.guide = null; store(l => l.setItem(KEY, '1')); draw(A); }
export const next = A => { const g = A.S.guide; if (!g) return; if (g.i >= steps(g, A).length - 1) stop(A); else { g.i++; draw(A); } };
export const back = A => { const g = A.S.guide; if (g && g.i > 0) { g.i--; draw(A); } };
/** After the first steps of a new company: the rest of the game. */
export const rest = A => { A.S.guide = { i: 0, from: 0, tour: 2 }; };
/** The page that the step is about, while the tour is on. */
export const where = A => { lastKey = ''; const g = A.S && A.S.guide; return g && g.tour ? steps(g, A)[g.i] : null; };
const seen = s => { for (const q of document.querySelectorAll(s)) { const r = q.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && getComputedStyle(q).visibility !== 'hidden' && !q.closest('[hidden]')) return q; } return null; };
let last = '', lastKey = '';
/** Called a few times a second. */
export function draw(A) {
  let el = document.getElementById('guide'), ring = document.getElementById('ring'); const S = A.S, g = S && S.guide; if (!g || A.ski || A.visit || A.catch || S.over) { if (A.ski) A.skied = true; if (el) { el.hidden = ring.hidden = true; document.body.classList.remove('guided'); } return; }
  if (!el) { el = document.createElement('section'); el.id = 'guide'; el.setAttribute('aria-live', 'polite'); ring = document.createElement('div'); ring.id = 'ring'; document.body.append(ring, el); }
  if (g.from === undefined) { if (A.R && A.R.lifts.length > 3) Object.assign(g, { i: 0, tour: 1 }); g.from = 0; } // v53 passed over everything in a big resort
  const list = steps(g, A); if (g.tour) { g.i = Math.min(g.i, list.length - 1); if (list[g.i].done && list[g.i].done(A)) g.i++; } else if (!S.resorts.length) g.i = A.site && A.site.geo.land ? A.site.R ? 2 : 1 : 0; else { if (g.i < 3) g.i = 3; while (g.i < STEPS.length - 1 && STEPS[g.i].done && STEPS[g.i].done(A)) g.i++; }
  if (g.from === null) g.from = g.i; if (g.i < g.from) g.from = g.i;
  const s = list[g.i], busy = !g.tour && A.tool && S.resorts.length && s.tool !== A.tool.t, text = busy ? L('Done. Press Cancel to stop building.', '完成了，按「取消」結束建造。') : s.t(A), at = busy ? ['#tool [data-a="cancel"]'] : (typeof s.at === 'function' ? s.at(A) : s.at).filter(k => !A.tool || k.startsWith('#tool')), help = !busy && s.help && (!s.help[2] || s.help[2](A)) ? s.help : null;
  const btn = (t, a, c = '') => `<button class="btn ${c}" data-a="guide:${a}">${t}</button>`, h = `<small>${L('Guide', '新手教學')}${s.ch ? ' · ' + L(...s.ch) : ''} ${g.i - g.from + 1} / ${list.length - g.from}</small><p>${text}</p><div class="act">${help ? btn(help[1](), help[0], 'main') : ''}${s.end ? g.tour ? btn(L('Start playing', '開始玩'), 'stop', 'main') : btn(L('Show me the rest', '繼續介紹'), 'rest', 'main') : !g.tour && g.i < 3 || busy ? '' : btn(L('Next', '下一步'), 'next')}${g.tour && g.i ? btn(L('Back', '上一步'), 'back') : ''}${s.end && g.tour ? '' : btn(s.end ? L('Start playing', '開始玩') : L('End guide', '結束教學'), 'stop', 'plain')}</div>`;
  if (h !== last || !el.innerHTML) el.innerHTML = last = h; el.hidden = false; document.body.classList.add('guided'); document.documentElement.style.setProperty('--gh', el.offsetHeight + 10 + 'px');
  let q = null, sel = ''; for (const k of at) if (q = seen(k)) { sel = k; break; } if (!q) { ring.hidden = true; lastKey = ''; return; }
  const box = q.closest('.body, .tabs, #nav, #menu'); if (lastKey !== g.i + sel) { lastKey = g.i + sel; if (box) q.scrollIntoView({ block: 'center', inline: 'center' }); } const r = q.getBoundingClientRect(), b = q.closest('.body'), v = b && b.getBoundingClientRect(); ring.hidden = !!v && (r.bottom < v.top + 8 || r.top > v.bottom - 8); ring.style.cssText = `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px`;
}
/** Mountains that are easy to begin with: much snow and a fair price. */
export const EASY = ['hakuba', 'niseko', 'whistler', 'chamonix', 'solden', 'aspen', 'vail'];
