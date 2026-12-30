// The line a lift's cable is drawn along. The land may have changed since the lift was built (runs, roads and leveling move earth), so the towers are fitted to the ground of today: no chair, cabin or cable touches it.
import { LIFTS } from './catalog.js'; import { lerp, smooth } from './util.js';
/** Half the distance between the two cables, in metres. 0 = a lift on the ground. */
export const gauge = L => L.look === 'tram' ? 5 : L.look === 'gondola' ? 3.6 : L.look === 'chair' ? 2.6 : 0;
/** How far a carrier hangs below the cable. */
export const hang = L => L.look === 'tram' ? 6.4 : L.look === 'gondola' ? 5.3 : 5.1;
/** nodes: stations and towers as [share of the length, height]. at(t): height of the cable there, with its sag. */
export function rope(T, l) {
  const L = LIFTS[l.k], dx = l.bx - l.ax, dz = l.bz - l.az, flat = Math.hypot(dx, dz), ux = dx / flat, uz = dz / flat, off = gauge(L), low = hang(L), end = low + (L.look === 'chair' ? .6 : 1.2), free = low + (L.look === 'tram' ? 3 : 1.8), wide = off + (L.look === 'chair' ? Math.min(2.4, L.seats * .28) : L.look === 'tram' ? 2.3 : 1.4);
  const y0 = t => T.at(l.ax + dx * t, l.az + dz * t), n = Math.max(8, Math.ceil(flat / 8)), G = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = l.ax + dx * t, z = l.az + dz * t; let g = T.at(x, z); for (const s of [-wide, -off, off, wide]) g = Math.max(g, T.at(x - uz * s, z + ux * s)); G.push(g + lerp(end, free, smooth(0, 45, Math.min(t, 1 - t) * flat))); }
  const N = l.prof.map(q => q.slice()); N[0][1] = Math.max(y0(0) + end, G[0]); N[N.length - 1][1] = Math.max(y0(1) + end, G[n]);
  for (let i = 1; i < N.length - 1; i++) N[i][1] = Math.max(N[i][1], y0(N[i][0]) + free + 2.5);
  const at = t => { let k = 0; while (k < N.length - 2 && N[k + 1][0] < t) k++; const w = N[k + 1][0] - N[k][0], u = (t - N[k][0]) / w; return lerp(N[k][1], N[k + 1][1], u) - Math.sin(u * Math.PI) * Math.min(w * flat * .022, 9); };
  for (let pass = 0; pass < 90; pass++) {
    let bad = 0, b = 0; for (let i = 1; i < n; i++) { const d = G[i] - at(i / n); if (d > bad) { bad = d; b = i / n; } } if (bad < .05) break;
    let k = 0; while (N[k + 1][0] < b) k++; const w = N[k + 1][0] - N[k][0], u = (b - N[k][0]) / w, j = u < .5 ? k : k + 1, near = Math.max(u, 1 - u), inner = j > 0 && j < N.length - 1;
const m = w * flat, o = j === 0 ? 1 : j === N.length - 1 ? j - 1 : j, solo = o < 1 || o > N.length - 2, wo = solo ? 0 : o === k ? 1 - u : u;
    // Raise the nearest tower. A new one is added only where the span is long, or the ground rises right in front of a station.
    if (m > 36 && (solo || !inner && wo < .3 || m > 160 && near < .7) && Math.min(u, 1 - u) * m > 14) N.splice(k + 1, 0, [b, at(b) + bad + .1]); else if (!solo) N[o][1] += bad / Math.max(.3, wo) + .02; else break;
  }
  return { nodes: N, at, flat, ux, uz, off, low, need: G, n };
}
