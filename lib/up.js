// When each run and lift was last seen open. The resort's feed only ever shows this moment, so every refresh writes it down.
import { key, LOCAL } from './resort.js';
const up = (s) => +s >= 1 && +s <= 3;
/** `mem.up`: for each run (`r`) and lift (`l`) the last time it was seen open while lifts were turning, in ms, or only a day where no more is known; `from`: the days the two records begin. */
export function seen(mem, runs, feed, now) {
  const today = LOCAL.format(now), days = Object.keys(mem.days ?? {}).sort();
  if (!mem.up) { mem.up = { r: {}, l: {}, from: [days[0] ?? today, today] }; const old = [...days.filter((d) => d < today).reverse(), today]; runs.forEach((r, i) => { const d = old.find((x) => mem.days?.[x]?.o?.[i] === '1'); if (d) mem.up.r[key(r.n)] = d; }); }
  if (feed && Object.values(feed.lifts).some((l) => l.s === 1)) { for (const r of runs) if (up(feed.runs[key(r.n)]?.s)) mem.up.r[key(r.n)] = now; for (const k in feed.lifts) if (feed.lifts[k].s === 1) mem.up.l[k] = now; }
  // rarely closed: open on each of the last two days, and on two of three days before today, nine of ten once there are ten to go by
  const often = (l, has) => l.length >= 2 && l.slice(-2).every(has) && l.filter(has).length >= (l.length < 5 ? 0.66 : l.length < 10 ? 0.8 : 0.9) * l.length, past = days.filter((d) => d < today).map((d) => mem.days[d]), A = past.filter((d) => d.o), B = past.filter((d) => d.l).map((d) => d.l.split(','));
  return { r: runs.map((r) => mem.up.r[key(r.n)] ?? 0), l: { ...mem.up.l }, from: mem.up.from, usual: { r: runs.map((_, i) => (often(A, (d) => d.o[i] === '1') ? 1 : 0)).join(''), l: Object.keys(feed?.lifts ?? mem.up.l).filter((k) => often(B, (d) => d.includes(k))) } };
}
/** A time or a day, as a number that can be compared. */
export const when = (v) => (typeof v === 'string' ? Date.parse(`${v}T19:00:00Z`) : v || 0);
/** Two such records as one: the later sighting counts, and the earlier beginning. */
export function both(a, b) { if (!a || !b) return a ?? b; const o = { r: { ...a.r }, l: { ...a.l }, from: a.from.map((d, i) => (b.from?.[i] < d ? b.from[i] : d)) }; for (const q of ['r', 'l']) for (const k in b[q]) if (when(b[q][k]) > when(o[q][k])) o[q][k] = b[q][k]; return o; }
