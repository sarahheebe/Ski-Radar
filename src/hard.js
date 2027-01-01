// How hard a run is right now: its slope from top to bottom, and what ice, slush, grooming, new snow, wind, and light do to it.
import * as ice from './ice.js'; import { pitch, slopeAt } from './card.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), and = (l) => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')}, and ${l[l.length - 1]}`);
export const GRADES = [[0.15, 'Easy'], [0.29, 'Fairly easy'], [0.52, 'Moderate'], [0.64, 'Hard'], [0.8, 'Very hard'], [9, 'Experts only']];
export const grade = (v) => GRADES.findIndex((g) => v < g[0]);
/** The colour a run skis like, as an official level (0 green, 1 blue, 3 black, 4 double black). The cut-offs fit 176 of the 216 green, blue, and black runs on ideal snow. */
export const like = (v) => (v < 0.29 ? 0 : v < 0.52 ? 1 : v < 0.8 ? 3 : 4);
/** Compared with its sign: -1 easier today, 0 as marked, 1 harder. A run between blue and black counts as either. */
export const versus = (diff, v) => { const a = like(v), b = diff; return b === 2 ? (a === 0 ? -1 : a === 4 ? 1 : 0) : Math.sign(a - b); };
const COLOURS = { 0: 'green', 1: 'blue', 3: 'black', 4: 'double black' };
export const sayLike = (diff, v) => (versus(diff, v) ? `Skis like a ${COLOURS[like(v)]} today` : 'As hard as its sign says');
const slopes = new WeakMap(), LOOKS = 80;
/** The slope of a run along its way: the steepest pitch, the steepest third, and the steep stretches as shares of the way down. */
export function slope(form) {
  if (!form) return null; if (slopes.has(form)) return slopes.get(form); const { L, W, steep: top } = form, a = Array.from({ length: LOOKS }, (_, i) => Math.min(top, pitch(W, L, ((i + 0.5) / LOOKS) * L.len))), by = [...a].sort((x, y) => y - x), third = by.slice(0, Math.ceil(LOOKS / 3)).reduce((x, y) => x + y, 0) / Math.ceil(LOOKS / 3), from = Math.max(11, top * 0.72), parts = [];
  a.forEach((v, i) => { if (v < from) return; const l = parts[parts.length - 1]; if (l && i - l[1] <= Math.max(3, LOOKS * 0.06)) l[1] = i; else parts.push([i, i]); }); const long = parts.filter((p) => p[1] - p[0] >= LOOKS * 0.03 || (p[0] / LOOKS <= form.where && p[1] / LOOKS >= form.where - 0.02)).map((p) => [p[0] / LOOKS, (p[1] + 1) / LOOKS]), share = long.reduce((s, p) => s + p[1] - p[0], 0), out = a.filter((_, i) => !long.some((p) => i / LOOKS >= p[0] && i / LOOKS < p[1])), rest = out.length ? out.reduce((x, y) => x + y, 0) / out.length : top;
  const o = { top, third, parts: long, share, rest }; slopes.set(form, o); return o;
}
const place = (p) => ((m) => (m < 0.3 ? 'near the top' : m > 0.7 ? 'near the bottom' : 'in the middle'))((p[0] + p[1]) / 2), kind = (t) => (t < 14 ? 'mild' : t < 20 ? 'fairly steep' : t < 29 ? 'steep' : 'very steep');
/** The slope in a sentence. */
export function shapeOf(s) {
  const t = Math.round(s.top), w = kind(s.top); if (s.top < 10) return `Gentle all the way, never more than ${t}°.`; if (!s.parts.length || s.share > 0.62) return s.top < 14 ? `Mild all the way, up to ${t}°.` : `${w[0].toUpperCase()}${w.slice(1)} almost all the way, up to ${t}°.`; const rest = s.rest < 8 ? 'gentle' : s.rest < 14 ? 'mild' : s.rest < 20 ? 'moderate' : 'fairly steep';
  if (s.parts.length === 1) return s.share < 0.34 ? `Just one ${w} pitch ${place(s.parts[0])}, up to ${t}°, and ${rest} the rest of the way.` : `${w[0].toUpperCase()}${w.slice(1)} ${s.parts[0][0] < 0.25 ? 'at first' : s.parts[0][1] > 0.8 ? 'lower down' : 'in the middle'}, up to ${t}°, and ${rest} ${s.parts[0][0] < 0.25 ? 'after that' : 'otherwise'}.`;
  return `${['Two', 'Three', 'Four', 'Several'][Math.min(3, s.parts.length - 2)]} ${w} pitches, up to ${t}°, with ${rest} stretches between them.`;
}
/** `v`: 0 easy to 1 hardest; its word; why, in sentences; and what the day adds to the slope itself. */
export function hard(D, r, h, form, wind = null) {
  const s = slope(form); if (!s) return null; const i = clamp(Math.round(h), 0, D.n - 1), x = ice.at(D, r.idx, h), c = D.rc?.[r.idx * D.n + i], w = wind ?? D.wx.wind[i], cut = D.groomed[r.idx] > 0, high = r.top > 2640, snowing = D.wx.snow[i] >= 0.4, flat = D.wx.cloud[i] > 75, land = clamp((0.5 * s.top + 0.5 * s.third - 6) / 36, 0, 1), rough = !cut && s.top > 13;
  const adds = { ice: x.p * 0.28 * (0.45 + land), slush: x.s * 0.13, bumps: rough ? 0.05 : cut ? 0 : 0.02, wind: high ? clamp((w - 20) / 25, 0, 1) * 0.05 : 0, light: (flat ? 0.02 : 0) + (snowing ? 0.03 : 0) }, more = Object.values(adds).reduce((a, b) => a + b, 0), v = clamp(land * 0.95 + more, 0, 1), at = slopeAt(form, form.where, D, h), say = [shapeOf(s)];
  say.push(cut ? `Groomed, so it’s smooth${x.p >= 0.4 ? ', but firm' : ''}.` : c === 0 ? 'Not groomed, with fresh snow on top.' : rough ? 'Not groomed, so expect bumps and uneven snow.' : 'Not groomed.');
  if (x.p >= 0.4) say.push(s.top >= 14 && at.p >= x.p ? 'The steepest part is also the iciest, so it’s hard to hold an edge there.' : s.top >= 18 ? 'Ice makes the steep part harder to hold an edge on.' : 'Icy, but not steep, so you won’t pick up speed as quickly.'); else if (x.p >= 0.2) say.push(s.top >= 20 ? 'Firm snow makes the steep part faster.' : 'Firm, so it skis fast.'); if (x.s >= 0.3) say.push('Slush grabs your skis and tires your legs.');
  if (w >= 25) say.push(high ? (w >= 40 ? 'Very windy near the top, enough to push you around.' : 'Windy near the top.') : r.top < 2480 ? 'Lower down and more sheltered from the wind.' : ''); if (flat && snowing) say.push('Snowfall and flat light hide the bumps.'); else if (flat && s.top >= 18) say.push('Flat light makes the slope harder to read.');
  return { v, word: GRADES[grade(v)][1], say: say.filter(Boolean), more, like: like(v), versus: versus(r.diff, v), usual: sayLike(r.diff, v) };
}
