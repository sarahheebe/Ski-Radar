// Hotels, food, parking, lodges and ski shops: what they are called, when they are open, and what lies next to them.
import * as ice from './ice.js';
import { at, dayAt, weekday } from './day.js';

/** The badge of each kind: its two colours from top to bottom, and a white picture on a 24 x 24 grid with its middle on the middle: `f` is filled, `s` drawn as a line `w` wide. */
export const BADGE = {
  lodge: { c: ['#d69a3c', '#8d5b12'], f: 'M12 4.300 3.800 11.100a.95.95 0 0 0 1.220 1.460L12 6.770l6.980 5.790a.95.95 0 0 0 1.220-1.460L17.300 8.700V5.700a.6.6 0 0 0-.6-.6h-1.100a.6.6 0 0 0-.6.6v1.090ZM12 8.700l-5.600 4.650V17.700a1.100 1.100 0 0 0 1.100 1.100h2.650v-3.150a1.850 1.850 0 0 1 3.700 0v3.150h2.650a1.100 1.100 0 0 0 1.100-1.100v-4.350Z' },
  eat: { c: ['#ec7f4d', '#ad3e17'], f: 'M6.100 5.400a.65.65 0 0 1 1.300 0v3.500h.85V5.400a.65.65 0 0 1 1.300 0v3.500h.85V5.400a.65.65 0 0 1 1.300 0v4.300a2.900 2.900 0 0 1-1.900 2.720v6.030a.95.95 0 0 1-1.900 0v-6.030a2.900 2.900 0 0 1-1.900-2.720ZM17.900 5.500v12.950a.95.95 0 0 1-1.900 0V14h-1.350a.75.75 0 0 1-.75-.75c0-4.200.95-7.150 2.850-8.400a.75.75 0 0 1 1.150.650Z' },
  stay: { c: ['#9a79d6', '#573889'], f: 'M4.300 6.900a.9.900 0 0 1 1.800 0v5.700h5.200V9.700a1 1 0 0 1 1-1h4.500a2.900 2.900 0 0 1 2.900 2.900v5.700a.9.900 0 0 1-1.800 0v-1.500H6.100v1.500a.9.900 0 0 1-1.800 0ZM8.700 8.100a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600Z' },
  shop: { c: ['#2fb0c2', '#0b6073'], f: 'M7.200 9h9.600a1.100 1.100 0 0 1 1.100 1.010l.600 7.250A1.600 1.600 0 0 1 16.900 19H7.100a1.600 1.600 0 0 1-1.600-1.740l.600-7.250A1.100 1.100 0 0 1 7.200 9ZM9.150 11.400a.85.850 0 0 0-.850.850 3.700 3.700 0 0 0 7.400 0 .85.850 0 0 0-1.700 0 2 2 0 0 1-4 0 .85.850 0 0 0-.850-.850Z', s: 'M9.200 8.800V7.900a2.800 2.800 0 0 1 5.600 0v.9', w: 1.600 },
  peak: { c: ['#6c90ca', '#2d4877'], f: 'M3.950 16.700 9.300 7.300a1.050 1.050 0 0 1 1.820 0l2.080 3.620.930-1.500a1 1 0 0 1 1.720.05l4.200 7.300a1 1 0 0 1-.870 1.500H4.820a1 1 0 0 1-.870-1.570ZM10.200 9.100 8.300 12.450l1.250-.650 1.050 1 1.150-1 .850.450Z' },
  park: { c: ['#4f8eea', '#1b489a'], f: 'M8.300 6.600a1.100 1.100 0 0 1 1.100-1.100h3.700a4.250 4.250 0 0 1 0 8.500h-2v3.650a1.400 1.400 0 0 1-2.800 0ZM11.100 7.950v3.600h1.850a1.800 1.800 0 0 0 0-3.600Z' },
  a: { c: ['#ff8044', '#c83e05'], s: 'M7.600 18.2 12 5.800l4.4 12.400M9.2 14h5.6', w: 2.3 }, b: { c: ['#ff8044', '#c83e05'], s: 'M8.5 18.200V5.800h3.700a3.05 3.05 0 0 1 0 6.100H8.500h4.300a3.15 3.15 0 0 1 0 6.300Z', w: 2.3 },
};
/** The badge as the inside of a 24 x 24 drawing. The colours run from `bg-<kind>`, see `shades`. */
export const face2 = (k) => { const b = BADGE[k]; return `<circle cx="12" cy="12" r="12" fill="url(#bg-${k})"/><circle cx="12" cy="12" r="11.5" fill="none" stroke="#fff" stroke-opacity=".3"/>${b.f ? `<path d="${b.f}" fill="#fff" fill-rule="evenodd"/>` : ''}${b.s ? `<path d="${b.s}" fill="none" stroke="#fff" stroke-width="${b.w}" stroke-linecap="round" stroke-linejoin="round"/>` : ''}`; };
export const shades = () => Object.entries(BADGE).map(([k, { c }]) => `<linearGradient id="bg-${k}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`).join('');
/** In the order they are listed: key, one of them, the button that shows them, colour. */
export const KINDS = [['lodge', 'Lodge', 'Lodges'], ['eat', 'Food', 'Food'], ['stay', 'Hotel', 'Hotels'], ['shop', 'Ski shop', 'Ski shops'], ['park', 'Parking', 'Parking']];
/** The mountain tops, as places: they have their own names on the map, so they are not among the badges. */
export const peakId = (n) => `peak-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, peaksOf = (l) => l.map(([n, x, y]) => ({ i: peakId(n), n, t: 'peak', a: '', x, y }));
export const kindOf = (s) => (s.t === 'peak' ? 'Peak' : KINDS.find((k) => k[0] === s.t)[1]), rank = (s) => KINDS.findIndex((k) => k[0] === s.t);

/** Food: what a meal for one costs there, and how people dress. */
export const PRICE = ['', 'Under $20', '$20 to $30', '$31 to $50', 'Over $50'], /* where the price is judged by what is served */ ABOUT = ['', 'Likely under $20', 'About $20 to $30', 'About $30 to $50', 'Likely over $50'], DRESS = ['Ski clothes', 'Casual', 'Smart casual', 'Business casual'];
/** Four dollar signs, with as many of them lit as the place costs. */
export const signs = (m, judged) => `<b class="usd" role="img" aria-label="${(judged ? ABOUT : PRICE)[m]}">${[1, 2, 3, 4].map((k) => `<i${k <= m ? ' class="on"' : ''} style="--i:${k}">$</i>`).join('')}</b>`;
/** Whether a place passes the filters for food: open now, some prices, some ways to dress. */
export const suits = (s, f, t) => s.t !== 'eat' || ((!f.now || !!openAt(s, t)?.open) && (!f.m.size || f.m.has(s.m)) && (!f.u.size || f.u.has(Math.min(s.d, 2))));

/** Is it open at `t`, and until when, or when next? Null where no hours are known. A place can close in between. */
export function openAt(s, t) {
  if (!s.h) return null;
  for (let k = 0; k < 8; k++) for (const [a, b] of hoursToday(s, t, k) ?? []) if (t < a) return { open: false, next: a, ...(k ? { day: k } : { today: true }) }; else if (t < b) return { open: true, until: b };
  return { open: false };
}
/** The same in a few words, for a row or a card. */
export function say(s, t) { const o = openAt(s, t); return !o ? '' : o.open ? `Open until ${at(o.until)}` : !o.next ? 'Closed' : o.today ? `Opens ${at(o.next)}` : `Opens ${ice.dayShort(o.next)} ${at(o.next)}`; }
/** Its hours on the day of `t`, or `k` days later: from and to, once or more; null when it stays closed. */
export function hoursToday(s, t, k = 0) { const d = dayAt(t, k), w = String(weekday(d + 12 * 36e5)), l = (s.h ?? []).filter((q) => q[0].includes(w)).map((q) => [d + q[1] * 6e4, d + q[2] * 6e4]); return l.length ? l : null; }

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Lifts to walk to, nearest first, and the other places at the same spot. */
export function nearby(s, spots, lifts) {
  const L = lifts.flatMap((l) => { const n = l.p.length, e = [[l.p[0], l.p[1], 'base'], [l.p[n - 2], l.p[n - 1], 'top']].map(([x, y, w]) => ({ l, w, d: far(s, { x, y }) * 1.2 })).sort((a, b) => a.d - b.d)[0]; return e.d < 620 ? [e] : []; }).sort((a, b) => a.d - b.d).slice(0, 3);
  return { lifts: L, here: spots.filter((q) => q !== s && far(q, s) < 130).sort((a, b) => rank(a) - rank(b) || far(a, s) - far(b, s)).slice(0, 9) };
}
/** Minutes on foot in ski boots. */
export const onFoot = (m) => Math.max(1, Math.round(m / 63));
