// What the numbers mean: words, colours and times. Ice is one fixed scale, 0 to 10, the same everywhere on the page.
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), RAMP = {
  light: [[0, '#6fd3e4'], [0.2, '#74bfee'], [0.4, '#7f9ef2'], [0.6, '#9582ea'], [0.8, '#b768d4'], [1, '#c4398f']],
  dark: [[0, '#7fe6ee'], [0.2, '#7bc9fb'], [0.4, '#88a8ff'], [0.6, '#a68eff'], [0.8, '#d082f4'], [1, '#ff6fbf']],
};
for (const k in RAMP) RAMP[k] = RAMP[k].map(([a, b]) => [a, hex(b)]);
const WET = hex('#ffc27a'), POW = hex('#b9f0f4'), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/** `look` is 'light' or 'dark', or a number between the two (0 day, 1 night). */
export function tint(p, cls, look = 'light') { if (typeof look === 'number') { if (look > 0.01 && look < 0.99) return blend(tint(p, cls, 'light'), tint(p, cls, 'dark'), look); look = look > 0.5 ? 'dark' : 'light'; } const R = RAMP[look]; let k = 1; while (k < R.length - 1 && R[k][0] < p) k++; const a = R[k - 1], b = R[k], t = Math.max(0, Math.min(1, (p - a[0]) / (b[0] - a[0]))); let c = blend(a[1], b[1], t); if (cls === 4) c = blend(c, WET, 0.88 * (1 - p)); else if (cls === 0 && p < 0.2) c = blend(c, POW, 0.62); return c; }
export const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`;
export const ramp = (look) => `linear-gradient(90deg,${RAMP[look].map(([a, c]) => `${css(c)} ${a * 100}%`).join(',')})`;

/** Opens the packed answer: ice level and kind of snow for each stretch and hour, and for each run. */
export function open(d, runs) {
  const n = d.n, Z = d.ice.length / n, P = new Float32Array(Z * n), C = new Uint8Array(Z * n); for (let i = 0; i < P.length; i++) { const v = d.ice.charCodeAt(i) - 35; P[i] = Math.floor(v / 5) / 17; C[i] = v % 5; }
  const D = { ...d, P, C, status: runs.map((r, i) => (d.runs ? +d.runs[i][0] : 1)), groomed: runs.map((r, i) => (d.runs ? +d.runs[i][1] : 0)), rp: new Float32Array(runs.length * n), rc: new Uint8Array(runs.length * n) };
  runs.forEach((r, i) => { for (let h = 0; h < n; h++) { let s = 0, m = 0; const c = [0, 0, 0, 0, 0]; for (let k = r.first; k < r.first + r.count; k++) { const p = P[k * n + h]; s += p; if (p > m) m = p; c[C[k * n + h]]++; } D.rp[i * n + h] = (s / r.count + m) / 2; c[3] = 0; let b = 1; for (const q of [1, 2, 0, 4]) if (c[q] > c[b]) b = q; D.rc[i * n + h] = b; } });
  return D;
}
export const isOpen = (s) => s >= 1 && s <= 3;
export function at(D, i, h) { const a = Math.max(0, Math.min(D.n - 1, Math.floor(h))), b = Math.min(D.n - 1, a + 1), f = h - a, o = i * D.n; return { p: D.rp[o + a] * (1 - f) + D.rp[o + b] * f, c: D.rc[o + (f < 0.5 ? a : b)], why: D.why[i][f < 0.5 ? a : b] }; }
/** The level as shown: a whole number from 0 to 10. */
export const level = (p) => Math.max(0, Math.min(10, Math.round(p * 10)));
export const SCALE = [[0, 1, 'Grippy', 'Powder or soft packed snow'], [2, 3, 'Firm', 'Packed hard, but edges hold'], [4, 5, 'Some ice', 'Frozen or scraped patches'], [6, 7, 'Icy', 'Frozen hard most of the way'], [8, 9, 'Very icy', 'A solid frozen crust'], [10, 10, 'Solid ice', 'Soaked, then frozen hard. Rare.']];
export const word = (p, c) => { const l = level(p); return l >= 10 ? 'Solid ice' : l >= 8 ? 'Very icy' : l >= 6 ? 'Icy' : l >= 4 ? 'Some ice' : c === 4 ? 'Slushy' : c === 0 && l < 2 ? 'Powder' : l >= 2 ? 'Firm' : 'Soft'; };

const WHY = { R: 'Thawed, then froze hard again', M: 'Machine-made snow, packed hard', O: 'An old frozen layer is showing through', W: 'Wet all the way down', S: 'Softening as it warms', P: 'New snow on top', N: 'A little new snow over packed snow', D: 'Cold, dry, packed snow', F: 'Packed hard by skiers' };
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
  const o = i * D.n, a = Math.round(h), icy = (k) => D.rp[o + k] >= 0.45, wet = (k) => D.why[i][k] === 'S' || D.why[i][k] === 'W' || D.rc[o + k] === 4, out = {}, end = Math.min(D.n - 1, a + 22);
  if (icy(a)) { for (let k = a + 1; k <= end; k++) if (D.rp[o + k] < 0.27) { out[/[PN]/.test(D.why[i][k]) ? 'cover' : /[SW]/.test(D.why[i][k]) ? 'soft' : 'less'] = D.t0 + k * 3600e3; break; } }
  else for (let k = a + 1; k <= end; k++) if (icy(k) && icy(Math.min(D.n - 1, k + 1))) { out.hard = D.t0 + k * 3600e3; break; } if (!icy(a) && !wet(a)) for (let k = a + 1; k <= Math.min(end, a + 12); k++) if (wet(k)) { out.warm = D.t0 + k * 3600e3; break; }
  return out;
}
