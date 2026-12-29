// Lift hours: when each lift opens and closes, the first and the last of the day, and what to say about it.
import * as ice from './ice.js';
const H = 3600e3, near = (t, h) => { const d = ((ice.hourOf(t) - h + 36) % 24) - 12; return t - d * H; };   /* puts the hour right on the two days a year the clocks change */
/** Midnight at the resort at the start of the day `t` falls in. */
export const midnight = (t) => near(t - ice.hourOf(t) * H - (t % H), 0);
export const weekday = (t) => new Date(`${ice.dayKey(t)}T12:00:00Z`).getUTCDay();
/** Midnight of the day `k` days after the one `t` falls in. */
export const dayAt = (t, k) => midnight(midnight(t) + k * 24 * H + 12 * H);
export const runsNow = (l) => !!l && (l.s === 1 || l.s === 2);
/** Opening and closing time of a lift on the day of `t`. */
export function hoursOn(l, t) { const w = l?.h, p = w ? (w.length === 1 ? w[0] : w[weekday(t)]) : null; if (!p) return null; const m = midnight(t); return p.map((q) => near(m + q * 6e4, Math.floor(q / 60))); }
/** Is this lift turning at `t`? Without hours, whatever the resort says now. */
export function turning(l, t) { if (!runsNow(l)) return false; const h = hoursOn(l, t); return h ? t >= h[0] && t < h[1] : l.s === 1; }
/** The first lift to open and the last to close on the day of `t`. */
export function span(lifts, t) { let a = null, b = null; for (const l of Object.values(lifts ?? {})) { if (!runsNow(l)) continue; const h = hoursOn(l, t); if (!h) continue; if (!a || h[0] < a.t) a = { t: h[0], n: l.n }; if (!b || h[1] > b.t) b = { t: h[1], n: l.n }; } return a && b ? { first: a, last: b } : null; }
/** 8 AM, 4:30 PM. */
export const at = (t) => ice.clock(t, true).replace(':00', '');
export const range = (h) => { const a = at(h[0]), b = at(h[1]); return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)}–${b}` : `${a}–${b}`; };
/** What a lift is doing at `t`, in a few words. */
export function doing(l, t) {
  if (!l) return ''; if (l.s === 4) return 'On hold'; if (!runsNow(l)) return 'Closed'; const h = hoursOn(l, t); if (!h) return l.s === 1 ? 'Open' : 'Scheduled';
  return t < h[0] ? `Opens ${at(h[0])}` : t < h[1] ? `Open until ${at(h[1])}` : `Closed at ${at(h[1])}`;
}
