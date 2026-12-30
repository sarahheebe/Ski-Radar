// Everything about one run: the hours ahead, its shape from top to bottom, and the facts a skier would ask for.
import { skier } from './skier.js';
import * as ice from './ice.js';
import { along, mainLine } from './world.js';
import { size } from './size.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DEG = 180 / Math.PI, WAY = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** Values of one run at one hour, straight from the server's answer. */
export function values(D, r, h) { const a = clamp(Math.round(h), 0, D.n - 1), up = clamp(((r.top + r.bottom) / 2 - 2195) / 685, -0.1, 1.2), g = (k, f) => (D[k] ? f(D[k][r.idx].charCodeAt(a) - 35) : null); return { air: g('warm', (v) => v - 40) ?? D.wx.base[a] + (D.wx.top[a] - D.wx.base[a]) * up, snow: g('skin', (v) => v - 40), loose: g('loose', (v) => v / 1.5), sun: g('sunny', (v) => v / 9), wind: D.wx.wind[a], cloud: D.wx.cloud[a], fall: D.wx.snow[a] }; }

/** Writes the name of a line right beside it, at the spot where the other lines (`taken`) leave the most room. */
function name(g, { X, L, R, T, B, n, taken }) {
  const put = []; return (text, col, y) => {
    g.font = '650 11px "Public Sans", system-ui, sans-serif'; const w = g.measureText(text).width, half = w / 2 + 2; let best = null; for (let i = 0; i < n; i++) { const x = X(i); if (x - half < L + 3 || x + half > R - 3) continue; for (const up of [-1, 1]) { const c = y(i) + up * 10; if (c < T + 5 || c > B - 6) continue; let room = 26; for (let j = 0; j < n; j++) { if (Math.abs(X(j) - x) > half + 3) continue; for (const f of taken) room = Math.min(room, Math.abs(f(j) - c)); } for (const q of put) if (Math.abs(q[0] - x) < half + q[2] + 6 && Math.abs(q[1] - c) < 14) room = -9; if (!best || room > best[0] + 0.5) best = [room, x, c]; } } if (!best || best[0] < 5) return;
    put.push([best[1], best[2], half]); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--solid') || '#fff'; g.globalAlpha = 0.85; g.strokeText(text, best[1], best[2]); g.globalAlpha = 1; g.fillStyle = col; g.fillText(text, best[1], best[2]);
  };
}
/** The scale as paint, up and down the chart. */
const level = (g, Y, lo, hi) => { const p = g.createLinearGradient(0, Y(hi), 0, Y(lo)); for (let k = 0; k <= 40; k++) p.addColorStop(k / 40, ice.hue(hi + ((lo - hi) * k) / 40)); return p; };
export const PLOT = { l: 38, r: 12, t: 10, b: 32 }, FONT = '11px "Public Sans", system-ui, sans-serif';
/** The sheet both graphs are drawn on: the same hours across, written below with their days, and a line at the hour being looked at. */
function sheet(c, D, look, h) {
  const w = c.clientWidth / size.f, H = c.clientHeight / size.f, k = Math.min(3, devicePixelRatio || 1) * size.f; if (!w) return null; const pw = Math.round(w * k), ph = Math.round(H * k); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } const g = c.getContext('2d'), st = getComputedStyle(document.documentElement), v = (q) => st.getPropertyValue(q), n = D.n, L = PLOT.l, R = w - PLOT.r, T = PLOT.t, B = H - PLOT.b, X = (x) => L + ((R - L) * x) / (n - 1), o = { g, n, L, R, T, B, X, ink: v('--ink2'), hair: v('--hair'), strong: v('--ink'), warm: look === 'dark' ? '#ffb68a' : '#d9773f', cool: look === 'dark' ? '#9ed0ff' : '#2f62c4', at: clamp(h, 0, n - 1) };
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, H); g.textBaseline = 'alphabetic'; for (let i = 0; i < n; i++) { const t = D.t0 + i * 3600e3, q = ice.hourOf(t); if (q === 0) { g.fillStyle = o.hair; g.fillRect(X(i) - 0.5, T, 1, H - T - 12); g.fillStyle = o.strong; g.font = `650 ${FONT}`; g.textAlign = 'left'; if (X(i) < R - 26) g.fillText(ice.dayShort(t), X(i) + 4, H - 2); } if (q % 6 === 0 && q && X(i) > L + 6 && X(i) < R - 6) { g.fillStyle = o.ink; g.font = `500 ${FONT}`; g.textAlign = 'center'; g.fillText(q === 12 ? 'noon' : ice.clock(t).replace(' ', '').toLowerCase().replace('m', ''), X(i), H - 14); } }
  /** The axis at the left, and a line across with its number there. */
  o.axis = () => { g.fillStyle = o.ink; g.globalAlpha = 0.55; g.fillRect(L - 0.5, T, 1, B - T); g.globalAlpha = 1; };
  o.rule = (y, text) => { g.fillStyle = o.hair; g.fillRect(L, Math.round(y) - 0.5, R - L, 1); g.fillStyle = o.ink; g.globalAlpha = 0.55; g.fillRect(L - 4, Math.round(y) - 0.5, 4, 1); g.globalAlpha = 1; g.font = `500 ${FONT}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(text, L - 7, y); };
  /** The line at the hour on the clock, with a dot on each curve: [height, colour]. */
  o.hour = (l) => { const x = X(o.at); g.fillStyle = o.strong; g.fillRect(x - 0.75, T - 4, 1.5, B - T + 8); for (const [y, col] of l) { g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 2; g.strokeStyle = o.strong; g.stroke(); } };
  return o;
}
const between = (f, h, n) => { const a = Math.floor(clamp(h, 0, n - 2)); return f(a) + (f(a + 1) - f(a)) * clamp(h - a, 0, 1); };
/** Ice and slush by the hour: one line in the colours of the scale, ice above zero and slush below it. */
export function hours(c, { D, run, h, look }) {
  const s = sheet(c, D, look, h); if (!s) return; const { g, n, L, R, T, B, X, ink } = s, U = Array.from({ length: n }, (_, i) => D.rv[run.idx * n + i]), low = Math.min(...U) < -0.08 ? -1 : 0, Y = (p) => B - ((B - T) * (p - low)) / (1 - low), paint = level(g, Y, low, 1);
  for (const [p, w] of low ? [[1, 'Ice'], [0.5, ''], [0, 'Soft'], [-0.5, ''], [-1, 'Slush']] : [[1, 'Ice'], [0.75, ''], [0.5, ''], [0.25, ''], [0, 'Soft']]) s.rule(Y(p), w); s.axis();
  const path = () => { g.beginPath(); g.moveTo(X(0), Y(U[0])); for (let i = 1; i < n; i++) { const m = (X(i - 1) + X(i)) / 2; g.bezierCurveTo(m, Y(U[i - 1]), m, Y(U[i]), X(i), Y(U[i])); } }; path(); g.lineTo(R, Y(0)); g.lineTo(L, Y(0)); g.closePath(); g.fillStyle = paint; g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1; path(); g.strokeStyle = paint; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(); if (low) { g.fillStyle = ink; g.globalAlpha = 0.5; g.fillRect(L, Math.round(Y(0)) - 0.5, R - L, 1); g.globalAlpha = 1; }
  const p = between((i) => U[i], s.at, n); s.hour([[Y(p), ice.hue(p)]]);
}
/** The temperature of the air and of the snow's surface by the hour, with a fine line where water freezes; along the bottom, sunshine on the run and falling snow. */
export function degrees(c, { D, run, h, look, unit }) {
  const s = sheet(c, D, look, h); if (!s) return; const { g, n, L, R, T, B, X, warm, cool } = s, F = (t) => (unit === 'C' ? (t - 32) / 1.8 : t), V = Array.from({ length: n }, (_, i) => values(D, run, i)), snow = V[0].snow != null, all = V.flatMap((q) => (snow ? [F(q.air), F(q.snow)] : [F(q.air)])), step = unit === 'C' ? 5 : 10; let lo = Math.floor((Math.min(...all) - 1) / step) * step, hi = Math.ceil((Math.max(...all) + 1) / step) * step; if (hi - lo < 2 * step) lo -= step;
  const Y = (t) => B - ((B - T) * (t - lo)) / (hi - lo), jump = Math.ceil((hi - lo) / step / 4) * step, zero = unit === 'C' ? 0 : 32; for (let t = lo; t <= hi; t += jump) s.rule(Y(t), `${t}°`); s.axis();
  for (let i = 0; i < n - 1; i++) { const q = V[i], bar = (col, a) => { g.globalAlpha = a; g.fillStyle = col; g.fillRect(X(i), B + 3, X(i + 1) - X(i) + 0.5, 5); g.globalAlpha = 1; }; if (q.sun > 0.08) bar(look === 'dark' ? '#ffd479' : '#f5b93c', 0.25 + 0.75 * q.sun); if (q.fall > 0.25) bar(cool, clamp(q.fall / 2, 0.3, 1)); }
  if (zero > lo && zero < hi) { g.strokeStyle = cool; g.globalAlpha = 0.45; g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(L, Y(zero)); g.lineTo(R, Y(zero)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  const line = (f, col, dash) => { g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(X(i), Y(F(f(V[i])))); g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.setLineDash(dash); g.stroke(); g.setLineDash([]); }, now = (f) => Y(F(between((i) => f(V[i]), s.at, n))); if (snow) line((q) => q.snow, cool, [4, 3]); line((q) => q.air, warm, []);
  s.hour([...(snow ? [[now((q) => q.snow), cool]] : []), [now((q) => q.air), warm]]);
}
/** A temperature hour by hour, with its exact number over every hour: a strip to slide through. `which` is air or snow. */
export const COL = 36;
export function strip(c, { D, run, h, look, unit, which }) {
  const n = D.n, w = n * COL, H = (c.parentNode.clientHeight - 2) / size.f, k = Math.min(2, devicePixelRatio || 1) * size.f, pw = Math.round(w * k), ph = Math.round(H * k); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } c.style.width = `${w * size.f}px`; c.style.height = `${H * size.f}px`; const g = c.getContext('2d'), st = getComputedStyle(document.documentElement), v = (q) => st.getPropertyValue(q), ink = v('--ink2'), hair = v('--hair'), strong = v('--ink'), col = which === 'air' ? (look === 'dark' ? '#ffb68a' : '#d9773f') : look === 'dark' ? '#9ed0ff' : '#2f62c4', X = (i) => (i + 0.5) * COL, T = 30, B = H - 42;
  const F = (t) => (unit === 'C' ? (t - 32) / 1.8 : t), A = Array.from({ length: n }, (_, i) => { const q = values(D, run, i); return F(which === 'air' ? q.air : q.snow ?? q.air); }), lo = Math.min(...A), hi = Math.max(...A), Y = (t) => B - ((B - T) * (t - lo)) / (hi - lo || 1), sel = Math.round(clamp(h, 0, n - 1)), zero = unit === 'C' ? 0 : 32;
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = v('--hov'); g.beginPath(); g.roundRect(sel * COL + 2, 4, COL - 4, H - 8, 9); g.fill(); for (let i = 0; i < n; i++) if (ice.hourOf(D.t0 + i * 3600e3) === 0) { g.fillStyle = hair; g.fillRect(i * COL - 0.5, 6, 1, H - 12); }
  if (zero > lo && zero < hi) { g.strokeStyle = col; g.globalAlpha = 0.5; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, Y(zero)); g.lineTo(w, Y(zero)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  const path = () => { g.beginPath(); g.moveTo(X(0), Y(A[0])); for (let i = 1; i < n; i++) { const m = (X(i - 1) + X(i)) / 2; g.bezierCurveTo(m, Y(A[i - 1]), m, Y(A[i]), X(i), Y(A[i])); } }; path(); g.lineTo(X(n - 1), B + 6); g.lineTo(X(0), B + 6); g.closePath(); g.globalAlpha = 0.16; g.fillStyle = col; g.fill(); g.globalAlpha = 1; path(); g.strokeStyle = col; g.lineWidth = 2.4; g.stroke();
  for (let i = 0; i < n; i++) { const t = D.t0 + i * 3600e3, q = ice.hourOf(t), x = X(i), y = Y(A[i]); g.fillStyle = col; g.beginPath(); g.arc(x, y, i === sel ? 4.6 : 3, 0, 7); g.fill(); if (i === sel) { g.lineWidth = 2; g.strokeStyle = strong; g.stroke(); } g.font = `${i === sel ? 700 : 600} 13px "Public Sans", system-ui, sans-serif`; g.fillStyle = strong; g.fillText(`${Math.round(A[i])}°`, x, y - 10); g.font = `${q === 0 ? 700 : 500} ${FONT}`; g.fillStyle = q === 0 ? strong : ink; g.fillText(q === 0 ? ice.dayShort(t) : q === 12 ? 'noon' : ice.clock(t).replace(' ', '').toLowerCase().replace('m', ''), x, H - 11); }
}
export const hourAt = (c, x, n) => { const b = c.getBoundingClientRect(); return clamp((((x - b.left) / size.f - PLOT.l) / (b.width / size.f - PLOT.l - PLOT.r)) * (n - 1), 0, n - 1); };

/** Steepness in degrees `s` metres down the line, measured over 40 metres: everywhere the same way, so the steepest pitch is the steepest number anyone can find. */
function pitch(W, L, s) { const g = Math.min(20, L.len / 6), a = Math.max(0, s - g), b = Math.min(L.len, s + g), u = along(L, a), d = along(L, b); return Math.max(0, Math.atan((W.at(u.x, u.y) - W.at(d.x, d.y)) / (b - a)) * DEG); }
/** The run from the side: height against distance, coloured by ice, with its steepest pitch marked. */
export function shape(W, r) {
  const L = mainLine(r); if (!W || !L || L.len < 120) return null; const n = 120, P = []; for (let i = 0; i <= n; i++) { const a = along(L, (L.len * i) / n); P.push([(L.len * i) / n, W.at(a.x, a.y)]); } if (P[0][1] < P[n][1]) return null;
  let best = 0, where = 0; for (let i = 0; i <= 600; i++) { const g = pitch(W, L, (L.len * i) / 600); if (g > best) { best = g; where = i / 600; } } return { P, L, W, steep: best, where, mean: Math.atan((P[0][1] - P[n][1]) / L.len) * DEG };
}
/** Height, steepness, ice and slush at a share `q` of the way down. */
export function slopeAt(form, q, D, h) {
  const { L, W } = form, s = q * L.len, a = along(L, s), z = L.zone + Math.min(L.nz - 1, Math.floor(q * L.nz)), i = clamp(Math.round(h), 0, D.n - 1); return { z: W.at(a.x, a.y), steep: Math.min(form.steep, pitch(W, L, s)), p: D.P[z * D.n + i], s: D.W[z * D.n + i], v: D.V[z * D.n + i], c: D.C[z * D.n + i] };
}
export const SIDE = { l: 57, r: 21 };
export function side(c, { D, run, h, look, unit, form, q = null }) {
  const w = c.clientWidth / size.f, H = c.clientHeight / size.f, k = Math.min(3, devicePixelRatio || 1) * size.f; if (!w || !form) return; const pw = Math.round(w * k), ph = Math.round(H * k); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } const g = c.getContext('2d'), st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink2'), strong = st.getPropertyValue('--ink'), hair = st.getPropertyValue('--hair'), { P, L } = form, n = P.length - 1, l = SIDE.l, r = w - SIDE.r, t = 41, b = H - 8, hi = P[0][1], lo = Math.min(...P.map((v) => v[1])), X = (i) => l + ((r - l) * i) / n, Y = (z) => b - ((b - t) * (z - lo)) / (hi - lo || 1), alt = (z) => (unit === 'C' ? `${Math.round(z)} m` : `${(Math.round((z * 3.28084) / 10) * 10).toLocaleString('en-US')}′`), a = Math.round(clamp(h, 0, D.n - 1));
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, H); g.font = '500 11px "Public Sans", system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right'; for (const z of [hi, lo]) { g.fillStyle = hair; g.fillRect(l, Math.round(Y(z)) - 0.5, r - l, 1); g.fillStyle = ink; g.fillText(alt(z), l - 17, Y(z) + (z === lo ? -4 : 9)); }
  const paint = g.createLinearGradient(l, 0, r, 0); for (const [x, c0] of ice.stops(Array.from({ length: L.nz }, (_, v) => [(v + 0.5) / L.nz, D.V[(L.zone + v) * D.n + a]]))) paint.addColorStop(x, c0); const path = () => { g.beginPath(); P.forEach((v, i) => (i ? g.lineTo(X(i), Y(v[1])) : g.moveTo(X(0), Y(v[1])))); }; path(); g.lineTo(r, b + 8); g.lineTo(l, b + 8); g.closePath(); g.fillStyle = paint; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 1; path(); g.lineWidth = 3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = paint; g.stroke();
  const i = form.where * n, z = P[Math.round(i)][1], x = X(i), y = Y(z), at = q == null ? null : clamp(q * n, 0, n); if (at == null || Math.abs(X(at) - x) > 34) { g.fillStyle = strong; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.font = '650 11.5px "Public Sans", system-ui, sans-serif'; g.textAlign = x > r - 90 ? 'right' : 'left'; g.textBaseline = 'alphabetic'; if (at == null || !(X(at) > x && X(at) < x + 118) || x > r - 90) g.fillText(`${Math.round(form.steep)}° steepest`, x + (x > r - 90 ? -7 : 7), Math.max(11, y - 6)); }
  if (at == null) return; const j = Math.min(n - 1, Math.floor(at)), f = at - j, sx = X(at), sy = Y(P[j][1] + (P[j + 1][1] - P[j][1]) * f), u = Math.max(0, j - 2), v = Math.min(n, j + 3), tilt = Math.atan2(Y(P[v][1]) - Y(P[u][1]), X(v) - X(u)); g.strokeStyle = strong; g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(sx, sy + 3); g.lineTo(sx, b + 8); g.stroke(); g.globalAlpha = 1; skier(g, sx, sy - 1.5, tilt, look);
}
/** Runs and lifts that touch the top or the bottom of this one. */
export function around(run, runs, lifts) {
  const ends = run.poly ? [run.axis[0], run.axis[2]] : (() => { const a = run.lines[0].p[0], l = run.lines[run.lines.length - 1].p; return [a, l[l.length - 1]]; })(), touch = (p) => runs.filter((r) => r !== run && r.lines.some((L) => { for (let k = 0; k + 1 < L.p.length; k++) { const a = L.p[k], b = L.p[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < a[2] + 24) return true; } return false; })), lift = (p, end) => (lifts ?? []).filter((l) => { const q = end ? l.p.slice(-2) : l.p.slice(0, 2); return Math.hypot(q[0] - p[0], q[1] - p[1]) < 210; });
  return { from: touch(ends[0]), into: touch(ends[1]), up: lift(ends[0], true), down: lift(ends[1], false) };
}
/** Runs you can ski onto from the top of a lift. */
export function fromTop(l, runs) { const p = l.p.slice(-2), g = l.p.slice(0, 2); return runs.filter((r) => { const heads = r.poly ? [r.axis[0]] : r.lines.map((L) => L.p[0]); return heads.some((h) => Math.hypot(h[0] - p[0], h[1] - p[1]) < 190 && Math.hypot(h[0] - g[0], h[1] - g[1]) > 90); }); }
/** Open runs close by, no harder than one step away, with clearly less ice at this hour. */
export function calmer(run, runs, D, h) { const sum = (v) => Math.max(v.p, v.s), p0 = sum(ice.at(D, run.idx, h)), mid = (r) => [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2], m = mid(run), lv = (d) => [0, 1, 1.5, 2, 3][d]; return runs.filter((r) => r !== run && ice.isOpen(D.status[r.idx]) && Math.abs(lv(r.diff) - lv(run.diff)) <= 1).map((r) => ({ r, v: ice.at(D, r.idx, h), p: sum(ice.at(D, r.idx, h)), d: Math.hypot(mid(r)[0] - m[0], mid(r)[1] - m[1]) })).filter((q) => q.d < 1500 && q.p < p0 - 0.15).sort((a, b) => a.p + a.d / 6000 - b.p - b.d / 6000).slice(0, 3); }
/** The least and the most icy hour while the lifts run, both on one day: the day looked at (hour `h`), or the next one once its lift hours are over. The first such hour counts when several are alike. */
export function picks(D, run, now, h = now) {
  const days = new Map(), from = ice.dayKey(D.t0 + Math.round(h) * 3600e3); let on = false; for (let i = 0; i < D.n; i++) { const t = D.t0 + i * 3600e3, k = ice.dayKey(t), q = ice.hourOf(t); on ||= k === from; if (!on || i < now || q < 9 || q > 16) continue; if (!days.has(k)) days.set(k, []); days.get(k).push([D.rp[run.idx * D.n + i], t]); }
  const o = [...days.values()].find((l) => l.length > 2); if (!o) return null; const a = Math.min(...o.map((x) => x[0])), b = Math.max(...o.map((x) => x[0]));
  return b - a < 0.12 ? null : { lo: o.find((x) => x[0] < a + 0.015), hi: o.find((x) => x[0] > b - 0.015) };
}
/** When direct sun is on the run, on the day being looked at. */
export function sunny(D, run, h) { if (!D.sunny) return null; const day = ice.dayKey(D.t0 + Math.round(h) * 3600e3), on = []; for (let i = 0; i < D.n; i++) if (ice.dayKey(D.t0 + i * 3600e3) === day && D.sunny[run.idx].charCodeAt(i) - 35 >= 3) on.push(i); return { day, on }; }
export const faces = (a) => (a < 0 ? 'several ways' : WAY[Math.round(a / 45) % 8]);
