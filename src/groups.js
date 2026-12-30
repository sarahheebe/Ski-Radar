// Which places share one badge. Everything here goes by distance on the ground, never by how the view is turned or slid, so a badge does not come and go while the
// mountain moves; only a closer look opens a group, and it never takes a badge away again.
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** Who speaks for a group: a lodge first, then a hotel, then what is usually inside one. */
export const face = (kind) => ['lodge', 'stay', 'eat', 'shop', 'park'].indexOf(kind);

/** The places in the order they get a badge of their own, each with the distance in metres from all before it. The next one is always (about) the farthest from those already
 * there; of several close together the main one (`rank` lowest) speaks for the rest. The distances only ever fall, so for any spacing the ones to show are the first few. */
export function ladder(list, rank = () => 0) {
  if (!list.length) return []; const left = new Set(list), d = new Map(list.map((s) => [s, Infinity])), out = []; let cap = Infinity;
  const busy = (s) => list.reduce((n, q) => n + (far(s, q) < 150), 0), first = list.slice().sort((a, b) => rank(a) - rank(b) || busy(b) - busy(a))[0], take = (s) => { cap = Math.min(cap, d.get(s)); out.push({ s, r: cap }); left.delete(s); for (const q of left) d.set(q, Math.min(d.get(q), far(q, s))); };
  take(first); while (left.size) { let f = null; for (const s of left) if (!f || d.get(s) > d.get(f)) f = s; const R = d.get(f); let pick = f; for (const s of left) if (far(s, f) < R * 0.6 && d.get(s) > R * 0.7 && (rank(s) < rank(pick) || (rank(s) === rank(pick) && pick !== f && d.get(s) > d.get(pick)))) pick = s; take(pick); }
  return out;
}

/** With badges at least `gap` metres apart: which place speaks for each one. A place that has its own badge speaks for itself. */
export function groups(steps, gap) { let n = 0; while (n < steps.length && steps[n].r > gap) n++; n = Math.max(Math.min(1, steps.length), n); const own = steps.slice(0, n).map((q) => q.s), by = new Map(own.map((s) => [s, s])); for (const { s } of steps.slice(n)) by.set(s, own.reduce((a, b) => (far(b, s) < far(a, s) ? b : a))); return { n, by }; }
