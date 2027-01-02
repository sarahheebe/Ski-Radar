// Closed runs and lifts: when each was last open, what most likely keeps it closed, and when it could open again. The resort only says "closed" or "on hold";
// the reasons are read from the wind, the new snow, the snow guns, the lifts that lead there, and the forecast.
import * as ice from './ice.js'; import * as day from './day.js'; import { hourAt } from './brief.js'; import { around, fromTop } from './card.js'; import { when } from '../lib/up.js';
const H = 3600e3, F = (o) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', ...o }), WEEK = F({ weekday: 'long' }), DATE = F({ month: 'long', day: 'numeric' }), mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const TREES = new Set('black-forest kebob peerless son-of-rattler sunset-glade triangle-trees centennial margus dts-trees four-ply guardsman-glade gumby-glade ontario-bowl anchor-trees lady-morgan-bowl x-files zebra-trees lucky-bud yes-you-do'.split(' '));
/** "Today, around 9:40 AM", "Yesterday", "Monday", "December 20"; or since when nobody has seen it open. */
export function lastOpen(v, from, now) {
  if (!v) return ice.dayKey(now) === from ? 'No record before today' : `Not since ${DATE.format(when(from))}, when our records begin`; const t = when(v), k = Math.round((day.midnight(now) + 12 * H - day.midnight(t) - 12 * H) / (24 * H));
  return k <= 0 ? (typeof v === 'string' ? 'Today' : `Today, around ${ice.clock(t, true)}`) : k === 1 ? 'Yesterday' : k < 7 ? WEEK.format(t) : DATE.format(t);
}

/** `u` writes wind and depths of snow. Everything here is about this moment, wherever the timeline stands. */
export function closures({ D, runs, lifts, u, now = Date.now() }) {
  const at = Math.max(0, Math.round((now - D.t0) / H)), N = D.n + (D.later?.base.length ?? 0), hours = []; for (let i = at; i < N; i++) hours.push(hourAt(D, i));
  const top = D.here?.summit?.t != null ? D.here.summit : {} /* a gauge without a temperature has been standing still for hours */, wind = top.w ?? hours[0]?.wind ?? 0, gusts = top.g ?? 0, blows = wind >= 28 || gusts >= 35, h24 = D.snow?.h24 ?? 0, fell = Math.max(h24, D.snow?.h48 ?? 0), more = hours.reduce((a, r) => a + r.snow, 0), dump = h24 >= 6, making = (r) => D.runs?.[r.idx]?.[2] === '1', open = (r) => ice.isOpen(D.status[r.idx]), on = (l) => day.runsNow(D.lifts?.[l.k]), deep = (n) => u.deep(Math.round(n));
  const S = day.span(D.lifts, now), clock = (ice.hourOf(now) + (now % H) / H) % 24, soon = S && now < S.first.t ? 'this morning' : clock < 14 ? 'later today' : 'tomorrow morning', again = soon === 'later today' ? 'later today or tomorrow' : soon;
  /** The first day and hour, while lifts run, that the wind at the top is down for good: by a fifth, and below 25 mph. */
  const calm = (() => { const ok = Math.min(25, wind * 0.8); for (let d = 0; d < 7; d++) { const m = day.dayAt(now, d), day1 = hours.filter((r) => r.t >= Math.max(m + 8 * H, now + 0.5 * H) && r.t <= m + 15 * H), i = day1.findIndex((r, k) => mean(day1.slice(k).map((q) => q.wind)) <= ok && r.wind <= ok); if (i >= 0) return { d, t: day1[i].t, early: day1[i].t <= m + 9.5 * H }; } return null; })();
  const windy = `${gusts >= 35 ? `Gusts reach ${u.wind(gusts)}` : `It blows ${u.wind(wind)}`} at the summit`, easing = () => (calm?.d !== 0 && wind < 38 && soon !== 'tomorrow morning' ? `Possibly ${soon}, during a lull.${calm ? ` The wind should ease for good ${calm.d === 1 ? 'tomorrow' : `on ${WEEK.format(calm.t)}`}.` : ''}` : !calm ? 'Not soon. The wind stays strong all week.' : calm.d === 0 ? `Possibly today around ${ice.clock(calm.t)}, when the wind should ease.` : calm.d === 1 ? `Possibly tomorrow${calm.early ? ' morning' : ` around ${ice.clock(calm.t)}`}, when the wind should ease.` : `Possibly ${WEEK.format(calm.t)}, when the wind should ease.`);
  /** How long something that waits for snow may still wait. */
  const build = (need, guns) => { const has = (0.7 * fell + more) / (guns ? need - 6 : need), next = more >= 1 ? `about ${deep(more)} more is in the forecast for the week` : 'almost no new snow is in the forecast'; return has >= 1 ? `Possibly within days. ${fell >= 4 ? `${deep(fell)} fell in the last ${fell > h24 ? 'two days' : 'day'}, and ${next}.` : `${next[0].toUpperCase()}${next.slice(1)}.`}` : has >= 0.45 ? `Possibly in a week or two. ${next[0].toUpperCase()}${next.slice(1)}${guns ? ', and crews are adding to it' : ''}.` : `Probably not this week. ${next[0].toUpperCase()}${next.slice(1)}.`; };
  const lately = (v) => !!v && now - when(v) < 4.5 * 24 * H;

  /** One lift: {last, why, next, tag, first} or null while it runs or is due to. `first`: it was never seen open. */
  function lift(l) {
    const x = D.lifts?.[l.k]; if (!x || on(l)) return null; const v = D.up?.l?.[l.k], h = day.hoursOn(x, now), o = { last: D.up ? lastOpen(v, D.up.from[1], now) : null, held: x.s === 4, first: !v && x.s !== 4 }, tops = fromTop(l, runs), up = tops.filter(open).length, guns = tops.filter(making).length, base = D.snow?.base;
    if (x.s === 4 && h && now >= h[1]) return { ...o, held: false, why: 'The lifts are done for the day.', next: `Tomorrow at ${day.at(h[0])}, if conditions allow.`, tag: 'done for the day' };
    if ((x.s === 4 || lately(v)) && blows) return { ...o, why: `Likely wind. ${windy}${dump ? `, and ${deep(h24)} of new snow has to be cleared` : ''}.`, next: easing(), tag: 'likely wind' };
    if ((x.s === 4 || lately(v)) && dump) return { ...o, why: `Likely new snow. ${deep(h24)} fell in the last day, so crews have to clear it and check the slopes below.`, next: `Possibly ${again}, once that is done.`, tag: 'likely new snow' };
    if (x.s === 4) return { ...o, why: 'Likely a mechanical or safety check. Neither wind nor new snow explains it.', next: `Possibly ${again}.`, tag: 'likely a check' };
    if (lately(v)) return { ...o, why: 'The resort gives no reason, and the weather doesn’t explain it.', next: `Possibly ${soon === 'later today' ? 'tomorrow morning' : soon}.`, tag: '' };
    if (up) return { ...o, why: `The resort gives no reason. ${up} of the ${tops.length} runs from its top ${up === 1 ? 'is' : 'are'} open and can be reached from other lifts.`, next: build(24, guns > 0), tag: '' };
    return { ...o, why: `Likely too little snow on the runs below it${tops.length ? `. ${tops.length === 1 ? 'The one run from its top isn’t' : `None of the ${tops.length} runs from its top are`} open yet${guns ? `, and crews are still making snow on ${guns === 1 ? 'one' : guns} of them` : ''}` : ''}${!guns && base ? `. The resort measures ${deep(base)} on the ground` : ''}.`, next: build(24, guns > 0), tag: 'likely needs snow' };
  }
  /** What has to run first for anyone to get to the top of a run: the lifts in the way, or null where some open way leads there. */
  const ways = new Map(), near = (r) => { let w = ways.get(r); if (!w) ways.set(r, (w = around(r, runs, lifts))); return w; };
  function blocked(r, seen = new Set()) { if (seen.has(r)) return new Set(); seen.add(r); const w = near(r); if (w.up.some(on) || w.from.some(open)) return null; const s = new Set(w.up); for (const q of w.from) { const b = blocked(q, seen); if (!b) return null; for (const l of b) s.add(l); } return s; }
  /** One run, the same way; null while it is open. */
  function run(r) {
    if (open(r)) return null; const v = D.up?.r?.[r.idx], held = D.status[r.idx] === 4, o = { last: D.up ? lastOpen(v, D.up.from[0], now) : null, held, first: !v && !held }, kind = TREES.has(r.id) ? 'trees' : r.diff >= 3 ? 'steep' : 'slope', b = blocked(r), l = b?.size ? [...b].sort((p, q) => Number(near(r).up.includes(q)) - Number(near(r).up.includes(p)))[0] : null, why = l && lift(l);
    if (why && (b.size === 1 || near(r).up.includes(l))) return { ...o, lift: l, why: `${l.n}, the lift that leads to it, is ${why.held ? 'on hold' : 'closed'}. ${why.why}`, next: why.next, tag: why.held ? 'lift on hold' : 'lift closed' };
    if (making(r)) return { ...o, why: lately(v) ? 'Crews are making snow on it.' : `Crews are still making snow on it, so it likely isn’t covered well enough yet.`, next: lately(v) ? `Possibly ${again}, once the snow guns are off.` : build(22, true), tag: 'making snow' };
    if (held || lately(v)) {
      if (dump) return { ...o, why: kind === 'slope' ? `Likely new snow. ${deep(h24)} fell in the last day, and crews have to check ${D.runs?.[r.idx]?.[1] > 0 ? 'it' : 'and groom it'} first.` : `Likely avalanche work. ${deep(h24)} of new snow fell in the last day, and patrol has to clear steep ground first.`, next: `Possibly ${again}, once ${kind === 'slope' ? 'crews' : 'patrol'} ${kind === 'slope' ? 'are' : 'is'} done.`, tag: kind === 'slope' ? 'likely new snow' : 'likely patrol work' };
      if (blows && r.top > 2640) return { ...o, why: `Likely wind. ${windy}, which strips snow off open ground.`, next: easing(), tag: 'likely wind' };
      return { ...o, why: 'The resort gives no reason. It may be resting the run or repairing the snow on it.', next: `Possibly ${soon === 'this morning' ? soon : 'tomorrow morning'}. The list changes before the first lift.`, tag: '' };
    }
    const base = D.snow?.base ? ` The resort measures ${deep(D.snow.base)} on the ground.` : '';
    return { ...o, why: kind === 'trees' ? `Likely too little snow to cover stumps and logs between the trees.${base}` : kind === 'steep' ? `Likely too little snow to cover rocks on steep ground.${base}` : `Likely too little snow on it yet.${base}`, next: build(kind === 'slope' ? 22 : kind === 'steep' ? 34 : 40, false), tag: 'likely needs snow' };
  }
  /** What is closed today though it is nearly always open: lifts that were to run but are on hold, and whatever was open day after day so far. Those with one reason stand together. */
  function rare() {
    const U = D.up?.usual, by = new Map(), them = (t) => t.replace(/\b(check|groom|snow on) it\b/g, '$1 them').replace('resting the run ', 'resting the runs ').replace('so it likely isn’t', 'so they likely aren’t'), add = (name, x, ref) => { if (!x || x.tag === 'done for the day') return; const k = `${ref.l ? 'lift' : 'run'}|${x.held}|${x.lift ? 'by its lift' : x.why}`; if (!by.has(k)) by.set(k, { ...x, names: [] }); by.get(k).names.push({ name, ...ref }); };
    for (const l of lifts) if (D.lifts?.[l.k]?.s === 4 || U?.l.includes(l.k)) add(l.n, lift(l), { l: l.k }); for (const r of runs) if (U?.r[r.idx] === '1') add(r.name, run(r), { r: r.idx }); return [...by.values()].map((x) => (x.names.length > 1 && x.names[0].r != null ? { ...x, why: them(x.why) } : x));
  }
  return { run, lift, rare };
}
