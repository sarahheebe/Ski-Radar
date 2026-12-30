// Hotels, food, parking, lodges and ski shops: what they are called, when they are open, and what lies next to them.
import * as ice from './ice.js';
import { at, dayAt, weekday } from './day.js';

/** The badge of each kind: its colour, and a picture on a 24 x 24 grid with its middle on the middle. */
export const BADGE = {
  lodge: ['#8a5a14', 'M4 12.5 12 5.5l8 7M6.5 10.8v7.7h11v-7.7M10.3 18.5v-4.2h3.4v4.2'], eat: ['#b0431c', 'M10 5v5a2.25 2.25 0 0 1-4.5 0V5M7.75 5v14M18.5 19V5c-2.6 1-3.5 4-3.5 7.5h3.5'], stay: ['#6b4a9e', 'M4.5 17V7M4.5 14h15v3M19.5 14v-1.8a2.7 2.7 0 0 0-2.7-2.7h-5.3V14M8 11.6a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4'],
  shop: ['#0f7285', 'M6.3 9.2h11.4l1 9.6H5.3ZM9 11.2V8.200a3 3 0 0 1 6 0v3'], peak: ['#3a5688', 'M3.8 17.600 9.200 8.200l3 4.700 2.100-3.200 5.900 7.900Z'], park: ['#2456a8', 'M8.2 18.8V5.200h4.100a4.1 4.1 0 0 1 0 8.200H8.2'], a: ['#d9480f', 'M7.6 18.2 12 5.800l4.4 12.400M9.2 14h5.6'], b: ['#d9480f', 'M8.5 18.200V5.800h3.700a3.05 3.05 0 0 1 0 6.100H8.500h4.300a3.15 3.15 0 0 1 0 6.300Z'],
};
/** In the order they are listed: key, one of them, the button that shows them, colour. */
export const KINDS = [['lodge', 'Lodge', 'Lodges'], ['eat', 'Food', 'Food'], ['stay', 'Hotel', 'Hotels'], ['shop', 'Ski shop', 'Ski shops'], ['park', 'Parking', 'Parking']];
/** The mountain tops, as places: they have their own names on the map, so they are not among the badges. */
export const peakId = (n) => `peak-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, peaksOf = (l) => l.map(([n, x, y]) => ({ i: peakId(n), n, t: 'peak', a: '', x, y }));
export const kindOf = (s) => (s.t === 'peak' ? 'Peak' : KINDS.find((k) => k[0] === s.t)[1]), rank = (s) => KINDS.findIndex((k) => k[0] === s.t);

/** Is it open at `t`, and until when, or when next? Null where the resort lists no hours. */
export function openAt(s, t) {
  if (!s.h) return null; const on = (k) => { const d = dayAt(t, k), w = String(weekday(d + 12 * 36e5)), p = s.h.find((q) => q[0].includes(w)); return p ? [d, p[1], p[2]] : null; }, clock = (d, m) => d + m * 6e4;
  const a = on(0); if (a && t >= clock(a[0], a[1]) && t < clock(a[0], a[2])) return { open: true, until: clock(a[0], a[2]) }; if (a && t < clock(a[0], a[1])) return { open: false, next: clock(a[0], a[1]), today: true };
  for (let k = 1; k < 8; k++) { const b = on(k); if (b) return { open: false, next: clock(b[0], b[1]), day: k }; } return { open: false };
}
/** The same in a few words, for a row or a card. */
export function say(s, t) { const o = openAt(s, t); return !o ? '' : o.open ? `Open until ${at(o.until)}` : !o.next ? 'Closed' : o.today ? `Opens ${at(o.next)}` : `Opens ${ice.dayShort(o.next)} ${at(o.next)}`; }
/** Its hours on the day of `t`, or null when it stays closed. */
export function hoursToday(s, t) { const d = dayAt(t, 0), p = s.h?.find((q) => q[0].includes(String(weekday(d + 12 * 36e5)))); return p ? [d + p[1] * 6e4, d + p[2] * 6e4] : null; }

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Lifts to walk to, nearest first, and the other places at the same spot. */
export function nearby(s, spots, lifts) {
  const L = lifts.flatMap((l) => { const n = l.p.length, e = [[l.p[0], l.p[1], 'base'], [l.p[n - 2], l.p[n - 1], 'top']].map(([x, y, w]) => ({ l, w, d: far(s, { x, y }) * 1.2 })).sort((a, b) => a.d - b.d)[0]; return e.d < 620 ? [e] : []; }).sort((a, b) => a.d - b.d).slice(0, 3);
  return { lifts: L, here: spots.filter((q) => q !== s && far(q, s) < 130).sort((a, b) => rank(a) - rank(b) || far(a, s) - far(b, s)).slice(0, 9) };
}
/** Minutes on foot in ski boots. */
export const onFoot = (m) => Math.max(1, Math.round(m / 63));
