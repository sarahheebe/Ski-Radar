import * as ice from './ice.js'; import * as day from './day.js'; import { hourAt, likely } from './brief.js';
// A storm worth a warning. The Weather Service calls for one in these mountains at 12 inches in 12 hours or 18 in 24. At the snow gauge in Thaynes
// Canyon no day from late November 2024 to early February 2025 reached that, and two came near 10 to 14 inches: those are "major". Over the two winters
// since, the forecast would have called four storms major and one of them exceptional; the resort then measured 9 to 23 inches from each that it reported.
const H = 3600e3, WEEK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'long' });
/** The official alerts that matter on a ski day, the worst first. */
const RANK = [/blizzard warning/i, /winter storm warning/i, /high wind warning|extreme wind/i, /ice storm|extreme cold warning/i, /winter storm watch/i, /high wind watch/i, /winter weather advisory/i, /wind advisory|cold/i];
export const alerts = (json, now = Date.now()) => (json?.features ?? []).map((f) => f.properties ?? {}).map((p) => ({ event: String(p.event ?? ''), from: Date.parse(p.onset ?? p.effective), to: Date.parse(p.ends ?? p.expires) })).filter((a) => a.to > now && RANK.some((r) => r.test(a.event))).sort((a, b) => RANK.findIndex((r) => r.test(a.event)) - RANK.findIndex((r) => r.test(b.event))).filter((a, i, l) => l.findIndex((b) => b.event === a.event) === i);
/** When, next to today: "4 PM", "4 PM tomorrow", "4 PM Saturday". */
export const moment = (t, now) => { const k = Math.round((day.midnight(t) - day.midnight(now)) / (24 * H)); return `${ice.clock(t)}${k === 0 ? ' today' : k === 1 ? ' tomorrow' : ` ${WEEK.format(t)}`}`; };
/** From one moment to another; the day is said once where both share it. */
const sameDay = (a, b) => day.midnight(a) === day.midnight(b - 1), /* midnight belongs to the day it ends */ end = (b, now) => (b === day.midnight(b) ? moment(b - H, now).replace(/^\S+ [AP]M/, 'midnight') : moment(b, now));
const stretch = (a, b, now) => `from ${sameDay(a, b) ? ice.clock(a) : moment(a, now)} to ${end(b, now)}`;
/** The strongest storm from twelve hours ago to the end of the forecast, or null. `u` writes a depth and a wind speed. */
export function storm(D, u, now = Date.now(), official = []) {
  /* three days ahead at the most: further out a big number is only a guess */ const n = Math.min(D.n + (D.later?.base.length ?? 0), Math.round((now - D.t0) / H) + 78), i0 = Math.max(0, Math.round((now - D.t0) / H) - 12), L = []; for (let i = i0; i < n; i++) L.push(hourAt(D, i));
  const most = (k) => { let b = 0; for (let i = 0; i < L.length; i++) { let s = 0; for (let j = i; j < Math.min(L.length, i + k); j++) s += L[j].snow; if (s > b && L[Math.min(L.length, i + k) - 1].t > now) b = s; } return b; };
  // spells of snow or hard wind, with no gap longer than six hours; the one that brings the most
  const spells = []; let s = null; for (const x of L) { if (x.snow >= 0.15 || x.wind >= 58) { if (!s || x.t - s.to > 6 * H) spells.push((s = { from: x.t, to: x.t, snow: 0, wind: 0, peak: x })); s.to = x.t; s.snow += x.snow; if (x.snow > s.peak.snow) s.peak = x; } if (s && x.t - s.to <= 6 * H) s.wind = Math.max(s.wind, x.wind); }
  const big = spells.filter((x) => x.to > now).sort((a, b) => b.snow / 12 + b.wind / 60 - a.snow / 12 - a.wind / 60)[0], d1 = most(24), d12 = most(12), fell = D.snow?.h24 ?? 0, blown = big?.wind ?? 0, warned = official.find((a) => /blizzard warning|winter storm warning|high wind warning/i.test(a.event));
  const top = d12 >= 12 || d1 >= 18 || fell >= 18 || blown >= 75 || /blizzard/i.test(warned?.event ?? ''), level = top ? 2 : d1 >= 10 || fell >= 12 || blown >= 60 || warned ? 1 : 0; if (!level) return null;
  const snowy = (big?.snow ?? 0) >= 3, [lo, hi] = likely(big?.snow ?? 0, 1).map(Math.round), on = big && big.from <= now, r = (a, b) => `${u.deep(a).replace(/\D+$/, '')}–${u.deep(b)}`;
  const amount = snowy ? r(lo, hi) : '', windy = blown >= 40, span = big ? (on ? `through ${end(big.to + H, now)}` : stretch(big.from, big.to + H, now)) : '';
  const text = [snowy ? `<b>${amount}</b> of ${on ? `snow in total up high by ${end(big.to + H, now)}` : `new snow up high ${span}`}${big.peak.t > now && big.to - big.from > 5 * H ? `, heaviest around ${sameDay(big.peak.t, big.to + H) ? ice.clock(big.peak.t) : moment(big.peak.t, now)}` : ''}.` : big ? `Strong wind ${span}.` : '', windy ? `Wind up to <b>${u.wind(Math.round(blown))}</b> at the summit.` : '', fell >= 8 ? `The resort measured <b>${u.deep(fell)}</b> in the last day.` : '', blown >= 50 ? 'Expect wind holds, poor visibility, and slow mountain roads.' : snowy ? 'Expect late lift openings, poor visibility, and slow mountain roads.' : ''].filter(Boolean).join(' ');
  return { level, from: big?.from ?? now, to: big?.to ?? now, name: top ? 'Exceptional storm' : 'Major storm', text, short: [amount, !snowy && windy ? `wind to ${u.wind(Math.round(blown))}` : '', !amount && !windy && fell >= 12 ? `${u.deep(fell)} in the last day` : '', big && !on ? `from ${moment(big.from, now)}` : on ? `until ${end(big.to + H, now)}` : ''].filter(Boolean).join(', ') };
}
