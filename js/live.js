// Live weather from Open-Meteo (no key needed). It only works where this page may call other sites; elsewhere the game says so and uses built-in data.
import { W } from './geo.js';
export const live = { state: 'none', at: null, now: null };
export async function fetchLive(geo) {
  const key = geo.lat.toFixed(2) + ',' + geo.lon.toFixed(2); W.live = W.live || {}; live.state = 'loading';
  try { const end = new Date(Date.now() - 6 * 864e5), st = new Date(end - 364 * 864e5), f = d => d.toISOString().slice(0, 10), q = `latitude=${geo.lat.toFixed(3)}&longitude=${geo.lon.toFixed(3)}`, v = 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover', c = new AbortController(), to = setTimeout(() => c.abort(), 15000);
    const [a, n] = await Promise.all([fetch(`https://archive-api.open-meteo.com/v1/archive?${q}&start_date=${f(st)}&end_date=${f(end)}&hourly=${v}&timezone=auto`, { signal: c.signal }).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=${v}&timezone=auto`, { signal: c.signal }).then(r => r.ok ? r.json() : null).catch(() => null)]); clearTimeout(to);
    const H = a.hourly, doy = s => { const d = new Date(s + 'Z'); return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) * 24 + d.getUTCHours(); }, N = 366 * 24, o = { n: N, elev: a.elevation, t: [], rh: [], p: [], w: [], d: [], c: [], time: [] }; H.time.forEach((s, i) => { const k = doy(s); o.t[k] = H.temperature_2m[i]; o.rh[k] = H.relative_humidity_2m[i]; o.p[k] = H.precipitation[i] || 0; o.w[k] = H.wind_speed_10m[i] || 0; o.d[k] = H.wind_direction_10m[i] || 0; o.c[k] = H.cloud_cover[i] || 0; o.time[k] = s.replace('T', ' '); });
    W.live[key] = o; live.state = 'ok'; live.at = new Date(); live.now = n && n.current ? n.current : null; return true;
  } catch (e) { live.state = 'blocked'; return false; }
}
