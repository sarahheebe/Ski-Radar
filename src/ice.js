// What the numbers mean: words, colours and times. There is one fixed scale, from all slush through soft snow to all ice, the same everywhere on the page.
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), list = (s) => s.split(' ').map(hex);
// One set of colours, day and night, on the mountain and in every list. Eleven stops, ten percent apart; each step looks as large as the next (measured in OKLab).
const ICE = list('#78dbe4 #66c9f0 #61b4f5 #649ef7 #7886f4 #9070ef #ab5ee3 #c64fcf #d847ae #dd3a8a #d22a62'), SLUSH = list('#78dbe4 #a3e4e2 #c8ecdf #eaebc5 #fee3a4 #ffd379 #ffbe5f #fea948 #f9933b #f27e32 #e9682c');
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const on = (R, v) => { const x = clamp(v, 0, 1) * 10, k = Math.min(9, Math.floor(x)); return blend(R[k], R[k + 1], x - k); };
/** Everything lies on one line: ice counts up from zero, slush counts down from it, and zero is soft, dry snow. Hardly any stretch is ever both (0.2 percent of all hours). */
export const level = (p, s = 0) => (s > p ? -s : p);
/** The colour of a level, -1 (all slush) to 1 (all ice). */
export const tint = (v) => (v < 0 ? on(SLUSH, -v) : on(ICE, v));
/** The same, quickly: red, green and blue of 2001 levels in a row. */
export const PAINT = (() => { const o = new Uint8Array(2001 * 3); for (let i = 0; i <= 2000; i++) o.set(tint(i / 1000 - 1).map(Math.round), i * 3); return o; })();
export const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`, hue = (v) => css(tint(v));
/** Colour stops for a blend through levels at places 0 to 1. Between two of them it follows the line, so it never shows a colour that is not on the scale. */
export function stops(l) { const o = []; l.forEach(([x, v], i) => { if (i) { const [a, u] = l[i - 1], n = Math.min(24, Math.ceil(Math.abs(v - u) / 0.06)); for (let k = 1; k < n; k++) o.push([a + ((x - a) * k) / n, hue(u + ((v - u) * k) / n)]); } o.push([x, hue(v)]); }); return o; }
export const sweep = (l) => `linear-gradient(90deg,${stops(l).map(([x, c]) => `${c} ${(100 * x).toFixed(1)}%`).join(',')})`;
/** Where a level lies on the whole scale, 0 to 1 from slush to ice. Slush has a third of it. */
export const place = (v) => (v < 0 ? 0.35 * (1 + v) : 0.35 + 0.65 * v);
const whole = (a, b) => Array.from({ length: 21 }, (_, i) => a + ((b - a) * i) / 20);
export const ramp = sweep(whole(0, 1).map((v) => [v, v])), both = sweep(whole(-1, 1).map((v) => [place(v), v])), tall = both.replace('90deg', '180deg');

/** Opens the packed answer: ice, slush and kind of snow for each stretch and hour, and for each run. */
export function open(d, runs) {
  const n = d.n, Z = d.ice.length / n, P = new Float32Array(Z * n), C = new Uint8Array(Z * n), W = new Float32Array(Z * n), V = new Float32Array(Z * n), fine = (s, i) => (s.charCodeAt(i) - 35) / 90;
  for (let i = 0; i < P.length; i++) { const v = d.ice.charCodeAt(i) - 35; C[i] = v % 5; P[i] = d.iceP ? fine(d.iceP, i) : Math.floor(v / 5) / 17; W[i] = d.slushP ? fine(d.slushP, i) : C[i] === 4 ? 0.5 : 0; V[i] = level(P[i], W[i]); }
  const D = { ...d, P, C, W, V, status: runs.map((r, i) => (d.runs ? +d.runs[i][0] : 1)), groomed: runs.map((r, i) => (d.runs ? +d.runs[i][1] : 0)), rp: new Float32Array(runs.length * n), rs: new Float32Array(runs.length * n), rv: new Float32Array(runs.length * n), rc: new Uint8Array(runs.length * n) };
  // a run is as icy (or slushy) as the middle between its average and its worst stretch
  runs.forEach((r, i) => { for (let h = 0; h < n; h++) { let a = 0, b = 0, p1 = 0, s1 = 0; const c = [0, 0, 0, 0, 0]; for (let k = r.first; k < r.first + r.count; k++) { const p = P[k * n + h], s = W[k * n + h]; a += p; b += s; if (p > p1) p1 = p; if (s > s1) s1 = s; c[C[k * n + h]]++; } D.rp[i * n + h] = (a / r.count + p1) / 2; D.rs[i * n + h] = (b / r.count + s1) / 2; D.rv[i * n + h] = level(D.rp[i * n + h], D.rs[i * n + h]); c[3] = 0; let q = 1; for (const k of [1, 2, 0, 4]) if (c[k] > c[q]) q = k; D.rc[i * n + h] = q; } });
  return D;
}
export const isOpen = (s) => s >= 1 && s <= 3;
export function at(D, i, h) { const a = Math.max(0, Math.min(D.n - 1, Math.floor(h))), b = Math.min(D.n - 1, a + 1), f = h - a, o = i * D.n; const g = (R) => R[o + a] * (1 - f) + R[o + b] * f; return { v: g(D.rv), p: g(D.rp), s: g(D.rs), c: D.rc[o + (f < 0.5 ? a : b)], why: D.why[i][f < 0.5 ? a : b] }; }
/** As shown: a whole percent. */
export const pct = (v) => clamp(Math.round(100 * v), 0, 100);
/** The names along both scales, from the percent where each begins. */
export const ICES = [[0, 'Soft and grippy'], [10, 'Packed'], [20, 'Firm'], [30, 'Hard packed'], [40, 'Icy spots'], [50, 'Icy patches'], [60, 'Mostly icy'], [70, 'Icy'], [80, 'Very icy'], [90, 'Solid ice']];
export const SLUSHES = [[15, 'Some slush'], [35, 'Slushy'], [60, 'Very slushy'], [80, 'Deep slush']];
const name = (L, v) => { let w = L[0][1]; for (const [a, q] of L) if (v >= a) w = q; return w; };
/** The depth of the mush behind a slush level, in centimetres. */
export const soaked = (s) => 11.2 * (-Math.log(1 - Math.min(0.98, s))) ** (1 / 0.82);
/** A level as shown: which side of zero it is on, and how far in whole percent. */
export const mark = ({ v }) => { const n = pct(Math.abs(v)); return v < 0 && n ? ['Slush', n] : ['Ice', n]; };
/** The number beside the word in a list: a trace of slush is nothing worth a number, and would read as ice. */
export const shown = (q) => { const [k, n] = mark(q); return k === 'Slush' && n < 15 ? 0 : n; };
export const word = (q) => { const [k, n] = mark(q); return k === 'Slush' ? (n >= 15 ? name(SLUSHES, n) : 'Soft') : n >= 10 ? name(ICES, n) : q.c === 0 ? 'Powder' : 'Soft'; };

const WHY = { R: 'Thawed, then froze hard again', M: 'Machine-made snow, packed hard', O: 'An old frozen layer is showing through', W: 'Soaked deep down', T: 'Melting in the sun', H: 'Melting in the warm air', B: 'Soaked by rain', Z: 'Still wet, but starting to freeze', S: 'Softening as it warms', P: 'New snow on top', N: 'A little new snow over packed snow', D: 'Cold, dry, packed snow', F: 'Packed hard by skiers' };
export function because(code, groomed, today) { const s = WHY[code] ?? ''; return groomed && today && /[DFNRM]/.test(code) ? `${s}. Groomed overnight.` : `${s}.`; }

const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'long' }), TIME = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric' }), TM = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', minute: '2-digit' }), KEY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }), H24 = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', hourCycle: 'h23' });
const WD = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'short' });
export const dayShort = (ms) => WD.format(ms);
export const hourOf = (ms) => +H24.format(ms) % 24, clock = (ms, m = false) => (m ? TM : TIME).format(ms), dayKey = (ms) => KEY.format(ms);
export function dayName(ms, now = Date.now()) { const k = dayKey(ms); return k === dayKey(now) ? 'Today' : k === dayKey(now + 864e5) ? 'Tomorrow' : k === dayKey(now - 864e5) ? 'Yesterday' : DAY.format(ms); }
/** The same inside a sentence: today and tomorrow are small, Thursday keeps its capital. */
export const dayWord = (ms) => dayName(ms).replace(/^To|^Yes/, (w) => w.toLowerCase());

/** When this run next softens or freezes, if it does within a day of the hour shown. */
export function turns(D, i, h) {
  const o = i * D.n, a = Math.round(h), icy = (k) => D.rp[o + k] >= 0.45, wet = (k) => D.rs[o + k] >= 0.15 && D.rs[o + k] > D.rp[o + k], out = {}, end = Math.min(D.n - 1, a + 22);
  if (icy(a)) { for (let k = a + 1; k <= end; k++) if (D.rp[o + k] < 0.27) { out[/[PN]/.test(D.why[i][k]) ? 'cover' : /[SWTHBZ]/.test(D.why[i][k]) ? 'soft' : 'less'] = D.t0 + k * 3600e3; break; } }
  else for (let k = a + 1; k <= end; k++) if (icy(k) && icy(Math.min(D.n - 1, k + 1))) { out.hard = D.t0 + k * 3600e3; break; } if (!icy(a) && !wet(a)) for (let k = a + 1; k <= Math.min(end, a + 12); k++) if (wet(k)) { out.warm = D.t0 + k * 3600e3; break; } if (wet(a)) for (let k = a + 1; k <= end; k++) if (!wet(k)) { out.dry = D.t0 + k * 3600e3; break; }
  return out;
}
