// Balance numbers. Everything that tunes the game is here or in catalog.js.
// Units: metres, kilograms, °C, m/s, mm of water, kWh, and US dollars as the internal currency.
// Shown on the start screen and in Settings. Raise the number and the date with every update.
export const VERSION = 'v54', VERSION_DATE = '2027-01-02';
export const CFG = {
  tickMin: 5,                 // one engine step is five game minutes
  site: 5120, grid: 257, cell: 20, parcels: 8,
  lapse: 6.5,                 // °C cooler per 1000 m
  minDepth: 20,               // cm of snow needed before a run may open
  meltPerDegDay: 4.2,         // mm of water per °C per day
  taxRate: .22, insuranceRate: .006, loanRate: .055, loanLimitShare: .6, depYears: { run: 25, road: 30, land: 0 },
  fuelPrice: 1.5, waterPrice: 1.1,
  walkRadius: 260, snap: 75, near: 200,  // metres: how far people walk; how close trails must be to join; how far skiers cross to the next slope or lift
  capital: { easy: 90e6, normal: 55e6, hard: 32e6, sandbox: 1e9 },
  demand: { easy: 1.25, normal: 1, hard: .85 }, cost: { easy: .9, normal: 1, hard: 1.12 },
  buildTime: { career: .35, sandbox: 0, realism: 1 },
  wear: { career: .7, sandbox: .2, realism: 1.3 },
  bankruptDays: 45,
};
// Skill classes by slope. avg / max gradient in percent.
export const LEVELS = [
  { id: 'beginner', avg: 16, max: 30, zh: '初級', en: 'Beginner', color: '#3f9a5b' },
  { id: 'intermediate', avg: 28, max: 46, zh: '中級', en: 'Intermediate', color: '#2f74b5' },
  { id: 'advanced', avg: 40, max: 62, zh: '高級', en: 'Advanced', color: '#c0392f' },
  { id: 'expert', avg: 54, max: 84, zh: '專家', en: 'Expert', color: '#20262c' },
  { id: 'extreme', avg: 999, max: 9999, zh: '極限', en: 'Extreme', color: '#e0a100' },
];
export const RATINGS = {
  europe: { en: 'Europe', zh: '歐洲', map: [['Green', '綠線', '#3f9a5b'], ['Blue', '藍線', '#2f74b5'], ['Red', '紅線', '#c0392f'], ['Black', '黑線', '#20262c'], ['Freeride', '自由滑行', '#e0a100']] },
  america: { en: 'North America', zh: '北美', map: [['Green circle', '綠圈', '#3f9a5b'], ['Blue square', '藍方', '#2f74b5'], ['Black diamond', '黑鑽', '#20262c'], ['Double black', '雙黑鑽', '#20262c'], ['Extreme terrain', '極限地形', '#e0a100']] },
  japan: { en: 'Japan', zh: '日本', map: [['Green', '綠線', '#3f9a5b'], ['Red', '紅線', '#c0392f'], ['Black', '黑線', '#20262c'], ['Black', '黑線', '#20262c'], ['Off-piste', '非壓雪', '#e0a100']] },
};
// Fixed game exchange rates per US dollar: rough figures, not live market rates.
export const CURRENCY = { USD: ['$', 1], EUR: ['€', .92], JPY: ['¥', 150], CHF: ['CHF ', .88], TWD: ['NT$', 32], GBP: ['£', .79], CAD: ['C$', 1.37], AUD: ['A$', 1.52], NZD: ['NZ$', 1.66], KRW: ['₩', 1370], CNY: ['CN¥', 7.2], SEK: ['SEK ', 10.5], NOK: ['NOK ', 10.8], INR: ['₹', 84], TRY: ['₺', 36], ARS: ['ARS ', 1050], CLP: ['CLP ', 940], AED: ['AED ', 3.67], MAD: ['MAD ', 9.9], GEL: ['₾', 2.7] };
const EURO = 'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK ME AD MC SM VA XK'.split(' ');
const OWN = { US: 'USD', JP: 'JPY', CH: 'CHF', LI: 'CHF', TW: 'TWD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', KR: 'KRW', CN: 'CNY', SE: 'SEK', NO: 'NOK', IN: 'INR', TR: 'TRY', AR: 'ARS', CL: 'CLP', AE: 'AED', MA: 'MAD', GE: 'GEL' };
export const localCurrency = cc => OWN[cc] || (EURO.includes(cc) ? 'EUR' : 'USD');

// Visitor groups. skill = share at each of five levels. est = price elasticity.
export const PROFILES = [
  { id: 'beg', en: 'Beginners', zh: '初學者', skill: [.85, .15, 0, 0, 0], local: .15, tour: .10, patience: 12, budget: 95, elast: 1.3, food: .7, rent: .85, lesson: .4, ski: 1, board: .3, w: { snow: .7, wait: 1, terrain: .5, service: 1.2 } },
  { id: 'int', en: 'Intermediate skiers', zh: '中級滑雪者', skill: [.15, .65, .2, 0, 0], local: .23, tour: .2, patience: 15, budget: 115, elast: 1.1, food: .7, rent: .4, lesson: .1, ski: 1, board: 0, w: { snow: 1, wait: 1, terrain: 1, service: .8 } },
  { id: 'exp', en: 'Expert skiers', zh: '專家滑雪者', skill: [0, .1, .4, .35, .15], local: .1, tour: .1, patience: 12, budget: 130, elast: .8, food: .5, rent: .1, lesson: .02, ski: 1, board: 0, w: { snow: 1.5, wait: 1.2, terrain: 1.5, service: .4 } },
  { id: 'brd', en: 'Snowboarders', zh: '單板滑雪者', skill: [.2, .4, .3, .1, 0], local: .17, tour: .12, patience: 13, budget: 100, elast: 1.2, food: .65, rent: .45, lesson: .12, ski: 1, board: 1, w: { snow: 1.3, wait: 1, terrain: 1, service: .6 } },
  { id: 'fam', en: 'Families', zh: '家庭', skill: [.55, .38, .07, 0, 0], local: .15, tour: .18, patience: 10, budget: 90, elast: 1.4, food: .95, rent: .7, lesson: .3, ski: .85, board: .1, w: { snow: .7, wait: 1.3, terrain: .6, service: 1.4 } },
  { id: 'intl', en: 'International tourists', zh: '國際旅客', skill: [.35, .4, .2, .05, 0], local: 0, tour: .14, patience: 17, budget: 170, elast: .6, food: 1, rent: .7, lesson: .25, ski: .85, board: .2, w: { snow: 1.1, wait: .8, terrain: 1, service: 1.2 } },
  { id: 'lux', en: 'Luxury travelers', zh: '奢華旅客', skill: [.3, .45, .2, .05, 0], local: 0, tour: .05, patience: 7, budget: 420, elast: .25, food: 1.6, rent: .6, lesson: .35, ski: .7, board: .05, w: { snow: .8, wait: 1.6, terrain: .7, service: 1.8 } },
  { id: 'loc', en: 'Local residents', zh: '在地居民', skill: [.2, .45, .25, .1, 0], local: .15, tour: 0, patience: 11, budget: 75, elast: 1.6, food: .4, rent: .1, lesson: .03, ski: 1, board: .3, w: { snow: 1.1, wait: 1.1, terrain: .9, service: .5 } },
  { id: 'non', en: 'Non-skiing tourists', zh: '不滑雪的旅客', skill: [1, 0, 0, 0, 0], local: .05, tour: .11, patience: 14, budget: 85, elast: 1, food: 1.1, rent: 0, lesson: 0, ski: 0, board: 0, w: { snow: .3, wait: .8, terrain: 0, service: 1.6 } },
  { id: 'pas', en: 'Season pass holders', zh: '季票持有者', skill: [.08, .4, .32, .15, .05], local: 0, tour: 0, patience: 11, budget: 60, elast: .2, food: .45, rent: .02, lesson: .02, ski: 1, board: .3, w: { snow: 1.3, wait: 1.2, terrain: 1.1, service: .5 } },
];
export const PRICES = { // default price, unit names
  day: [54, 'Day pass', '全日票'], half: [37, 'Half-day pass', '半日票'], night: [28, 'Night pass', '夜滑票'], multi: [47, 'Multi-day pass, per day', '多日票（每日）'], season: [490, 'Season pass', '季票'], premium: [35, 'Priority lane add-on', '優先通道加購'],
  meal: [21, 'Average meal', '平均餐點'], rent: [42, 'Equipment rental', '裝備租借'], lesson: [95, 'Lesson', '滑雪課程'], onsen: [18, 'Hot spring and spa entry', '溫泉與水療門票'], parking: [12, 'Parking', '停車'], retail: [30, 'Shop basket', '商店消費'], summer: [32, 'Summer activity ticket', '夏季活動票'],
};
export const ROLES = {
  lift: ['Lift operators', '纜車操作員', 1], patrol: ['Ski patrol', '滑雪巡邏員', 1.15], groom: ['Groomer drivers', '壓雪車駕駛', 1.2], snow: ['Snowmakers', '造雪人員', 1.1], tech: ['Maintenance crew', '維修人員', 1.3],
  teach: ['Instructors', '教練', 1.2], host: ['Hospitality', '餐旅服務', .85], front: ['Tickets and rental', '售票與租借', .9], med: ['Medical', '醫護', 1.8], admin: ['Administration', '行政', 1.4],
};
export const CATS = { // ledger accounts: [English, Chinese, type]  R revenue, X operating cost, F finance, C capital, N non-cash
  tickets: ['Day and half-day passes', '日票與半日票', 'R'], night: ['Night passes', '夜滑票', 'R'], multi: ['Multi-day passes', '多日票', 'R'], season: ['Season passes', '季票', 'R'], premium: ['Priority lane', '優先通道', 'R'], hotel: ['Hotels', '住宿', 'R'], onsen: ['Hot springs and spa', '溫泉與水療', 'R'], food: ['Restaurants', '餐飲', 'R'], rent: ['Equipment rental', '裝備租借', 'R'], lesson: ['Lessons', '課程', 'R'], parking: ['Parking', '停車', 'R'], retail: ['Retail', '零售', 'R'], summer: ['Summer tourism', '夏季旅遊', 'R'], events: ['Events and sponsors', '賽事與贊助', 'R'], other: ['Partnerships', '合作收入', 'R'], fun: ['Winter activities', '冬季活動', 'R'], friends: ['Lift tickets from friends', '好友纜車票收入', 'R'],
  wages: ['Salaries', '薪資', 'X'], power: ['Electricity', '電力', 'X'], water: ['Water', '用水', 'X'], fuel: ['Fuel', '燃料', 'X'], goods: ['Food and goods', '食材與商品', 'X'], maint: ['Maintenance', '維修', 'X'], upkeep: ['Building upkeep', '建物維護', 'X'], insurance: ['Insurance', '保險', 'X'], marketing: ['Marketing', '行銷', 'X'], lease: ['Land lease', '土地租金', 'X'], research: ['Research', '研發', 'X'], eventcost: ['Event costs', '賽事成本', 'X'], emergency: ['Emergencies and responses', '應變處置', 'X'], friendsout: ["Tickets at friends' resorts", '好友度假村門票', 'X'],
  dep: ['Depreciation', '折舊', 'N'], interest: ['Loan interest', '貸款利息', 'F'], tax: ['Taxes', '稅', 'F'],
  land: ['Land purchase', '購地', 'C'], build: ['Construction', '工程建設', 'C'], equip: ['Equipment', '設備採購', 'C'], refund: ['Undone or sold', '復原或出售', 'C'], acquire: ['Acquisitions', '收購', 'C'], loan: ['Loans in and out', '貸款收支', 'C'], shares: ['Shares bought and sold', '股票買賣', 'C'], dividend: ['Dividends received', '股利收入', 'C'], equity: ['Own shares issued or bought back', '發行或買回自家股票', 'C'], payout: ['Dividends to shareholders', '發放股利', 'C'], capital: ['Founder capital', '創辦資本', 'C'],
};
