// What Deer Valley says is open, groomed and running, from its public status feed. Read by every refresh, and by the page itself, which
// asks again every few minutes, so that openings never have to wait for the next estimate of the ice.
export const FEED = 'https://mtnpowder.com/feed?resortId=49';
/** The address as a page asks for it. The resort's server hands everybody one stored copy for a while, and a copy made for a program lacks the line that lets
 *  a page read it. Pages that ask with the time, to five minutes, share a copy of their own. `again` counts the tries. */
export const paged = (again = 0) => `${FEED}&t=${Math.floor(Date.now() / 3e5)}${again ? `-${again}` : ''}`;
export const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const yes = (v) => /^(yes|true|1)$/i.test(String(v ?? ''));
const n = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const minutes = (s) => { const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])/i.exec(String(s ?? '')); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +(m[2] ?? 0) : null; };
/** Opening and closing times in minutes after midnight, Sunday first; one pair when every day is the same. */
export function hoursOf(h) { if (!h) return null; const w = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => { const a = minutes(h[d]?.Open), b = minutes(h[d]?.Close); return a != null && b != null && b > a ? [a, b] : null; }); return w.every((x) => !x) ? null : w.every((x) => String(x) === String(w[0])) ? [w[0]] : w; }
/** The feed, cut down to what counts. */
export function read(d) {
  const out = { runs: {}, lifts: {}, wx: {}, snow: {}, at: null };
  for (const a of list(d.MountainAreas ?? d.GroomingAreas)) {
    for (const t of list(a.Trails)) {
      const s = String(t.StatusEnglish ?? t.Status ?? '').toLowerCase().replace(/_/g, ' '), g = String(t.Grooming ?? t.GroomingStatus ?? '');
      out.runs[key(t.Name)] = { s: /open|groomer|sched|expect/.test(s) ? (/lower/.test(s) ? 2 : /upper/.test(s) ? 3 : 1) : /hold|delay|pending/.test(s) ? 4 : 0, g: /first/i.test(g) ? 1 : /second|yes/i.test(g) ? 2 : 0, m: yes(t.SnowMaking) ? 1 : 0, c: /choice/.test(s) ? 1 : 0 };   /* c: the groomers' own pick of the day */
    }
    for (const l of list(a.Lifts)) { const s = String(l.StatusEnglish ?? l.Status ?? '').toLowerCase().replace(/_/g, ' '); out.lifts[key(l.Name)] = { n: l.Name, s: /open|running/.test(s) ? 1 : /sched|expect/.test(s) ? 2 : /hold|delay|mechanical|wind/.test(s) ? 4 : 0, h: hoursOf(l.Hours) }; }
  }
  const c = d.CurrentConditions ?? {}, place = (x) => (x ? { t: n(x.TemperatureF), w: n(x.WindStrengthMph), g: n(x.WindGustsMph), d: x.WindDirection ?? null } : null);
  out.wx = { base: place(c.Base), mid: place(c.MidMountain), summit: place(c.Summit) };
  const s = d.SnowReport ?? {}, b = s.BaseArea ?? {}, m = s.MidMountainArea ?? {}, u = s.SummitArea ?? {}, first = (k) => n(m[k]) ?? n(b[k]) ?? n(u[k]);
  out.snow = { h24: first('Last24HoursIn'), h48: first('Last48HoursIn'), d7: first('Last7DaysIn'), base: first('BaseIn'), season: n(s.SeasonTotalIn), words: s.PrimaryConditions ?? m.PrimaryConditions ?? null };
  out.at = d.LastUpdate ?? s.LastUpdate ?? null; out.report = Date.parse(s.LastUpdate ?? '') || null;
  return out;
}

export const LOCAL = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }), CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', hourCycle: 'h23' });
/** The morning a grooming report is about. The resort puts out its plan for the night late in the evening, and a last word before the lifts open. */
export const morning = (f, now = Date.now()) => { const t = f.report ?? now; return LOCAL.format(f.report && +CLOCK.format(t) >= 17 ? t + 12 * 3600e3 : t); };
const up = (s) => +s >= 1 && +s <= 3;
/**
 * An answer (`D`) with what the resort says now. Overnight, when it has switched its runs off, they count as they did during the day.
 * `names`: the runs in order. Returns only what changes.
 */
export function fresher(D, f, names, now = Date.now()) {
  const x = names.map((q) => f.runs[key(q)]), busy = Object.values(f.lifts).some((l) => l.s === 1), n = x.filter((q) => q && up(q.s)).length, had = (D.runs ?? []).filter((q) => up(q[0])).length, night = !busy && n < 0.5 * had, turned = !!D.day && LOCAL.format(now) !== D.day, ahead = morning(f, now) > LOCAL.format(now);   // ahead: the grooming listed is still to come
  const runs = night ? D.runs : x.map((q, i) => (q ? `${q.s}${ahead && D.runs ? D.runs[i][1] : q.g}${q.m}${q.c ? 1 : ''}` : D.runs?.[i] ?? '000')), here = { ...D.here };
  // a reading that differs from the one in the answer has come in since; one that does not may have been standing still for hours
  for (const p of ['base', 'mid', 'summit']) { const a = f.wx[p], b = D.here?.[p]; if (a?.t != null && (!b || (b.t != null && (b.t !== a.t || b.w !== a.w || (a.g != null && b.g != null && a.g !== b.g))))) here[p] = a; }
  const since = D.since && !night && !ahead ? [...D.since].map((v, i) => (x[i]?.g ? '0' : v === '?' ? v : String(Math.min(9, Math.max(1, +v + (turned ? 1 : 0)))))).join('') : D.since;
  const was = D.up && busy ? { ...D.up, r: D.up.r.map((v, i) => (x[i] && up(x[i].s) ? now : v)), l: { ...D.up.l, ...Object.fromEntries(Object.entries(f.lifts).filter(([, l]) => l.s === 1).map(([k]) => [k, now])) } } : D.up;   // last seen open: see lib/up.js
  return { runs, lifts: f.lifts, snow: f.snow, here, since, up: was };
}
