// Directions from one place, lift or run to another: the two fields, the level, the way and its steps.
import * as ice from './ice.js';
import * as day from './day.js';
import { network, route } from './route.js';
import { kindOf, rank, say } from './spots.js';
import { skier } from './skier.js';
import { size } from './size.js';
import { liftIcon } from './holds.js';
import { along } from './world.js';

/** Hardest rating each level skis, shown by its symbol. */
export const LV = [['beginner', 'Beginner', 0], ['intermediate', 'Intermediate', 1], ['advanced', 'Advanced', 3], ['expert', 'Expert', 4]];
const H = 3600e3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), fold = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), SIDE = { l: 57, r: 21 };
/** A phone's position in metres on this map; good to half a metre over the whole resort. */
const local = (la, lo) => { const e = lo + 111.48, n = la - 40.62; return [2900.16 + 84583.45 * e + 607.4 * n, 2714.04 + 455.24 * e - 110982.83 * n]; };

export function createGo(X) {
  if (!LV.some((l) => l[0] === X.S.go.level)) X.S.go.level = 'intermediate'; const { S, $, svg, badge, esc, put, dist, drop, alt, ms, phone, toast } = X, G = S.go; let net = null, res = null, field = null, on = false, now = 0, out = false, L = null, T = null, opts = [], busy = false, drawn = '', shown = '';

  // ---- what an end of the way is called
  const liftBy = (k) => S.places.lifts.find((l) => l.k === k), spotBy = (i) => S.spots.find((s) => s.i === i) ?? S.peaks.find((s) => s.i === i), same = (a, b) => !!a && !!b && code(a) === code(b);
  const name = (w) => (w.spot ? spotBy(w.spot).n : w.lift ? liftBy(w.lift).n : w.at ? 'My location' : S.runs[w.run].name), kind = (w) => (w.spot ? kindOf(spotBy(w.spot)) : w.lift ? 'Lift' : w.at ? '' : 'Run');
  const icon = (w) => (w.spot ? badge(spotBy(w.spot).t) : w.lift ? `<i class="ld">${svg(liftIcon(liftBy(w.lift)))}</i>` : w.at ? svg('i-here', 'me') : svg('d-' + S.runs[w.run].diff, 'df'));
  const code = (w) => (w.spot ? `p.${w.spot}` : w.lift ? `l.${w.lift}` : w.at ? 'me' : `r.${S.runs[w.run].id}`);
  function read(c) { const m = /^([plr])\.(.+)$/.exec(c ?? ''); if (!m) return null; if (m[1] === 'p') return spotBy(m[2]) ? { spot: m[2] } : null; if (m[1] === 'l') return liftBy(m[2]) ? { lift: m[2] } : null; const i = S.runs.findIndex((r) => r.id === m[2]); return i >= 0 ? { run: i } : null; }

  // ---- finding the way
  const open = (r, part) => { const s = S.D.status[r]; return s === 1 || (s === 2 && part >= 0.24) || (s === 3 && part <= 0.76); }, look1 = (k) => (z, t) => { const D = S.D, h = clamp((t - D.t0) / H, 0, D.n - 1.001), a = Math.floor(h), f = h - a; return D[k][z * D.n + a] * (1 - f) + D[k][z * D.n + a + 1] * f; }, iceAt = look1('P'), wetAt = look1('W');
  function hours(k, t) { const l = S.D.lifts?.[k]; if (!S.D.lifts) { const m = day.midnight(t); return [m + 9 * H, m + 16 * H]; } if (!day.runsNow(l)) return null; return day.hoursOn(l, t) ?? (l.s === 1 ? [t - H, t + H] : null); }
  /** When to set off: at the hour on the clock, or when the first lift next opens. */
  function leave(later = false) { const t = ms(), s = day.span(S.D.lifts, t); if (!later) { if (!s) return { at: t }; if (t < s.first.t + 6e4) return { at: s.first.t, wait: true }; if (t < s.last.t) return { at: t }; } for (let k = 1; k < 5; k++) { const n = day.span(S.D.lifts, day.dayAt(t, k) + 12 * H); if (n) return { at: n.first.t, wait: true, next: true }; } return { at: t }; }
  function solve() {
    res = null; const D = S.D; if (!G.from || !G.to || !net) return; if (!D) { res = { msg: 'Waiting for word on which lifts and runs are open.' }; return; } if (same(G.from, G.to)) { res = { msg: 'That is the same place twice.' }; return; } const { from, to } = G;
    if (to.run !== undefined && !ice.isOpen(D.status[to.run])) { res = { msg: `${name(to)} is closed today.` }; return; }
    const ask = (at, level, avoid = false) => route(net, { from, to, at, level, avoid, open, iceAt, wetAt, hours }), i = LV.findIndex((l) => l[0] === G.level); let at = leave(), fast = ask(at.at, G.level), late = false; if (!fast && !at.next) { const n = leave(true), r = ask(n.at, G.level); if (r) { at = n; fast = r; late = true; } }
    if (!fast) { const up = LV.slice(i + 1).find((l) => ask(at.at, l[0]) || ask(leave(true).at, l[0])); res = { msg: up ? `No open way there for ${G.level === 'beginner' ? 'a beginner' : `an ${G.level} skier`}.` : 'No open way there right now.', up }; return; }
    const mild = ask(at.at, G.level, true) ?? fast; res = { at, late, fast, mild, r: G.avoid ? mild : fast };
  }

  // ---- the way on the mountain
  /** Rounds the corners of a line without moving its ends. */
  const soften = (P) => { for (let k = 0; k < 3; k++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + 2 * p[0] + P[i + 1][0]) / 4, 0, (P[i - 1][2] + 2 * p[2] + P[i + 1][2]) / 4] : p)); return P; };
  function lay() {
    const M = X.M, r = on && !field ? res?.r : null, key = r ? r.steps.map((s) => `${s.kind}${s.run ?? s.lift ?? ''}${Math.round(s.len)}`).join() : '', same = key === drawn; S.way = r ? new Set(r.steps.filter((s) => s.kind === 'ski' && s.run >= 0).map((s) => s.run)) : null; if (!same) halt(); drawn = key; if (!r) { L = T = null; if (same) return false; M?.follow?.(null); M?.route?.(null); M?.show({ onWay: null }); return true; }
    // where each step runs: along the cable on a lift, and everything between two lifts as one soft line on the snow
    for (const s of r.steps) { if (s.kind === 'lift') { const p = M.cable?.(s.lift) ?? s.pts.map(([x, y]) => [x, S.W.at(x, y), y]); s.path = s.back && M.cable ? p.slice().reverse() : p; } else s.path = s.pts.map((p) => p.slice()); }
    for (let i = 0; i < r.steps.length; ) { if (r.steps[i].kind === 'lift') { i++; continue; } let j = i, P = []; const cut = []; while (j < r.steps.length && r.steps[j].kind !== 'lift') { const q = r.steps[j].path; cut.push([P.length, q.length]); P.push(...q); j++; } P = soften(P); cut.forEach(([a, n], k) => { const q = P.slice(a, a + n + (k < cut.length - 1 ? 1 : 0)); r.steps[i + k].path = q.map(([x, , z]) => [x, S.W.at(x, z), z]); }); i = j; }
    walk(r); if (same) return false; now = 0; out = false; M?.follow?.(null); M?.show({ onWay: { runs: S.way, lifts: new Set(r.steps.filter((s) => s.lift && M.liftOf).map((s) => M.liftOf(s.lift))), ends: new Set([G.from.spot, G.to.spot]) } }); M?.route?.(r.steps.map((s) => ({ kind: s.kind, pts: s.path })), [name(G.from), name(G.to)]); return true;
  }
  /** The whole way as one line for the skier (metres) and for the picture from the side (seconds). */
  function walk(r) { const p = [], s = [0], y = []; T = []; let m = 0, t = 0; r.steps.forEach((q, k) => { const P = q.path ?? []; let l = 0; const d = [0]; for (let i = 1; i < P.length; i++) d.push((l += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]))); if (q.wait > 30) { T.push({ t, z: P[0][1], k, m }); t += q.wait; } const secs = q.secs - (q.wait > 30 ? q.wait : 0), lift = q.kind === 'lift'; P.forEach((v, i) => { if (p.length) s.push(s[s.length - 1] + (i ? d[i] - d[i - 1] : 0.01)); p.push([v[0], v[2], q.kind === 'ski' ? 13 : 0.01]); y.push(lift ? v[1] : null); T.push({ t: t + (secs * d[i]) / (l || 1), z: S.W.at(v[0], v[2]), k, m: s[s.length - 1] }); }); t += secs; m += l; }); L = { p, s, len: s[s.length - 1], y }; T.end = t; void m; }
  function fly() { if (res?.r) X.frame(res.r.steps.flatMap((s) => s.path), { pol: 48, az: 0 }); }
  /** Shows the spot reached after a share `q` of the time in the picture, and on the mountain once the picture has been clicked or the ride started (`out`). */
  function spot(q) { now = clamp(q, 0, 1); if (!T || !L) return; const t = now * T.end; let i = 1; while (i < T.length - 1 && T[i].t < t) i++; const a = T[i - 1], b = T[i], f = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), m = a.m + (b.m - a.m) * f; X.M?.follow?.(out ? L : null, m / L.len); side(); return m; }
  // ---- skiing the way: the skier sets off, and the view goes with him
  let play = 0, clock = 0; function halt(home = false) { if (!play) return; cancelAnimationFrame(play); play = 0; X.M?.chase?.(null); $('tplay').setAttribute('aria-pressed', 'false'); $('tplay').innerHTML = svg('i-play'); if (home) fly(); }
  function ride() { if (play) return halt(); if (!L || !X.M?.chase) return; if (now > 0.985) now = 0; out = true; const long = clamp(T.end * 11, 11000, 30000); $('tplay').setAttribute('aria-pressed', 'true'); $('tplay').innerHTML = svg('i-pause'); clock = 0; const beat = (t) => { if (!L || !on) return halt(); const dt = clock ? Math.min(60, t - clock) : 0; clock = t; const m = spot(now + dt / long), a = along(L, m); X.M.chase({ x: a.x, z: a.y, d: phone() ? 1500 : 1750, pol: 60 }); if (now >= 1) return halt(true); play = requestAnimationFrame(beat); }; play = requestAnimationFrame(beat); }

  // ---- words
  const mins = (s) => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; }, miles = (m) => (S.unit === 'C' ? (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`) : m < 145 ? `${Math.round((m * 3.28084) / 10) * 10} ft` : `${(m / 1609.34).toFixed(1)} mi`), icy = (s) => (s.sum / Math.max(1, s.len) + s.ice) / 2, feel = (s) => { const p = icy(s), w = (s.soak / Math.max(1, s.len) + s.wet) / 2; return { p, s: w, v: ice.level(p, w), c: 1 }; }, hue = (s) => ice.hue(feel(s).v), today = (t) => ice.dayKey(t) === ice.dayKey(Date.now()), when = (t) => (today(t) ? '' : `${ice.dayShort(t)} `) + day.at(Math.round(t / 6e4) * 6e4);
  function head() {
    const { r, at, late, fast, mild } = res, o = [], gone = at.at - Date.now(), lead = at.wait ? `Leaving ${when(at.at)} when the lifts open` : Math.abs(gone) < 6 * 6e4 ? 'Leaving now' : `Leaving ${when(at.at)}`; const top = r.steps.filter((s) => s.kind === 'ski').sort((a, b) => icy(b) - icy(a))[0];
    if (late) o.push('The lifts close before you could get there today.'); if (G.avoid && mild.forced) o.push('There is no way around the ice.'); if (r.partway) o.push(`This reaches ${esc(name(G.to))} partway down.`); if (G.to.lift && !day.runsNow(S.D.lifts?.[G.to.lift])) o.push(`${esc(name(G.to))} is not running today.`);
    const end = at.at + r.secs * 1e3; put($('tt'), `<strong>${mins(r.secs)}</strong><span>${lead}, there by ${ice.dayKey(end) === ice.dayKey(at.at) ? day.at(Math.round(end / 6e4) * 6e4) : when(end)}</span>`); put($('tn'), o.map((x) => `<span>${x}</span>`).join(''));
    const f = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : ''); put($('tf'), [f('Skiing', r.skied > 20 ? miles(r.skied) : null), f('Down', r.down > 3 ? drop(r.down) : null), f('Up by lift', r.up > 3 ? drop(r.up) : null), f(r.lifts === 1 ? 'Lift' : 'Lifts', String(r.lifts)), f('On foot', r.walked > 15 ? dist(r.walked) : null), f('Most ice', top ? `${ice.pct(icy(top))}%` : null), f('Most slush', ((q) => (q >= 15 ? `${q}%` : null))(ice.pct(Math.max(0, ...r.steps.filter((s) => s.kind === 'ski').map((s) => feel(s).s)))))].join(''));
    // what avoiding ice would cost, or what it saves
    const w = (x) => ice.pct(Math.max(0, ...x.steps.filter((s) => s.kind === 'ski').map(icy))), dm = Math.round((mild.secs - fast.secs) / 60), a = w(fast), b = w(mild); $('avoidv').textContent = mild.forced || a === b ? '' : `${dm > 0 ? `+${dm} min, ` : ''}ice ${b}% instead of ${a}%`;
  }
  function steps() {
    const { r } = res; let cum = 0, was = 0; put($('ts'), r.steps.map((s, k) => { cum += s.secs; const m = Math.round(cum / 60) - Math.round(was / 60); was = cum; const t = m < 1 ? '&lt;1 min' : `${m} min`; let ic, n, d, e = '';
      if (s.kind === 'lift') { const l = liftBy(s.lift); ic = `<i class="ld">${svg(liftIcon(l))}</i>`; n = esc(l.n); d = s.back ? `Ride down ${drop(s.drop)}` : `Up ${drop(s.up)}`; if (s.wait > 60) d += `, opens ${day.at(day.hoursOn(S.D.lifts[s.lift], res.at.at)?.[0] ?? res.at.at)}`; }
      else if (s.kind === 'ski') { const run = S.runs[s.run], [mk, ml] = ice.mark(feel(s)); ic = run ? svg('d-' + run.diff, 'df') : svg('i-way', 'jn'); n = run ? esc(run.name) : 'Connecting trail'; d = `${miles(s.len)}, down ${drop(s.down)}`; e = `<small style="--c:${hue(s)}">${mk} ${ml}%</small>`; }
      else { ic = svg('i-walk', 'wk'); n = s.skate ? 'Traverse' : 'Walk'; d = miles(s.len); }
      return `<li><button class="step" data-k="${k}"><span class="si">${ic}</span><span class="sn"><b>${n}</b><small>${d}</small></span><span class="st"><b>${t}</b>${e}</span></button></li>`; }).join(''));
  }
  /** The way from the side: height against time, coloured by ice where you ski. */
  function side() {
    const c = $('tc'), w = c.clientWidth / size.f, h = c.clientHeight / size.f; if (!w || !T || !res?.r) return; const k = Math.min(3, devicePixelRatio || 1) * size.f, pw = Math.round(w * k), ph = Math.round(h * k); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } const g = c.getContext('2d'), st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink2'), strong = st.getPropertyValue('--ink'), hair = st.getPropertyValue('--hair'), look = X.look, zs = T.map((v) => v.z), hi = Math.max(...zs), lo = Math.min(...zs), l = SIDE.l, r = w - SIDE.r, t = 43, b = h - 10, Q = (s) => l + ((r - l) * s) / T.end, Y = (z) => b - ((b - t) * (z - lo)) / (hi - lo || 1), green = look === 'dark' ? '#8ee6c4' : '#0b5a42';
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.font = '500 11px "Public Sans", system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right'; for (const z of [hi, lo]) { g.fillStyle = hair; g.fillRect(l, Math.round(Y(z)) - 0.5, r - l, 1); g.fillStyle = ink; g.fillText(S.unit === 'C' ? `${Math.round(z)} m` : `${(Math.round((z * 3.28084) / 10) * 10).toLocaleString('en-US')}′`, l - 17, Y(z) + (z === lo ? -4 : 9)); }
    res.r.steps.forEach((s, i) => { const P = T.filter((v) => v.k === i); if (!P.length) return; const next = T[T.indexOf(P[P.length - 1]) + 1]; if (next) P.push(next); const col = s.kind === 'ski' ? hue(s) : s.kind === 'lift' ? green : ink, path = () => { g.beginPath(); P.forEach((v, j) => (j ? g.lineTo(Q(v.t), Y(v.z)) : g.moveTo(Q(v.t), Y(v.z)))); }; path(); g.lineTo(Q(P[P.length - 1].t), b + 10); g.lineTo(Q(P[0].t), b + 10); g.closePath(); g.fillStyle = col; g.globalAlpha = s.kind === 'ski' ? 0.5 : 0.13; g.fill(); g.globalAlpha = 1; path(); g.lineWidth = s.kind === 'ski' ? 3 : 2; g.lineCap = g.lineJoin = 'round'; g.setLineDash(s.kind === 'walk' ? [1, 4] : []); g.strokeStyle = col; g.stroke(); g.setLineDash([]); });
    const q = now * T.end; let i = 1; while (i < T.length - 1 && T[i].t < q) i++; const a = T[i - 1], e = T[i], f = clamp((q - a.t) / (e.t - a.t || 1), 0, 1), x = Q(q), y = Y(a.z + (e.z - a.z) * f), u = T[Math.max(0, i - 3)], v = T[Math.min(T.length - 1, i + 2)], s = res.r.steps[e.k], tilt = s.kind === 'ski' ? Math.atan2(Y(v.z) - Y(u.z), Q(v.t) - Q(u.t) || 1) : 0; g.strokeStyle = strong; g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x, b + 10); g.stroke(); g.globalAlpha = 1; skier(g, x, y - 1.5, tilt, look, 0.95, s.kind === 'lift');
    const z = a.z + (e.z - a.z) * f, n = s.kind === 'lift' ? esc(liftBy(s.lift).n) : s.kind === 'walk' ? 'On foot' : S.runs[s.run] ? esc(S.runs[s.run].name) : 'Connecting trail', B = c.parentNode; put($('tr'), `<b>${mins2(q)}</b><span>${n}</span><span>${alt(z)}</span>`); B.setAttribute('aria-valuenow', Math.round(now * 100)); B.setAttribute('aria-valuetext', `${mins2(q)}, ${n}, ${alt(z)}`);
  }
  const mins2 = (s) => (s < 30 ? 'Start' : `${Math.round(s / 60)} min`);

  // ---- the panel
  function view({ frame = false } = {}) {
    for (const k of ['from', 'to']) { const e = $(k); if (document.activeElement !== e || field !== k) e.value = G[k] ? name(G[k]) : ''; e.parentNode.classList.toggle('full', !!G[k]); }
    for (const b of $('level').children) b.setAttribute('aria-pressed', String(b.dataset.v === G.level)); $('avoid').setAttribute('aria-checked', String(G.avoid)); const listing = !!field || !G.from || !G.to; $('list').hidden = !listing; $('trip').hidden = listing || !res; if (listing || !res?.r) $('avoidv').textContent = '';
    if (listing) suggest(); const fresh = lay(); if (!listing && res) { const ok = !!res.r; for (const k of ['tt', 'ts', 'tf', 'tfine']) $(k).hidden = !ok; $('tw').hidden = $('tr').hidden = !ok; if (ok) { head(); steps(); spot(now); } else put($('tn'), `<span>${res.msg}</span>${res.up ? `<button class="mini1" data-up="${res.up[0]}">Show ${res.up[1].toLowerCase()}</button>` : ''}`); }
    if (fresh) { X.colours(); X.insets(); } if (frame && res?.r) { $('trip').scrollTop = 0; X.toTop(); fly(); } X.address();
  }
  /** `frame`: this was asked for by hand, so the view goes to the way, and the clock to the hour it sets off. */
  let moved = null; function run({ frame = false } = {}) { solve(); const a = frame && res?.r && !field ? res.at.at : null, h = a ? (a - S.D.t0) / H : 0; if (a && Math.abs(a - ms()) > 10 * 6e4 && h <= S.D.n - 1) { moved = h; X.setHour(h); solve(); } view({ frame }); }
  /** What could stand in the field being filled in. */
  function suggest() {
    const k = field ?? (!G.from ? 'from' : 'to'), typed = field ? $(field).value : '', q = G[field] && typed === name(G[field]) ? '' : fold(typed), other = G[k === 'from' ? 'to' : 'from'], far = k === 'from' ? -1 : 99, place = (w) => { const s = spotBy(w.spot); return s.t === 'peak' ? far : rank(s); } /* setting off, a peak is likely; heading somewhere, a lodge */, S1 = [...S.spots, ...S.peaks].map((s) => ({ spot: s.i })).sort((a, b) => place(a) - place(b) || name(a).localeCompare(name(b))), all = q ? [...S1, ...S.places.lifts.map((l) => ({ lift: l.k })), ...S.runs.map((r) => ({ run: r.idx }))] : S1, score = (w) => { const n = fold(name(w)), i = n.indexOf(q); return i < 0 ? (fold(kind(w) + (w.spot ? spotBy(w.spot).a : '')).startsWith(q) && q.length > 2 ? 3 : 9) : i === 0 ? 0 : name(w).toLowerCase().split(/[^a-z0-9]+/).some((x) => x.startsWith(typed.trim().toLowerCase().split(' ')[0])) ? 1 : 2; };
    opts = all.filter((w) => !same(w, other)).map((w) => [q ? score(w) : 0, w]).filter((x) => x[0] < 9); if (q) opts.sort((a, b) => a[0] - b[0] || shut(a[1]) - shut(b[1]) || name(a[1]).localeCompare(name(b[1]))); opts = opts.slice(0, 60).map((x) => x[1]); if (!q && k === 'from' && navigator.geolocation) opts.unshift({ at: [0, 0] });
    const t = ms(), right = (w) => (w.at ? '' : w.spot ? esc(spotBy(w.spot).t === 'peak' ? alt(S.W?.at(spotBy(w.spot).x, spotBy(w.spot).y) ?? 0) : say(spotBy(w.spot), t) || spotBy(w.spot).a) : w.lift ? esc(day.doing(S.D?.lifts?.[w.lift], t)) : shut(w) ? 'Closed' : 'Run'); const y = $('list').scrollTop, was = $('list').dataset.go, html = opts.length ? opts.map((w, i) => `<button class="row sg" data-w="${i}">${icon(w)}<span class="nm"><span>${esc(name(w))}</span></span><span class="rt">${right(w)}</span></button>`).join('') : '<p class="none">Nothing by that name.</p>'; if (html !== shown || !$('list').firstChild) $('list').innerHTML = shown = html; $('list').dataset.go = q; $('list').scrollTop = was === q ? y : 0; if (was !== q) X.toTop(); delete $('list').dataset.kind;
  }
  const shut = (w) => (w.run !== undefined && S.D && !ice.isOpen(S.D.status[w.run]) ? 1 : 0);
  function set(k, w) { G[k] = w; const next = k === 'from' ? 'to' : 'from'; field = null; $(k).blur(); run({ frame: true }); if (w && !G[next] && !phone()) $(next).focus(); if (phone()) X.setSnap(G.from && G.to ? 'half' : 'half'); }
  function choose(w) { const k = field ?? (!G.from ? 'from' : 'to'); if (w.at) return locate(k); set(k, w); }
  function locate(k) {
    if (busy) return; busy = true; $(k).value = 'Finding you…'; navigator.geolocation.getCurrentPosition((p) => { busy = false; const [x, y] = local(p.coords.latitude, p.coords.longitude); if (x < -1500 || x > 7600 || y < -500 || y > 7000) { toast('You are not at Deer Valley right now.'); field = null; view(); return; } set(k, { at: [x, y] }); }, (e) => { busy = false; toast(e.code === 1 ? 'Your browser is not sharing your location.' : 'Your location could not be found.'); field = null; view(); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 3000 });
  }

  // ---- hands on the panel
  for (const k of ['from', 'to']) { const e = $(k); e.onfocus = () => { field = k; e.select(); if (phone()) X.setSnap('full'); view(); }; e.oninput = () => { if (!e.value) G[k] = null; suggest(); }; e.onkeydown = (v) => { if (v.key === 'Enter') { v.preventDefault(); if (opts.length) choose(opts[0].at && e.value ? opts[1] ?? opts[0] : opts[0]); } else if (v.key === 'Escape') { v.stopPropagation(); field = null; e.blur(); view(); } else if (v.key === 'ArrowDown') { v.preventDefault(); $('list').querySelector('.row')?.focus(); } }; }
  let press = false; $('list').addEventListener('pointerdown', () => (press = true)); addEventListener('pointerup', () => setTimeout(() => (press = false), 60)); $('legs').addEventListener('focusout', () => setTimeout(() => { if (!on || !field || press) return; const a = document.activeElement; if (a === $('from') || a === $('to') || $('list').contains(a)) return; const typed = $(field).value.trim(); if (typed && !(G[field] && typed === name(G[field]))) return; field = null; view(); }, 120));
  $('legs').onclick = (e) => { const c = e.target.closest('[data-clear]'); if (c) { G[c.dataset.clear] = null; res = null; view(); $(c.dataset.clear).focus(); } }; $('swap').onclick = () => { [G.from, G.to] = [G.to, G.from]; field = null; run({ frame: true }); };
  $('level').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; G.level = b.dataset.v; X.store.set('level', G.level); run({ frame: true }); }; $('avoid').onclick = () => { G.avoid = !G.avoid; X.store.set('avoid', G.avoid); run({ frame: true }); };
  $('tplay').hidden = X.still; $('tplay').onclick = ride; for (const k of ['pointerdown', 'wheel']) $('map').addEventListener(k, () => halt(), { passive: true });
  $('trip').onclick = async (e) => { const u = e.target.closest('[data-up]'); if (u) { G.level = u.dataset.up; X.store.set('level', G.level); return run({ frame: true }); } if (e.target.closest('#tshare')) return X.share(`${name(G.from)} to ${name(G.to)}: ${mins(res.r.secs)}, ${miles(res.r.skied)} of skiing, ${res.r.lifts} lift${res.r.lifts === 1 ? '' : 's'}`); const b = e.target.closest('.step'); if (!b) return; halt(); const k = +b.dataset.k, s = res.r.steps[k], P = T.filter((v) => v.k === k); if (phone()) X.setSnap('half'); X.frame(s.path, { pol: 50 }); spot((P[0].t + 0.02 * T.end) / T.end); };
  $('trip').addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.step'), s = b ? res?.r?.steps[+b.dataset.k] : null; X.M?.hover(s?.kind === 'ski' && s.run >= 0 ? s.run : -1); X.M?.hoverLift?.(s?.lift ? X.M.liftOf(s.lift) : -1); }); $('trip').addEventListener('pointerleave', () => { X.M?.hover(-1); X.M?.hoverLift?.(-1); });
  { const e = $('tw'); let held = false; const at = (v) => { const b = $('tc').getBoundingClientRect(); return clamp(((v.clientX - b.left) / size.f - SIDE.l) / (b.width / size.f - SIDE.l - SIDE.r), 0, 1); }; e.addEventListener('pointerdown', (v) => { held = out = true; halt(); e.setPointerCapture?.(v.pointerId); e.classList.add('held'); spot(at(v)); }); e.addEventListener('pointermove', (v) => held && spot(at(v))); for (const k of ['pointerup', 'pointercancel']) e.addEventListener(k, () => { held = false; e.classList.remove('held'); }); e.addEventListener('keydown', (v) => { const d = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02, Home: -9, End: 9 }[v.key]; if (!d) return; v.preventDefault(); halt(); out = true; spot(now + d); }); }

  let last = 0, due = 0;
  return {
    code, read, get way() { return res?.r ?? null; }, get filled() { return !!(G.from && G.to); }, choose, pick(i) { if (opts[i]) choose(opts[i]); },
    /** Opens or leaves the panel. */
    async show(v, { frame = true } = {}) { on = v; if (!v) { field = null; halt(); lay(); $('trip').hidden = true; $('list').hidden = false; if (moved !== null && Math.abs(S.h - moved) < 0.02) X.now(); moved = null; return; } if (!net) { S.W ??= await X.ground(); net = network(S.W, S.runs, S.places.lifts, { ...S.ways, peaks: S.peaks }); } if (!on) return; run({ frame }); },
    /** Fills in one end from elsewhere: a card, or a click on the mountain. */
    put(k, w) { G[k] = w; if (same(G.from, G.to)) G[k === 'from' ? 'to' : 'from'] = null; },
    ask(k) { if (!phone()) $(k).focus(); else { field = k; view(); X.setSnap('half'); } },
    /** Is the next click on the mountain meant for a field? */
    get wants() { return on && (!!field || !G.from || !G.to); }, stop() { field = null; view(); },
    view, run, /** The clock moved: the ice, and which lifts run, may be different now. */
    time() { clearTimeout(due); const t = performance.now(); if (t - last > 120) { last = t; run(); } else due = setTimeout(() => { last = performance.now(); run(); }, 130); }, redraw: () => { if (on && res?.r) side(); },
  };
}
