// The week ahead for the Weather section: the hours put in one row, what each day is like in a few words, and the handful of facts that decide a ski day.
import * as ice from './ice.js'; import * as day from './day.js'; import { chill, hourAt, likely } from './brief.js'; import { sunAt, moonAt, riseSet } from '../lib/model/sun.js';
const H = 3600e3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0), sum = (a) => a.reduce((s, v) => s + v, 0), cap = (t) => t[0].toUpperCase() + t.slice(1), low = (t) => t[0].toLowerCase() + t.slice(1);
const NAME = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'long' }), BRIEF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'short' });
/** Heights of the three thermometers, in metres: Snow Park, Silver Lake, and the top of Bald Mountain. */
export const BASE = 2235, MID = 2469, TOP = 2849;
/** How much of the summit's wind usually reaches the middle and the base (from two winters of the resort's own readings). */
const SHELTER = { base: 0.14, mid: 0.28 };

/** Seven days from last midnight on, hour by hour, tied to what the thermometers and the wind gauge say right now. */
export function week(D, now = Date.now()) {
  const from = day.midnight(now), first = Math.ceil((now - 7 * H) / H) * H, marks = Array.from({ length: 8 }, (_, k) => day.dayAt(now, k)), E = D.early, back = E?.base.length ?? 0, all = [];
  const row = (h) => { const i = Math.round((h - D.t0) / H); if (i < 0) { const k = back + i, W = E; if (!W || k < 0) return null; return { t: h, base: W.base[k], top: W.top[k], mid: W.mid?.[k], wind: W.wind[k], gust: W.gust?.[k] ?? null, dir: W.dir[k], cloud: W.cloud[k], mm: W.snow[k], rain: W.rain[k], rh: W.rh?.[k] ?? null, snow: hourAt({ ...D, t0: D.t0 - back * H, n: back, wx: W, later: null }, k).snow }; }
    const far = i >= D.n, W = far ? D.later : D.wx, k = far ? i - D.n : i; if (!W || k >= W.base.length) return null; const x = hourAt(D, i); return { t: h, base: x.base, top: x.top, mid: W.mid?.[k], wind: x.wind, gust: W.gust?.[k] ?? null, dir: x.dir, cloud: x.cloud, mm: W.snow[k], rain: x.rain, rh: W.rh?.[k] ?? null, snow: x.snow }; };
  for (let t = Math.min(from, first); t <= marks[7]; t += H) { const r = row(t); if (r) { r.mid ??= r.base + (r.top - r.base) * ((MID - BASE) / (TOP - BASE)); all.push(r); } }
  // the gauges win for now, and what they say more or less than the forecast wears off over a few hours
  const live = D.here && now - (D.told ?? D.at) < 3 * H, at0 = all.length ? near(all, now) : null, off = { base: 0, mid: 0, top: 0, wind: 0, gust: 0 }; if (live && at0) for (const [k, v, most] of [['base', D.here.base?.t, 12], ['mid', D.here.mid?.t, 12], ['top', D.here.summit?.t, 12], ['wind', D.here.summit?.w, 25], ['gust', D.here.summit?.g, 35]]) if (v != null && at0[k] != null && Math.abs(v - at0[k]) <= most) off[k] = v - at0[k];
  for (const r of all) { const f = Math.exp(-Math.abs(r.t - now) / (2.2 * H)); for (const k in off) if (r[k] != null) r[k] += off[k] * f; r.wind = Math.max(0, r.wind); if (r.gust != null) r.gust = Math.max(r.wind, r.gust); r.feel = chill(r.top, r.wind); }
  return { now, D, from, first: all[0]?.t ?? from, marks, hours: all, live };
}
function near(l, t) { let b = l[0]; for (const r of l) if (Math.abs(r.t - t) < Math.abs(b.t - t)) b = r; return b; }
const bend = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/** How well the snow can be read at a moment: 0 in the dark, 1 in full sun, and FLAT under a closed sky, when bumps and ice cast no shadows. */
export const FLAT = 0.38;
export function clear(v) {
  const up = bend(-6, 9, v.sun), shut = Math.max(bend(20, 95, v.cloud), bend(0.1, 0.6, v.flakes + v.drops)), word = v.sun < -6 ? 'Dark' : v.sun < 0 ? 'Twilight' : shut < 0.45 ? 'Bright' : shut < 0.8 ? 'Sun and clouds' : 'Flat';
  return { n: up * (1 - (1 - FLAT) * shut), word };
}
/** The weather at any moment, between the hours. */
export function at(W, t) {
  const l = W.hours, i = clamp(Math.floor((t - l[0].t) / H), 0, l.length - 1), a = l[i], b = l[Math.min(l.length - 1, i + 1)], f = clamp((t - a.t) / H, 0, 1), o = { t }, turn = ((b.dir - a.dir + 540) % 360) - 180;
  for (const k of ['base', 'mid', 'top', 'feel', 'wind', 'cloud']) o[k] = a[k] + (b[k] - a[k]) * f;
  // what falls is counted by the hour: each number is the sum of the hour before it. `flakes` and `drops` are the same, gliding from one hour to the next
  for (const k of ['mm', 'rain', 'snow']) o[k] = b[k]; { const p = clamp((t + H / 2 - l[0].t) / H, 0, l.length - 1), j = Math.min(l.length - 2, Math.floor(p)), g = p - j; o.flakes = l[j].mm + (l[j + 1].mm - l[j].mm) * g; o.drops = l[j].rain + (l[j + 1].rain - l[j].rain) * g; }
  for (const k of ['rh', 'gust']) o[k] = a[k] == null ? null : a[k] + ((b[k] ?? a[k]) - a[k]) * f; o.dir = (a.dir + turn * f + 360) % 360;
  // what the middle and the base feel like: their own gauges right now, the usual share of the summit's wind otherwise
  const h = W.D.here, c = W.live ? Math.exp(-Math.abs(t - W.now) / (2.2 * H)) : 0, blow = (k, s) => { const usual = o.wind * s, m = h?.[k]?.w; return m == null ? usual : usual + (m - usual) * c; }; o.windMid = blow('mid', SHELTER.mid); o.windBase = blow('base', SHELTER.base); o.feelMid = chill(o.mid, o.windMid); o.feelBase = chill(o.base, o.windBase);
  const s = sunAt(t); o.sun = s.el; o.night = s.el < -0.833; return o;
}
const fine = (c, night) => (c < 15 ? (night ? 'Clear' : 'Sunny') : c < 40 ? (night ? 'Mostly clear' : 'Mostly sunny') : c < 70 ? 'Partly cloudy' : c < 90 ? 'Mostly cloudy' : 'Cloudy');
/** What a moment is like in two or three words, and its picture. `fresh`: inches that fell in the day and a half before. */
export function condition(v, fresh = 0) {
  const wet = v.mm + v.rain, n = v.night; if (v.mm >= 0.05 && v.rain >= 0.15 && v.rain > 0.2 * v.mm) return { word: 'Snow and rain', pic: 'w-mix' }; if (v.rain >= 0.15 && v.mm < 0.05) return { word: 'Rain', pic: 'w-rain' };
  if (wet >= 0.05) return { word: v.mm >= 2.5 ? 'Heavy snow' : v.mm >= 1 ? 'Snow' : v.mm >= 0.25 ? 'Light snow' : 'Flurries', pic: 'w-snow' };
  const pic = v.cloud < 15 ? (n ? 'w-moon' : 'w-sun') : v.cloud < 70 ? (n ? 'w-moon-c' : 'w-sun-c') : 'w-cloud'; if (!n && v.sun > 6 && v.cloud < 20 && v.wind < 28 && fresh >= 3) return { word: 'Bluebird', pic };
  if (v.wind >= 35) return { word: v.cloud < 40 ? (n ? 'Clear and windy' : 'Sunny and windy') : v.cloud < 75 ? 'Windy' : 'Cloudy and windy', pic }; return { word: fine(v.cloud, n), pic };
}
/** Inches that fell in the 36 hours before `t`. What the resort measured counts as long as it is about the same day. */
export const freshAt = (W, t) => Math.max(sum(W.hours.filter((r) => r.t > t - 36 * H && r.t <= t).map((r) => r.snow)), W.now > t - 24 * H && W.now < t + 12 * H ? W.D.snow?.h24 ?? 0 : 0);

/** The days of the week as the strip shows them. */
export function days(W) {
  return W.marks.slice(0, 7).map((a, k) => {
    const b = W.marks[k + 1], all = W.hours.filter((r) => r.t >= a && r.t < b), light = all.filter((r) => r.t >= a + 7 * H && r.t <= a + 18 * H && (k || r.t > W.now - 0.75 * H)), night = k === 0 && light.length < 3, z = night ? b + 7 * H : b; /* tonight lasts until the morning */
    const rest = k ? all : W.hours.filter((r) => r.t > W.now - 0.75 * H && r.t < z), Q = night || light.length < 3 ? rest : light; if (all.length < 8 || !Q.length) return null;
    const fell = W.hours.filter((r) => r.t > Math.max(a, W.now) && r.t <= z), snow = sum(fell.map((r) => r.snow)), rain = sum(fell.map((r) => r.rain)), mm = sum(Q.map((r) => r.mm)), wet = Q.filter((r) => r.mm >= 0.15 || r.rain >= 0.15).length / Q.length, c = mean(Q.map((r) => r.cloud)), pic = rain > 1.2 && rain > mm * 0.5 ? (mm > 0.5 ? 'w-mix' : 'w-rain') : mm >= 1.2 || wet > 0.4 ? 'w-snow' : c < 22 ? (night ? 'w-moon' : 'w-sun') : c < 68 ? (night ? 'w-moon-c' : 'w-sun-c') : 'w-cloud';
    return { k, a, b, noon: a + 12 * H, name: k ? NAME.format(a + 12 * H) : night ? 'Tonight' : 'Today', short: k ? BRIEF.format(a + 12 * H) : night ? 'Tonight' : 'Today', pic, hi: Math.max(...rest.map((r) => r.base)), lo: Math.min(...rest.map((r) => r.top)), snow, rain, wind: Math.max(...rest.map((r) => r.wind)), hours: all, rest, night };
  }).filter(Boolean);
}
const WHEN = (h) => (h < 5 ? 'before dawn' : h < 8.5 ? 'early morning' : h < 11 ? 'mid-morning' : h < 13.5 ? 'midday' : h < 16 ? 'mid-afternoon' : h < 18 ? 'late afternoon' : h < 21 ? 'evening' : 'late evening');
const by = (h) => { const w = WHEN(h); return w === 'evening' ? 'the evening' : w; };

/** One or two sentences about the rest of a day, or the night, without numbers. */
export function outlook(W, d) {
  const late = d.night, a = Math.max(d.k ? d.a + 6 * H : W.now - 0.5 * H, d.a), b = late ? W.marks[1] + 7 * H : d.a + 21 * H, Q = W.hours.filter((r) => r.t >= a && r.t <= b); if (!Q.length) return ''; const hr = (r) => (r.t - d.a) / H, n = Q.length, all = late ? 'through the night' : 'all day';
  const runs = []; for (const r of Q) { if (!(r.mm >= 0.12 || r.rain >= 0.15)) continue; const l = runs[runs.length - 1]; if (l && r.t - l.b.t <= 2 * H) { l.b = r; l.mm += r.mm; l.rain += r.rain; l.top = Math.max(l.top, r.mm); l.n++; } else runs.push({ a: r, b: r, mm: r.mm, rain: r.rain, top: r.mm, n: 1 }); }
  const S = runs.filter((s) => s.mm + s.rain >= 0.4), wet = sum(S.map((s) => s.n)) / n, mm = sum(S.map((s) => s.mm)), rn = sum(S.map((s) => s.rain)), what = rn > 0.6 * mm && rn > 0.5 ? (mm > 0.8 ? 'Snow and rain' : 'Rain') : Math.max(0, ...S.map((s) => s.top)) >= 2.5 ? 'Heavy snow' : Math.max(0, ...S.map((s) => s.top)) < 0.8 ? 'Light snow' : 'Snow';
  const light = (l) => { const u = l.filter((r) => sunAt(r.t).el > 2), dark = u.length < 2, c = mean((dark ? l : u).map((r) => r.cloud)); return !l.length ? '' : dark ? (c < 35 ? 'clear skies' : c < 75 ? 'some clouds' : 'clouds') : c < 28 ? 'sun' : c < 65 ? 'sun and clouds' : 'clouds'; };
  let first; if (S.length && wet >= 0.78) first = `${what} ${all}`;
  else if (S.length === 1) { const s = S[0], before = Q.filter((r) => r.t < s.a.t), after = Q.filter((r) => r.t > s.b.t), x = hr(s.a), y = hr(s.b) + 1;
    if (before.length <= 2) first = `${what} ${y < 8.5 && !late ? 'early' : `until ${by(y)}`}${after.length > 2 ? `, then ${light(after)}` : ''}`; else if (after.length <= 2) first = x >= 17 && !late ? `${cap(light(before))} all day, then ${low(what)} in the evening` : `${cap(light(((l) => (l.length > 1 ? l : before).slice(0, 3))(before.filter((r) => sunAt(r.t).el > 2))))} at first, then ${low(what)} from ${by(x)} on`; else first = `${what} ${WHEN(x) === WHEN(y) || y - x < 2.5 ? `around ${WHEN((x + y) / 2)}` : `from ${by(x)} to ${by(y)}`}, with ${light([...before, ...after])} otherwise`; }
  else if (S.length > 1) first = `${what} on and off, with ${light(Q.filter((r) => r.mm < 0.12 && r.rain < 0.15))} in between`;
  else { const P = late ? [Q] : [[6, 11], [11, 15], [15, 18]].map(([p, q]) => Q.filter((r) => hr(r) >= p && hr(r) < q)).filter((l) => l.length > 1), c = P.map((l) => mean(l.map((r) => r.cloud))), g = c.map((v) => (v < 30 ? 0 : v < 68 ? 1 : 2)), m = mean(c), z = g.length - 1;
    first = late || !P.length ? `${cap(light(Q))} ${late ? 'overnight' : 'this evening'}` : g.every((v) => v === g[0]) ? ['Sun all day', 'Sun and clouds all day', 'Clouds all day'][g[0]] : c[0] - c[z] > 25 ? `Clouds early, ${g[z] ? 'with more sun' : 'clearing'} by ${g[1] < g[0] && z > 1 ? 'midday' : 'the afternoon'}` : c[z] - c[0] > 25 ? `${g[0] ? 'Some sun' : 'Sun'} in the morning, clouds by ${g[1] > g[0] && z > 1 ? 'midday' : 'the afternoon'}` : m < 50 ? 'Mostly sun' : 'Sun and clouds'; }
  // the wind up high, and the cold
  const L = Q.filter((r) => hr(r) >= 8 && hr(r) <= 17), U = L.length >= 3 ? L : Q, most = Math.max(...U.map((r) => r.wind)), h1 = mean(U.slice(0, Math.ceil(U.length / 2)).map((r) => r.wind)), h2 = mean(U.slice(Math.floor(U.length / 2)).map((r) => r.wind)), dusk = Q.filter((r) => hr(r) > 17), night = dusk.length ? Math.max(...dusk.map((r) => r.wind)) : 0, feel = Math.min(...U.map((r) => r.feel)), warm = Math.max(...U.map((r) => r.base));
  const turn = h2 - h1 > 6 ? ', building through the day' : h1 - h2 > 6 ? ', easing through the day' : !late && night > most + 5 ? ', most of all after dark' : '', windy = most >= 40 ? 'Strong wind up high' : most >= 27 ? 'Windy up high' : '', cold = feel <= -8 ? 'bitterly cold' : feel <= 5 ? 'very cold' : '';
  const second = windy && cold ? (turn ? `${cap(cold)} up high, with ${most >= 40 ? 'strong ' : ''}wind${turn.replace(/^, (?=building|easing)/, ' ')}` : `${cap(cold)} up high, with ${most >= 40 ? 'strong' : 'steady'} wind`) : windy ? windy + turn : cold ? `${cap(cold)} up high` : warm >= 44 ? 'Warm at the base' : most < 12 ? 'Hardly any wind' : '';
  const t = `${first}.${second ? ` ${second}.` : ''}`; return d.k >= 5 ? `An early look: ${low(t)}` : t;
}

/** From the first lift to the last one on a day. */
function lifts(W, d) { const s = day.span(W.D.lifts, d.noon); return s && s.last.t - s.first.t > 3 * H ? [s.first.t, s.last.t] : [d.a + 9 * H, d.a + 16 * H]; }
/** How good an hour is to be out in, 0 to 100, by the weather alone. */
export function ease(r) { return 100 - clamp((14 - r.feel) * 1.3, 0, 45) - clamp((r.base - 41) * 1.4, 0, 20) - clamp((r.wind - 16) * 1.05, 0, 45) - (r.wind >= 42 ? 12 : 0) - clamp((r.cloud - 35) * 0.28, 0, 18) - clamp(r.mm * 7, 0, 16) - clamp(r.rain * 30, 0, 45); }
/** Roughly how much snow, in words. */
const guess = (n, u, ahead = 0) => { const [p, q] = likely(n, ahead); return n < 0.25 ? '' : n < 0.75 ? 'a dusting' : n < 1.3 ? `about ${u.deep(1)}` : u.range(Math.max(1, Math.round(p)), Math.max(2, Math.round(q))); };
/** What matters once the lifts have closed: the night, and what it leaves for the morning. */
function tonight(W, d, u) {
  const tom = { noon: day.dayAt(d.noon, 1) + 12 * H, a: day.dayAt(d.noon, 1) }, [o] = lifts(W, tom), N = W.hours.filter((r) => r.t > W.now - 0.6 * H && r.t <= o + 0.5 * H), t = (x) => ice.clock(x); if (N.length < 3) return []; const out = [], h24 = W.D.snow?.h24 ?? 0;
  const s = sum(N.filter((r) => r.t > W.now).map((r) => r.snow)), g = guess(s, u); out.push({ k: 'New snow', v: g ? cap(g) : 'None', t: g ? `By the first lift${h24 > 0 ? `, on top of ${u.deep(h24)} from the last day` : ''}` : h24 > 0 ? `${u.deep(h24)} fell in the last day` : 'None on the way tonight' });
  const w = Math.max(...N.map((r) => r.wind)), wt = N.find((r) => r.wind === w), w1 = N[N.length - 1].wind, late = o - wt.t < 2.5 * H; out.push({ k: 'Wind overnight', v: u.wind(w), t: late ? 'Strongest around the first lift' : `Strongest at ${t(wt.t)}, ${w1 >= 32 ? `still ${u.wind(w1)} at the first lift` : w1 < w - 8 ? 'easing by the first lift' : 'much the same by morning'}`, hot: w1 >= 42 });
  out.push({ k: 'Low tonight', v: u.temp(Math.min(...N.map((r) => r.base))), t: `At the base. The summit feels like ${u.temp(Math.min(...N.map((r) => r.feel)))}` });
  const cold = N.find((r) => r.base <= 31.5), z = Math.max(...N.slice(-4).map(line)); out.push({ k: 'Overnight freeze', ...(cold ? (cold.t - W.now < H ? { v: 'Top to base', t: W.hours.some((r) => r.t > d.a + 8 * H && r.t <= W.now && r.base > 33) ? 'Anything that softened today turns firm' : 'The snow stays cold on every run' } : { v: `From ${t(cold.t)}`, t: 'Softened snow at the base turns firm' }) : z >= TOP ? { v: 'None', t: `It stays above ${u.temp(32)} all night` } : { v: `Above ${u.high(z)}`, t: 'The lowest runs stay soft' }) });
  const dark = N.filter((r) => sunAt(r.t).el < -6), sky = dark.length ? dark : N, c = mean(sky.map((r) => r.cloud)), open = streak(sky.filter((r) => r.cloud < 40 && r.mm < 0.1)), m = sky.map((r) => ({ t: r.t, ...moonAt(r.t) })), up = m.filter((x) => x.el > 0), lit = m[0].lit, name = lit > 0.965 ? 'Full moon' : lit > 0.6 ? 'Bright moon' : lit > 0.4 ? 'Half moon' : lit > 0.04 ? 'Thin moon' : 'No moon';
  const from = open[0]?.t, to = open[open.length - 1]?.t; out.push({ k: 'Night sky', v: open.length > sky.length * 0.8 ? 'Clear' : open.length < 2 ? (c < 75 ? 'Some clouds' : 'Cloudy') : from === sky[0].t ? `Clear until ${t(to + H)}` : `Clear from ${t(from)}`, t: lit <= 0.04 || !up.length ? 'No moon, so the stars stand out' : `${name}, ${up.length === m.length ? 'up all night' : up[0].t === m[0].t ? `down by ${t(up[up.length - 1].t + H)}` : `up from ${t(up[0].t)}`}` });
  out.push({ k: 'First lift', v: day.at(o), t: `${NAME.format(tom.noon)}. Sunrise at ${ice.clock(riseSet(tom.noon).rise, true)}` }); return out;
}
/** The facts under the graphs. `u` writes numbers: temp, wind, deep (snow), high (a height in metres). */
export function facts(W, d, u) {
  const [o, c] = lifts(W, d); if (d.k === 0 && W.now > c - 0.5 * H) { const n = tonight(W, d, u); if (n.length) return n; }
  const past = d.k === 0 && W.now > c - H, k = d.k, L = d.hours.filter((r) => r.t >= o - 0.6 * H && r.t < c + 0.4 * H && (d.k || past || r.t > W.now - 0.75 * H)), A = d.hours.filter((r) => r.t >= o - 0.6 * H && r.t < c + 0.4 * H), t = (x) => ice.clock(x), span = (a, b) => { const p = t(a), q = t(b); return p.slice(-2) === q.slice(-2) ? `${p.slice(0, -3)}–${q}` : `${p}–${q}`; }, out = []; const Q = L.length ? L : A; if (!Q.length) return out;
  // ---- the best hours
  if (L.length >= 4 && !past) { const s = L.map(ease), all = mean(s); let b = null; for (const n of [2, 3, 4]) for (let i = 0; i + n <= L.length; i++) { const m = mean(s.slice(i, i + n)) + n * 0.9; if (!b || m > b.m) b = { m, i, n, v: mean(s.slice(i, i + n)) }; }
    const B = L.slice(b.i, b.i + b.n), R = L.filter((r) => !B.includes(r)), g = (f) => mean(B.map(f)) - mean(R.map(f)), why = [[-g((r) => clamp((r.cloud - 35) * 0.28, 0, 18)), mean(B.map((r) => r.cloud)) < 55 ? 'the most sun' : 'the thinnest clouds'], [-g((r) => clamp((r.wind - 16) * 1.05, 0, 45)), 'the lightest wind'], [-g((r) => clamp((14 - r.feel) * 1.3, 0, 45)), 'the mildest air'], [-g((r) => clamp(r.mm * 7, 0, 16) + clamp(r.rain * 30, 0, 45)), R.some((r) => r.rain > 0.2) ? 'the least rain' : 'the least snow in the air'], [-g((r) => clamp((r.base - 41) * 1.4, 0, 20)), 'the firmest snow']].filter((x) => x[0] > 1.2).sort((x, y) => y[0] - x[0]).slice(0, 2).map((x) => x[1]);
    if (b.v - all >= 3 && why.length) out.push({ k: 'Best hours', v: span(B[0].t, Math.min(c - (c % H), B[B.length - 1].t + H)), t: cap(why.join(' and ')), a: B[0].t, b: B[B.length - 1].t + H }); else out.push(all < 42 ? { k: 'Best hours', v: 'None stand out', t: 'Rough weather from first lift to last' } : { k: 'Best hours', v: 'Any time', t: all > 72 ? 'Good from first lift to last' : 'Much the same all day' }); }
  else if (d.k === 0) { const s = day.span(W.D.lifts, d.noon); if (s) { const same = Object.values(W.D.lifts).filter((l) => day.runsNow(l) && day.hoursOn(l, d.noon)?.[1] === s.last.t).length; out.push({ k: 'Last lift', v: day.at(s.last.t), t: same === 1 ? `${s.last.n} closes last` : 'Some lifts close earlier' }); } }
  // ---- wind on the lifts. On December 30, 2026, ten lifts stood still at 45 mph
  const w = Math.max(...Q.map((r) => r.wind)), wt = Q.find((r) => r.wind === w), still = Object.values(W.D.lifts ?? {}).filter((l) => l.s === 4).length, sure = d.k === 0 && still && W.now < c;
  out.push({ k: 'Wind holds', v: sure ? `${still} lift${still === 1 ? '' : 's'} on hold` : w >= 50 ? 'Very likely' : w >= 42 ? 'Likely' : w >= 32 ? 'Possible' : 'Unlikely', t: `${u.wind(w)} at the summit, strongest at ${t(wt.t)}`, hot: sure || w >= 42 });
  // ---- how well you can see
  const day1 = Q.filter((r) => sunAt(r.t).el > 3), good = day1.filter((r) => r.cloud < 55 && r.mm < 0.3), cloudy = day1.filter((r) => iced(r) >= 99 && r.cloud > 80), share = good.length / Math.max(1, day1.length), run = streak(good);
  if (day1.length) out.push(share <= 0.75 && share > 0.25 && run.length > 1 ? { k: 'Best light', v: span(run[0].t, Math.min(Math.max(c - (c % H), run[0].t + H), run[run.length - 1].t + H)), t: `Flat ${run[0] === day1[0] ? 'after that' : run[run.length - 1] === day1[day1.length - 1] ? 'before that' : 'before and after'}, so stay by the trees` } : { k: 'Light', v: share > 0.75 ? 'Bright all day' : 'Flat', t: share > 0.75 ? 'Bumps and ice are easy to see' : cloudy.length > day1.length * 0.4 ? 'The top may sit in the clouds' : 'Runs beside trees are easier to read' });
  // ---- how high the thaw reaches
  const warm = Q.reduce((a, r) => (r.base + r.top > a.base + a.top ? r : a)), z = line(warm); out.push({ k: 'Freezing level', v: z <= BASE - 60 ? 'Below the base' : z >= TOP ? 'Above the summit' : u.high(z), t: z <= BASE - 60 ? 'The snow stays cold on every run' : z >= TOP ? `Every run thaws around ${t(warm.t)}` : `Around ${t(warm.t)}. Softer snow below it` });
  // ---- new snow: since the lifts closed the day before, and during the day
  const shut = d.k ? lifts(W, { noon: day.dayAt(d.noon, -1) + 12 * H, a: day.dayAt(d.noon, -1) })[1] : 0, H24 = W.D.snow?.h24 ?? 0, fell = (a, b) => sum(W.hours.filter((r) => r.t > a && r.t <= b).map((r) => r.snow)), night = d.k ? fell(shut, o) : 0, more = fell(d.k ? o : W.now, d.b), deep = W.D.snow?.base, ground = deep ? `${u.deep(deep)} on the ground at the base` : '', some = (n) => guess(n, u, d.k);
  if (!d.k) out.push({ k: 'New snow', v: H24 > 0 ? u.deep(H24) : some(more) ? cap(some(more)) : 'None', t: H24 > 0 ? `In the last day${some(more) ? `, and ${some(more)} more today` : ''}` : some(more) ? 'Before midnight' : ground || 'None on the way today', g: ground }); else if (more >= 0.75 && more > night) out.push({ k: 'New snow', v: cap(some(more)), t: some(night) ? `During the day, after ${some(night)} overnight` : 'During the day' }); else out.push({ k: 'New snow', v: some(night) ? cap(some(night)) : some(more) ? cap(some(more)) : 'None', t: some(night) ? `Overnight${some(more) ? `, then ${some(more)} more` : ''}` : some(more) ? 'During the day' : 'None on the way' });
  // ---- the sun
  const s = riseSet(d.noon), gold = golden(d.noon), m = moonAt(d.a + 21 * H); out.push({ k: 'Sunset', v: ice.clock(s.set, true), t: `Golden light from ${ice.clock(gold, true)}${m.lit > 0.965 ? ', then a full moon' : ''}. Sunrise at ${ice.clock(s.rise, true)}` });
  return out;
}
/** Humidity as ice feels it: near 100 the air is a cloud. */
export const iced = (r) => (r.rh == null ? 0 : r.rh * Math.exp(0.0098 * Math.max(0, (32 - r.top) / 1.8)));
function streak(l) { let best = [], cur = []; for (const r of l) { if (cur.length && r.t - cur[cur.length - 1].t > 1.1 * H) cur = []; cur.push(r); if (cur.length > best.length) best = cur.slice(); } return best; }
/** The height (m) where the air is at 32 degrees. */
export function line(r) { const P = [[BASE, r.base], [MID, r.mid], [TOP, r.top]]; if (r.top >= 32) return TOP + 1; if (r.base <= 32) { const g = (r.mid - r.base) / (MID - BASE) || -0.0117; return g < 0 ? BASE + (32 - r.base) / g : BASE - 400; } for (let i = 1; i < 3; i++) { const [z0, a] = P[i - 1], [z1, b] = P[i]; if (a > 32 && b <= 32) return z0 + ((a - 32) / (a - b)) * (z1 - z0); } return TOP; }
function golden(noon) { let a = noon, b = noon + 7 * H; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (sunAt(m).el > 7) a = m; else b = m; } return b; }
export { chill };
