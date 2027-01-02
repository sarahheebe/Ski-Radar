// One refresh: gather, simulate every stretch of every run, and pack the answer small enough to send to a phone.
import { buildWeather, STATIONS } from './model/weather.js';
import { simulate, unpack, STATE } from './model/ice.js';
import * as src from './sources.js';
import { crowd } from './traffic.js';
import { seen as opened } from './up.js';

const H = 3600e3, D = 24 * H, BACK = 12, AHEAD = 48;
export const HOURS = BACK + AHEAD + 1, MODEL = 13;
const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
const told = new Map(); export function mountainTime(ms) { let t = told.get(ms); if (!t) { const p = Object.fromEntries(local.formatToParts(ms).map((x) => [x.type, x.value])); t = { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour }; if (told.size > 5000) told.clear(); told.set(ms, t); } return t; }
export const step18 = (p) => Math.max(0, Math.min(17, Math.round(p * 17)));
const settle = async (o) => { const k = Object.keys(o), r = await Promise.allSettled(Object.values(o)); return Object.fromEntries(k.map((q, i) => [q, r[i].status === 'fulfilled' ? r[i].value : (console.warn(q, String(r[i].reason?.message ?? r[i].reason)), null)])); };
/** Silver Lake, halfway up: east, south (m), and height (m). */
const SILVER = [2215, 2488, 2469];
const BUSY = [0.9, 1.3, 1.3, 1.1, 1.2, 1.1, 0.8, 0.4];

/** Remembers each day's grooming, snowmaking and openings: the feed only ever shows today. */
export function remember(mem, runs, feed, now) {
  const { day, hour } = mountainTime(now); mem.days ??= {};
  if (feed) {
    const blank = () => ({ g: '', o: '', m: '' }), d = (mem.days[day] ??= blank()), f = runs.map((r) => feed.runs[src.key(r.n)]), old = (k, i) => d[k][i] ?? '0', to = (mem.days[src.morning(feed, now)] ??= blank());
    if (feed.report) { if (!(to.said > feed.report)) { to.g = f.map((x) => x?.g ?? 0).join(''); to.said = feed.report; } } else to.g = f.map((x, i) => Math.max(x?.g ?? 0, +(to.g[i] ?? 0))).join('');   // the last report about a morning counts
    d.o = f.map((x, i) => Math.max(x && x.s && x.s < 4 ? 1 : 0, +old('o', i))).join(''); d.m = f.map((x, i) => Math.max(x?.m ?? 0, +old('m', i))).join(''); d.l = [...new Set([...(d.l ? d.l.split(',') : []), ...Object.keys(feed.lifts).filter((k) => feed.lifts[k].s === 1)])].join(',');
    mem.wx ??= {}; for (const p of ['base', 'mid', 'summit']) { const v = feed.wx[p]?.t; if (v == null) continue; const w = (mem.wx[p] ??= { v: null, at: 0 }); if (w.v !== v) { w.v = v; w.at = now; } w.seen = now; }
  }
  for (const k of Object.keys(mem.days).sort().slice(0, -24)) delete mem.days[k];
  return { day, hour };
}

/** Keeps eight days of hourly readings from the stations on the mountain; later reports for an hour replace earlier ones. */
export function note(mem, got, now) {
  mem.seen ??= {}; for (const id in got) { const m = new Map((mem.seen[id] ?? []).map((x) => [x[0], x])); for (const x of got[id]) m.set(x[0], x); mem.seen[id] = [...m.values()].filter((x) => x[0] > now - 8 * D).sort((a, b) => a[0] - b[0]); }
  return mem.seen;
}

export function careOf(r, idx, mem, wx, feed) {
  const natural = r.t || r.m || r.x || r.d >= 3, tags = wx.t.map((v) => mountainTime(v - 1)), openNow = feed ? !!feed.runs[src.key(r.n)]?.s : true, days = mem.days ?? {}, next = {}; let p = null;
  for (const t of tags) { if (p && p !== t.day) next[p] = t.day; p = t.day; }
  const get = (day, k, d) => { const v = days[day]?.[k]?.[idx]; return v === undefined ? d : +v; }, today = tags[wx.iNow].day, recent = tags[Math.max(0, wx.iNow - 72)].day, usual = natural ? 0 : get(today, 'g', 0);   // nights nobody wrote down: grooming repeats. This season, 9 in 10 runs groomed one night were groomed the night before, and 1 in 20 of the rest
  return (i) => {
    const { day, hour } = tags[i], open = get(day, 'o', openNow ? 1 : 0), g = get(day, 'g', open ? usual : 0), g2 = next[day] ? get(next[day], 'g', open ? usual : 0) : 0;
    return { groom: (g === 2 && hour === 3) || (g2 === 1 && hour === 20) ? 1 : 0, make: get(day, 'm', day > recent ? (feed?.runs[src.key(r.n)]?.m ?? 0) : 0) && (hour >= 18 || hour < 8) ? 1.2 : 0, ski: open && hour >= 9 && hour < 17 ? BUSY[hour - 9] * (natural ? 0.6 : 1) : 0, pack: !natural };
  };
}

/** How busy a stretch is on the day of each hour, from what was open and groomed that day; days nobody wrote down go by today. */
const TIMES = [9, 15], pct = (v) => String.fromCharCode(35 + Math.round(90 * Math.max(0, Math.min(1, v))));
/** One line for every day this run has seen: ice and slush of every run at 9 AM and at 3 PM (a run is as icy as the middle between its average and its worst stretch),
 *  the coldest and the warmest hour while the lifts run at the foot and at the top, the strongest wind (mph), and the new snow of the 24 hours before 9 AM (mm of water); `c`, `r`, `q`: how cloudy it was (%), and in how many of the nine hours it rained low down and snowed high up.
 *  A day is written again until it is over, and then stays. `first`: the hour the simulated arrays begin with. */
function log(mem, runs, sims, wx, first, feed) {
  const log = (mem.log ??= {}), days = {}, spot = {}, at = (id) => { const [x, y, z] = STATIONS[id], c = wx.reach(x, y, z); return (i) => Math.round(wx.spot(z, 0, 0.3, spot, i, c).ta * 1.8 + 32); }, foot = at('DVE'), top = at('MBY');
  for (let i = first; i < wx.n; i++) { const m = mountainTime(wx.t[i]); (days[m.day] ??= {})[m.hour] = i; }
  for (const d in days) {
    const h = days[d], hrs = []; for (let k = 8; k <= 16; k++) if (h[k] != null) hrs.push(h[k]); if (hrs.length < 9 || h[9] == null || h[15] == null || wx.t[h[8]] > wx.t[wx.iNow] || h[15] - first >= sims[0].ice.length) continue;
    const line = (key, i) => runs.map((r) => { let a = 0, b = 0; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) { const v = sims[k][key][i - first]; a += v; if (v > b) b = v; } return pct((a / r.z[1] + b) / 2); }).join(''), T = hrs.map(foot), U = hrs.map(top); let sn = 0; for (let k = 0; k < 24; k++) if (h[9] - k >= 0) sn += wx.spot(2700, 0, 0.3, spot, h[9] - k).snow;
    log[d] = { i: TIMES.map((q) => line('ice', h[q])), s: TIMES.map((q) => line('slush', h[q])), t: [Math.min(...T), Math.max(...T), Math.min(...U), Math.max(...U)], w: Math.round(Math.max(...hrs.map((i) => wx.wind(i))) * 2.237), sn: +sn.toFixed(1), c: Math.round((100 * hrs.reduce((q, i) => q + wx.cloud[i], 0)) / hrs.length), r: hrs.filter((i) => wx.spot(2300, 0, 0.3, spot, i).rain >= 0.15).length, q: hrs.filter((i) => wx.spot(2700, 0, 0.3, spot, i).snow >= 0.15).length, o: mem.days?.[d]?.o ? [...mem.days[d].o].filter((x) => x === '1').length : null, g: mem.days?.[d]?.g ? [...mem.days[d].g].filter((x) => +x > 0).length : null };
  }
  for (const d of Object.keys(log).sort().slice(0, -10)) delete log[d];
}
function busyOf(traffic, runs, mem, wx, feed) {
  const tags = wx.t.map((v) => mountainTime(v - 1).day), known = new Map(), on = (k) => !feed || !!feed.lifts[k]?.s, now_ = runs.map((r) => { const s = feed?.runs[src.key(r.n)]?.s; return feed ? (s && s < 4 ? '1' : '0') : '1'; }).join(''), was = mem.days?.[tags[wx.iNow]];
  const of = (day) => { const d = mem.days?.[day] ?? was, o = d?.o || now_, g = d?.g || was?.g || '', c = crowd(day), id = `${o}|${g}|${c}`; let f = known.get(id); if (!f) { f = traffic({ open: (i) => o[i] !== '0', groomed: (i) => (g ? +g[i] > 0 : runs[i].d < 2 && !runs[i].t && !runs[i].m && !runs[i].x), on, crowd: c }); known.set(id, f); } return f; };
  const by = new Map(); return (i, k) => { let f = by.get(tags[i]); if (!f) by.set(tags[i], (f = of(tags[i]))); return f[k]; };
}

/** What is melting the snow: Z it is already freezing again, B rain, T the sun, H warm air; W when it is soaked four inches down. */
const spare = {}; function melting(z, s, i, wx) {
  const j = i + wx.keep, before = (n, f) => { let m = 0; for (let k = 0; k < n && i - k >= 0; k++) m = Math.max(m, f(k)); return m; };
  if (s.ts[i] < -1 && (i === 0 || s.slush[i] <= s.slush[i - 1])) return 'Z';
  if (before(6, (k) => wx.spot(z.z, 0, 0.3, spare, j - k).rain) > 0.5) return 'B';
  if (s.slush[i] >= 0.7) return 'W';
  return before(3, (k) => s.sun[i - k]) > 0.3 ? 'T' : 'H';
}
/** Why it is like that: one code per run and hour, turned into words on the page. */
function why(r, z, s, i, wx) {
  const c = s.cls[i], th = s.thaw[i];
  if (s.slush[i] >= 0.15 && s.slush[i] > s.ice[i]) return melting(z, s, i, wx);
  if (c === 3 || (c === 2 && s.bond[i] > 0.25)) return th < 40 ? 'R' : s.made[i] < 72 ? 'M' : 'O';
  if (c === 0) return 'P';
  if (s.wet[i] > 0.012) return 'S';
  if (c === 2) return s.made[i] < 72 ? 'M' : 'F';
  return s.fresh[i] > 3 ? 'N' : 'D';
}

/** `store` keeps small things between refreshes: {get(key), set(key, value, seconds)}; without `set` nothing is put away. `traffic` says how busy every stretch is (lib/traffic.js); without it all runs are taken to be equally busy. `feed` is what the resort said (lib/resort.js), if it was asked already. */
export async function refresh({ zones, runs, mem, store, traffic = null, feed = null, now = Date.now(), past = false }) {
  // The snow is followed from the start of the season, because an old crust can come back to the surface weeks later. Once a day the
  // state of every stretch is put away, so that a refresh only has to redo the last day or two.
  const t0 = Math.floor(now / H) * H - BACK * H, cp = Math.floor((now - 30 * H) / D) * D + 11 * H, ck = `state:${MODEL}`, y = new Date(now - 200 * D).getUTCFullYear(), season = Math.ceil((now - Date.UTC(y, 10, 1)) / D);
  let saved = null, sAt = 0; try { const s = past ? null : await store?.get(ck); if (s?.z && s.cp <= cp && cp - s.cp < 8 * D) { let f = s.z; if (typeof f === 'string') { const b = Buffer.from(f, 'base64'); f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); } if (f.length === zones.length * STATE) { saved = f; sAt = s.cp; } } } catch (e) { console.warn('state', e.message); }
  const span = saved ? Math.ceil((now - sAt) / D) + 5 : Math.max(10, Math.min(62, season)),   /* the thermometers' and the snow gauge's corrections look back over five and a half days */
    S = await settle({ feed: feed ?? src.resort(), hrrr: src.forecast(span), ecmwf: src.european(span), nbm: src.blend(span), goes: src.satellite(span, now), station: src.snowStation(span, now), mountain: src.mountain((id) => { const l = mem.seen?.[id]; return l?.length ? l[l.length - 1][0] - 2 * H : 0; }, now) });
  if (!S.hrrr) throw new Error('no forecast'); const news = S.feed;
  if (S.feed) { const L = Object.values(S.feed.lifts), busy = L.some((l) => l.s === 1), ks = runs.map((r) => src.key(r.n)), now_ = ks.map((k) => S.feed.runs[k]?.s ?? 0), count = (a) => a.filter((v) => +v > 0 && +v < 4).length;
    if (busy) mem.last = { at: now, s: now_.join('') }; else if (mem.last && now - mem.last.at < 20 * H && L.some((l) => l.s === 2) && count(now_) < 0.5 * count([...mem.last.s])) ks.forEach((k, i) => { if (S.feed.runs[k]) S.feed.runs[k].s = +mem.last.s[i]; }); }   // overnight, runs switched off for the night count as they did during the day
  if (news) mem.feed = { at: now, f: news }; else if (mem.feed && now - mem.feed.at < 40 * H) S.feed = mem.feed.f;   // when the resort is silent, what it said last still stands
  const up = opened(mem, runs, news, now), at = remember(mem, runs, news, now), read = {}; for (const p of ['base', 'mid', 'summit']) { const w = mem.wx?.[p]; if (S.feed && w && w.v != null && now - w.at < 5 * H) read[p] = (w.v - 32) / 1.8; }
  let seen = note(mem, S.mountain ?? {}, now);
  // starting the season over, or in its first week: add what the stations measured before this page began to listen
  if (!saved || Object.values(seen).some((l) => l[0]?.[0] > now - 5 * D)) try {
    const E = await import('./data/early.js'); if (!saved || now - E.LAST < 8 * D) { seen = Object.fromEntries([...new Set([...E.ids, ...Object.keys(seen)])].map((id) => { const l = seen[id] ?? [], first = l[0]?.[0] ?? Infinity; return [id, [...E.early(id).filter((x) => x[0] < first), ...l]]; })); note(mem, seen, now); }
  } catch (e) { console.warn('early', e.message); }
  const wx = buildWeather({ seen, hrrr: S.hrrr, ecmwf: S.ecmwf, nbm: S.nbm, goes: S.goes, station: S.station?.temp, precip: S.station?.precip, now, readings: Object.keys(read).length ? read : null });
  const iCp = wx.t.indexOf(cp), keep = wx.t.indexOf(t0), to = Math.min(wx.n, keep + HOURS);
  if (keep < 0) throw new Error('forecast does not cover today');
  const iS = saved ? wx.t.indexOf(sAt) : -1; if (iS < 0) saved = null; const from = saved ? iS + 1 : 0, renew = iCp >= from, fresh = renew ? new Float32Array(zones.length * STATE) : null, sims = new Array(zones.length), cares = runs.map((r, i) => careOf(r, i, mem, wx, S.feed)), busy = traffic ? busyOf(traffic, runs, mem, wx, S.feed) : null;
  // the days before are looked at as well, as far back as this run goes, for the log; then only the hours that are shown stay
  const early = Math.max(from, wx.iNow - 8 * 24, 0), lead = keep - Math.min(keep, early);
  zones.forEach((z, k) => { const c0 = cares[z.r], s = simulate(z, wx, busy ? (i) => { const c = c0(i); if (c.ski) c.ski *= busy(i, k) / (c.pack ? 1 : 0.6); return c; } : c0, { from, to, keep: keep - lead, start: saved ? unpack(saved.subarray(k * STATE, (k + 1) * STATE)) : null, saveAt: renew ? iCp : -1 }); if (fresh && s.saved) fresh.set(s.saved, k * STATE); sims[k] = s; });
  log(mem, runs, sims, wx, keep - lead, S.feed); if (lead) for (const s of sims) for (const k in s) if (ArrayBuffer.isView(s[k]) && k !== 'saved') s[k] = s[k].subarray(lead);
  if (fresh && store?.set) try { await store.set(ck, { cp, z: Buffer.from(fresh.buffer).toString('base64') }, 9 * 86400); } catch (e) { console.warn('state', e.message); }

  // ---- pack: one character per stretch and hour holds the ice level (18 steps from none to solid ice) and the kind of snow (5)
  // and two more the exact ice and slush, in 91 steps each (the first is still sent for pages opened before there were percentages)
  const n = to - keep; let ice = '', iceP = '', slushP = ''; wx.keep = keep; const fine = (v) => String.fromCharCode(35 + Math.round(90 * Math.max(0, Math.min(1, v))));
  for (const s of sims) for (let i = 0; i < n; i++) { ice += String.fromCharCode(35 + step18(s.ice[i]) * 5 + s.cls[i]); iceP += fine(s.ice[i]); slushP += fine(s.slush[i]); }
  const reason = runs.map((r) => { let o = ''; for (let i = 0; i < n; i++) { let b = r.z[0], w = b; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) { if (sims[k].ice[i] > sims[b].ice[i]) b = k; if (sims[k].slush[i] > sims[w].slush[i]) w = k; } if (sims[w].slush[i] > Math.max(0.15, sims[b].ice[i])) b = w; o += why(r, zones[b], sims[b], i, wx); } return o; });
  // per run and hour: how warm the snow itself is (F), how much untouched new snow lies on it, and how much of it is in the sun
  const spot = {}, mean = (r, i, f) => { let a = 0; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) a += f(sims[k], i); return a / r.z[1]; }, code = (v, top) => String.fromCharCode(35 + Math.max(0, Math.min(top, Math.round(v)))), each = (f) => runs.map((r) => { let o = ''; for (let i = 0; i < n; i++) o += f(r, i); return o; });
  const skin = each((r, i) => code(mean(r, i, (s, j) => s.ts[j]) * 1.8 + 32 + 40, 80)), loose = each((r, i) => code(mean(r, i, (s, j) => s.fresh[j]) * 1.5, 80)), sunny = each((r, i) => code(mean(r, i, (s, j) => s.sun[j]) * 9, 9));
  /** Nights since a run was last groomed, as far as anyone wrote it down: 0 is last night, 9 is nine or more, ? is not known. */
  const since = runs.map((r, i) => { for (let k = 0; k < 9; k++) { const d = mem.days?.[mountainTime(now - k * D).day]; if (!d?.g) { if (k) return '?'; continue; } if (+d.g[i] > 0) return String(k); } return '9'; });
  // air on every run, and at the two places the resort's own thermometers stand: the foot of Burns and the top of Bald Mountain
  const mid = runs.map((r) => { const z = zones[r.z[0] + (r.z[1] >> 1)], east = Math.max(0, Math.min(1, (z.x - 3300) / 1800)); return [z.z, east, wx.reach(z.x, z.y, z.z)]; }), warm = each((r, i) => ((m) => code(wx.spot(m[0], m[1], 0.3, spot, keep + i, m[2]).ta * 1.8 + 32 + 40, 88))(mid[runs.indexOf(r)]));
  // the weather reaches further than the snow does: a week from now
  // and back to midnight, so that the day is whole in the evening too
  const far = Math.min(wx.n - keep, BACK + 7 * 24 + 1), a0 = mountainTime(t0), dawn = a0.day === at.day ? Math.min(a0.hour, keep) : 0, row = (say) => Array.from({ length: dawn + Math.max(n, far) }, (_, j) => say(keep - dawn + j));
  const temps = ([x, y, z]) => { const c = wx.reach(x, y, z); return row((i) => Math.round(wx.spot(z, 0, 0.3, spot, i, c).ta * 1.8 + 32)); }, f = S.feed;
  // the wind on the summit: match the resort's own gauge now, and let that fade over the next hours
  const ahead = f && src.morning(f, now) > at.day ? mem.days[at.day]?.g ?? '' : null;   // late in the evening the resort lists what it will groom tonight; the page still shows what was groomed for today
  const said = f?.wx.summit?.w, now1 = wx.wind(wx.iNow) * 2.237, k0 = said > 4 && now1 > 3 && now - (mem.wx?.summit?.at ?? 0) < 5 * H ? Math.max(0.55, Math.min(1.6, said / now1)) : 1, blow = (i, f = wx.wind) => Math.round(f(i) * 2.237 * (1 + (k0 - 1) * Math.exp(-Math.abs(i - wx.iNow) / 6)));
  const peak = STATIONS.MBY, high = wx.reach(...peak);
  const air = { base: temps(STATIONS.DVE), mid: temps(SILVER), top: temps(peak), rh: row((i) => Math.round(wx.spot(peak[2], 0, 0.3, spot, i, high).rh)), wind: row((i) => blow(i)), gust: row((i) => blow(i, wx.gusts)), dir: row((i) => Math.round(wx.windDir(i) || 0) % 360), cloud: row((i) => Math.round(wx.cloud[i] * 100)), snow: row((i) => +wx.spot(2700, 0, 0.3, spot, i).snow.toFixed(1)), rain: row((i) => +wx.spot(2300, 0, 0.3, spot, i).rain.toFixed(1)) }, part = (a, b) => Object.fromEntries(Object.entries(air).map(([k, v]) => [k, v.slice(dawn + a, dawn + b)]));
  return {
    v: MODEL, at: now, t0, n, now: BACK, ice, iceP, slushP, why: reason, skin, warm, loose, sunny, since: since.join(''), up, busy: busy ? runs.map((r) => { let a = 0; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) a += busy(wx.iNow, k); a /= r.z[1]; return a < 0.55 ? 0 : a < 1.1 ? 1 : 2; }).join('') : null,
    runs: f ? runs.map((r, i) => { const x = f.runs[src.key(r.n)]; return x ? `${x.s}${ahead ? ahead[i] ?? 0 : x.g}${x.m}${x.c ? 1 : ''}` : '000'; }) : null,
    lifts: f ? f.lifts : null, snow: f ? f.snow : null, here: f ? Object.fromEntries(Object.entries(f.wx).map(([k, v]) => [k, v && now - (mem.wx?.[k]?.at ?? now) < 5 * H ? v : v ? { ...v, t: null } : null])) : null,
    wx: part(0, n), later: far > n ? part(n, far) : null, early: dawn ? part(-dawn, 0) : null,
    log: Object.fromEntries(Object.entries(mem.log ?? {}).filter(([d]) => d <= at.day).sort().slice(-8)),
    told: f ? mem.feed.at : null, ok: { resort: !!news, satellite: !!S.goes, europe: !!S.ecmwf, blend: !!S.nbm, station: wx.station, stations: wx.stations, resumed: !!saved, days: Math.round((wx.t[keep] - (saved ? sAt : wx.t[0])) / D) }, day: at.day,
  };
}
