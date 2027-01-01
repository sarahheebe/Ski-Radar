// Where a run is drawn. A run that joins another stops at the other's edge, and two that lie side by side share one line between them, so no run is painted over its neighbour.
// How far each side reaches is worked out when the site is built (tools/map/edges.mjs) and stored as two characters every few metres; here they are read back.
const STEP = 8, gauss = (a, s) => { const r = Math.ceil(2.5 * s), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))); return a.map((_, i) => { let v = 0, w = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q < 0 || q >= a.length) continue; v += a[q] * k[j + r]; w += k[j + r]; } return v / w; }); };

/** A line at even steps: [x, y, half-width, metres from the start, across x, across y]. */
export function fine(L) {
  const w = gauss(L.p.map((p) => p[2]), 1.4), n = Math.max(1, Math.round(L.len / STEP)), o = []; let k = 1;
  for (let i = 0; i <= n; i++) { const s = (L.len * i) / n; while (k < L.s.length - 1 && L.s[k] < s) k++; const f = Math.max(0, Math.min(1, (s - L.s[k - 1]) / (L.s[k] - L.s[k - 1] || 1))), a = L.p[k - 1], b = L.p[k]; o.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, w[k - 1] + (w[k] - w[k - 1]) * f, s, 0, 0]); }
  // the corners of the traced line are rounded a little, so that neither side is kinked
  for (let q = 0; q < 2; q++) { const c = o.map((p) => [p[0], p[1]]); for (let i = 1; i < o.length - 1; i++) { o[i][0] = (c[i - 1][0] + 2 * c[i][0] + c[i + 1][0]) / 4; o[i][1] = (c[i - 1][1] + 2 * c[i][1] + c[i + 1][1]) / 4; } }
  o.forEach((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(o.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; p[4] = -dy / l; p[5] = dx / l; }); return o;
}
/** Two characters say how far a run reaches to either side, as a share of its half-width from -1 to 1; a blank means it is not drawn here. */
export const pack = (a, b) => (a == null ? '  ' : [a, b].map((v) => String.fromCharCode(35 + Math.round((Math.max(-1, Math.min(1, v)) + 1) * 45))).join('')), unpack = (c, i) => (c.charCodeAt(2 * i) === 32 ? null : [0, 1].map((k) => (c.charCodeAt(2 * i + k) - 35) / 45 - 1));

/** How deep either side of a run lies in one that it flows into, by step: 1 well outside, 0.5 at the other's edge, 0 where nothing of this one is left. */
function depths(fade) { const o = new Map(); if (fade) for (const s of fade.split(';')) { const [k, v] = s.split(':'); for (let i = 0; 2 * i < v.length; i++) o.set(parseInt(k, 36) + i, [parseInt(v[2 * i], 36) / 35, parseInt(v[2 * i + 1], 36) / 35]); } return o; }

/** Where another run goes over this one in the middle: the stretch that is missing there, at its full width, for days when that other run is closed. */
export function gaps(L, code, fade) {
  if (!code) return []; const F = fine(L), dim = depths(fade), see = F.map((_, i) => { const d = dim.get(i); return d && d[0] < 0.5 && d[1] < 0.5 ? null : unpack(code, i); }), full = (i) => see[i] && see[i][0] > 0.94 && see[i][1] > 0.94, o = []; let last = -1;
  F.forEach((_, i) => { if (!see[i]) return; if (last >= 0 && i - last > 1) { let a = last, b = i; for (let k = 0; k < 6 && a > 0 && see[a - 1] && !full(a); k++) a--; for (let k = 0; k < 6 && b < F.length - 1 && see[b + 1] && !full(b); k++) b++; for (let k = 0; k < 2; k++) { if (see[a - 1]) a--; if (see[b + 1]) b++; } /* over the rounded corners of the ends */ o.push(F.slice(a, b + 1).map((p) => [p[0], p[1], p[2], p[3]])); } last = i; }); return o;
}

/** The way a run goes on past one of its ends. */
export const onward = (p, far) => (far ? [p[6], -p[5]] : [-p[6], p[5]]);
/** The corners of an end, rounded: where along the last few metres, and how much narrower. */
const CORNER = [1, 0.62, 0.32, 0.12, 0].map((t) => [t, 1 - Math.sqrt(Math.max(0, 1 - (1 - t) ** 2))]);
/** Finishes the end of a piece: `on` metres further, up to what lies there, and with rounded corners where nothing lies against it. */
function tip(l, far, on, soft, fade) {
  const at = (k) => l[far ? l.length - 1 - k : k], a = at(0), b = at(1), [ux, uy] = onward(a, far), r = Math.min(a[2] * 0.6, 7, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.9), put = (d, w) => { const q = [a[0] + ux * d, a[1] + uy * d, w, a[3], a[4], a[5], a[6], ...(fade ? [0, 0] : [a[7], a[8]])]; far ? l.push(q) : l.unshift(q); };
  if (!soft) { if (on) put(on, a[2]); if (fade) { const m = l.length; let d = 0; for (let k = 0; k < m; k++) { const i = far ? m - 1 - k : k, j = far ? i + 1 : i - 1; if (k) d += Math.hypot(l[i][0] - l[j][0], l[i][1] - l[j][1]); if (d >= 15) break; for (const e of [7, 8]) if (!k || l[i][e] < 0.5) l[i][e] = Math.min(l[i][e], d / 30); } } return; } if (on < r) far ? l.pop() : l.shift(); for (const [t, w] of CORNER) put(on - r * t, a[2] - r * w);
}
/** The pieces of a line to draw: lists of [x, y, half-width, metres, step, across x, across y], each with `round` telling which ends get a rounded cap. Every slice
 *  stays square to the run itself, also where a neighbour takes a part of it: so a run that meets another at an angle ends along its edge, without a kink. `code` says how far each side reaches, `tips` how each piece ends. */
export function pieces(L, code, tips, fade) {
  const dim = depths(fade);
  const F = fine(L), out = []; let now = null; F.forEach((p, i) => { const e = code ? unpack(code, i) : [1, 1]; if (!e) { now = null; return; } const a = e[0] * p[2], b = e[1] * p[2], m = (b - a) / 2; if (!now) out.push((now = [])); now.push([p[0] + p[4] * m, p[1] + p[5] * m, Math.max(0.4, (a + b) / 2), p[3], i, p[4], p[5], ...(dim.get(i) ?? [1, 1])]); });
  return out.filter((l) => l.length > 1).map((l, q) => { const round = [l[0][4] === 0 && (!code || code[0] === '}' && code[1] === '}'), l[l.length - 1][4] === F.length - 1 && (!code || code.slice(-2) === '}}')]; if (tips) for (const e of [0, 1]) if (!round[e]) tip(l, e, parseInt(tips[q * 4 + e * 2], 36), +tips[q * 4 + e * 2 + 1], !!fade && l[e ? l.length - 1 : 0][7] + l[e ? l.length - 1 : 0][8] < 1.2); return Object.assign(l, { round }); });
}
