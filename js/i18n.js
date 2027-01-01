// Language and number formats. L(english, chinese) picks the text for the chosen language.
import { CURRENCY, localCurrency } from './config.js';
export const lang = { v: 'en', cur: 'USD' };
export const L = (en, zh) => lang.v === 'zh' ? zh : en;
export const nm = o => L(o.en, o.zh);
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const num = (n, d = 0) => (Object.is(n, -0) ? 0 : n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
/** Money. Short form uses K, M, B (or 萬, 億 in Chinese). */
export function money(v, short, cur = lang.cur) { const [s, r] = CURRENCY[cur] || CURRENCY.USD; let n = v * r; const g = n < 0 ? '−' : ''; n = Math.abs(n); if (short && n >= 1e4) { if (lang.v === 'zh') return g + s + (n >= 1e8 ? num(n / 1e8, n < 1e9 ? 2 : 1) + ' 億' : num(n / 1e4, n < 1e5 ? 1 : 0) + ' 萬'); return g + s + (n >= 1e9 ? num(n / 1e9, 2) + 'B' : n >= 1e6 ? num(n / 1e6, n < 1e7 ? 2 : 1) + 'M' : num(n / 1e3, n < 1e5 ? 1 : 0) + 'K'); } return g + s + num(n, r < 2 && n < 100 && n % 1 > .05 ? 2 : 0); }
/** A share price: always with cents, except in currencies that have none. */
export const price = (v, cur = lang.cur) => { const [s, r] = CURRENCY[cur] || CURRENCY.USD, n = v * r; return s + num(n, n < 1e4 && r < 40 ? 2 : 0); };
export const local = (v, cc) => { const c = localCurrency(cc); return c === lang.cur ? '' : money(v, true, c); };
export const pct = (v, d = 0) => num(v * 100, d) + '%';
const MO = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const date = (d, y = true) => lang.v === 'zh' ? `${y ? d.getUTCFullYear() + '年' : ''}${d.getUTCMonth() + 1}月${d.getUTCDate()}日` : `${d.getUTCDate()} ${MO[d.getUTCMonth()]}${y ? ' ' + d.getUTCFullYear() : ''}`;
export const wday = d => L('Sun Mon Tue Wed Thu Fri Sat'.split(' ')[d.getUTCDay()], '週' + '日一二三四五六'[d.getUTCDay()]);
export const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
export const place = g => L(g.name, g.nameZh || g.name), country = g => L(g.country, g.countryZh || g.country);
