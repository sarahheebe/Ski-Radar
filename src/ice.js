// What the numbers mean: words, colours and times. Ice is one fixed scale, 0 to 10, the same everywhere on the page.
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), RAMP = {
  light: [[0, '#6fd3e4'], [0.2, '#74bfee'], [0.4, '#7f9ef2'], [0.6, '#9582ea'], [0.8, '#b768d4'], [1, '#c4398f']],
  dark: [[0, '#7fe6ee'], [0.2, '#7bc9fb'], [0.4, '#88a8ff'], [0.6, '#a68eff'], [0.8, '#d082f4'], [1, '#ff6fbf']],
};
/** Slush: from the same blue-green into gold. */
const MELT = {
  light: [[0, '#6fd3e4'], [0.15, '#b9e3cf'], [0.3, '#f3e2a4'], [0.5, '#ffd07a'], [0.75, '#ffb257'], [1, '#f8923f']],
  dark: [[0, '#7fe6ee'], [0.15, '#bcead2'], [0.3, '#f2e09a'], [0.5, '#ffcf74'], [0.75, '#ffb04f'], [1, '#ff8f3d']],
};
for (const R of [RAMP, MELT]) for (const k in R) R[k] = R[k].map(([a, b]) => [a, hex(b)]);
const POW = hex('#b9f0f4'), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const on = (R, v) => { let k = 1; while (k < R.length - 1 && R[k][0] < v) k++; const a = R[k - 1], b = R[k]; return blend(a[1], b[1], Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])))); };
/** The colour of ice `p` and slush `s`, both 0 to 1; `cls` 0 is untouched new snow. `look` is 'light' or 'dark', or a number between the two (0 day, 1 night). */
export function tint(p, s = 0, cls = 1, look = 'light') {
  if (typeof look === 'number') { if (look > 0.01 && look < 0.99) return blend(tint(p, s, cls, 'light'), tint(p, s, cls, 'dark'), look); look = look > 0.5 ? 'dark' : 'light'; }
  const c = blend(on(RAMP[look], p), on(MELT[look], s), Math.max(0, Math.min(1, (s - p) * 5 + 0.5))); return cls === 0 && p < 0.2 && s < 0.1 ? blend(c, POW, 0.62) : c;
}
export const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`;
export const ramp = (look) => `linear-gradient(90deg,${RAMP[look].map(([a, c]) => `${css(c)} ${a * 100}%`).join(',')})`;
export const melt = (look) => `linear-gradient(90deg,${MELT[look].map(([a, c]) => `${css(c)} ${a * 100}%`).join(',')})`;
/** Both scales in one: slush runs out to the left, ice to the right. */
export const both = (look) => `linear-gradient(90deg,${[...MELT[look].slice(1).reverse().map(([a, c]) => `${css(c)} ${40 * (1 - a)}%`), ...RAMP[look].map(([a, c]) => `${css(c)} ${40 + 60 * a}%`)].join(',')})`;

/** Opens the packed answer: ice level and kind of snow for each stretch and hour, and for each run. */
export function open(d, runs) {
  const n = d.n, Z = d.ice.length / n, P = new Float32Array(Z * n), C = new Uint8Array(Z * n), W = new Float32Array(Z * n); for (let i = 0; i < P.length; i++) { const v = d.ice.charCodeAt(i) - 35; P[i] = Math.floor(v / 5) / 17; C[i] = v % 5; W[i] = d.slush ? (d.slush.charCodeAt(i) - 35) / 17 : C[i] === 4 ? 0.5 : 0; }
  const D = { ...d, P, C, W, status: runs.map((r, i) => (d.runs ? +d.runs[i][0] : 1)), groomed: runs.map((r, i) => (d.runs ? +d.runs[i][1] : 0)), rp: new Float32Array(runs.length * n), rs: new Float32Array(runs.length * n), rc: new Uint8Array(runs.length * n) };
  runs.forEach((r, i) => { for (let h = 0; h < n; h++) { let s = 0, m = 0, a = 0, b0 = 0; const c = [0, 0, 0, 0, 0]; for (let k = r.first; k < r.first + r.count; k++) { const p = P[k * n + h], w = W[k * n + h]; s += p; a += w; if (p > m) m = p; if (w > b0) b0 = w; c[C[k * n + h]]++; } D.rp[i * n + h] = (s / r.count + m) / 2; D.rs[i * n + h] = (a / r.count + b0) / 2; c[3] = 0; let b = 1; for (const q of [1, 2, 0, 4]) if (c[q] > c[b]) b = q; D.rc[i * n + h] = b; } });
  return D;
}
export const isOpen = (s) => s >= 1 && s <= 3;
export function at(D, i, h) { const a = Math.max(0, Math.min(D.n - 1, Math.floor(h))), b = Math.min(D.n - 1, a + 1), f = h - a, o = i * D.n; return { p: D.rp[o + a] * (1 - f) + D.rp[o + b] * f, s: D.rs[o + a] * (1 - f) + D.rs[o + b] * f, c: D.rc[o + (f < 0.5 ? a : b)], why: D.why[i][f < 0.5 ? a : b] }; }
/** The level as shown: a whole number from 0 to 10. */
export const level = (p) => Math.max(0, Math.min(10, Math.round(p * 10)));
export const SCALE = [[0, 1, 'Grippy', 'Powder or soft packed snow'], [2, 3, 'Firm', 'Packed hard, but edges hold'], [4, 5, 'Some ice', 'Frozen or scraped patches'], [6, 7, 'Icy', 'Frozen hard most of the way'], [8, 9, 'Very icy', 'A solid frozen crust'], [10, 10, 'Solid ice', 'Soaked, then frozen hard. Rare.']];
/** Slush on the same kind of scale: how deep the snow is soaked. */
export const MUSH = [[9, 10, 'Deep slush', 'Soaked a foot down'], [7, 8, 'Very slushy', 'Soaked four inches down'], [4, 6, 'Slushy', 'The top two inches are soaked'], [2, 3, 'Some slush', 'The top inch is getting wet']];
/** The depth behind a slush level, in centimetres. */
export const soaked = (s) => -8 * Math.log(1 - Math.min(0.976, s));
/** What a skier meets first: slush when there is more of it than ice, and enough to notice. */
export const mush = (v) => level(v.s ?? 0) >= 2 && (v.s ?? 0) > v.p;
export const word = (v) => { const l = level(v.p), w = level(v.s ?? 0); return mush(v) ? (w >= 9 ? 'Deep slush' : w >= 7 ? 'Very slushy' : w >= 4 ? 'Slushy' : 'Some slush') : l >= 10 ? 'Solid ice' : l >= 8 ? 'Very icy' : l >= 6 ? 'Icy' : l >= 4 ? 'Some ice' : v.c === 0 && l < 2 ? 'Powder' : l >= 2 ? 'Firm' : 'Soft'; };
/** The number that goes with the word, and which scale it is on. */
export const mark = (v) => (mush(v) ? ['Slush', level(v.s)] : ['Ice', level(v.p)]);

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
