// Directions over the mountain: down open runs, up open lifts, and a few steps on foot. Everything is timed, so a lift that
// closes before you would reach it is never used, and the ice on a run is the ice at the hour you would ski it.
import { along } from './world.js';

const STEP = 25, WALK = 1.05, SKATE = 2.2;
/** What each level may ski (hardest rating) and how fast it covers ground, in metres a second, short stops included. */
export const LEVELS = { beginner: { max: 0, v: 3.6 }, intermediate: { max: 1, v: 6 }, advanced: { max: 3, v: 7.8 }, expert: { max: 4, v: 9.5 } };

/** The mountain as points and the ways between them. Built once; which ways are open is decided for each question. */
export function network(W, runs, lifts, { spots, joins = [], peaks = [] }) {
  const X = [], Y = [], Z = [], run = [], zone = [], part = [], out = [], lineOf = [], S = [], wide = [], rate = [], add = (x, y, r = -1, z = -1, h = 0, line = -1, s = 0, w = 0) => { X.push(x); Y.push(y); Z.push(W.at(x, y)); run.push(r); zone.push(z); part.push(h); lineOf.push(line); S.push(s); wide.push(w); rate.push(r >= 0 ? runs[r].diff : 0); out.push([]); return X.length - 1; }, link = (a, b, kind, len, ref = -1) => out[a].push({ to: b, kind, len, ref }), C = 60, grid = new Map(), cell = (x, y) => Math.floor(x / C) + 1000 * Math.floor(y / C);
  const lines = []; for (const r of runs) { const L = r.lines.length ? r.lines : [{ p: r.axis.map(([x, y]) => [x, y, 25]), zone: r.first, nz: r.count, area: true }]; for (const l of L) { if (!l.s) { l.s = [0]; for (let k = 1; k < l.p.length; k++) l.s.push(l.s[k - 1] + Math.hypot(l.p[k][0] - l.p[k - 1][0], l.p[k][1] - l.p[k - 1][1])); l.len = l.s[l.s.length - 1]; } const n = Math.max(2, Math.ceil(l.len / STEP)), id = lines.length, ids = []; for (let i = 0; i <= n; i++) { const s = (l.len * i) / n, a = along(l, s); ids.push(add(a.x, a.y, r.idx, l.zone + Math.min(l.nz - 1, Math.floor((i / (n + 1e-6)) * l.nz)), i / n, id, s, a.w)); } for (let i = 0; i < n; i++) link(ids[i], ids[i + 1], 'ski', Math.hypot(l.len / n, Z[ids[i]] - Z[ids[i + 1]])); lines.push({ run: r.idx, ids, len: l.len }); } }
  // short trails that join runs: nobody says whether they are open, so they are only a little help, never the first choice
  const own = X.length; for (const [d, ...q] of joins) { const p = [], s = [0]; for (let k = 0; k < q.length; k += 2) { p.push([q[k], q[k + 1], 5]); const n = p.length; if (n > 1) s.push(s[n - 2] + Math.hypot(p[n - 1][0] - p[n - 2][0], p[n - 1][1] - p[n - 2][1])); } const len = s[s.length - 1], l = { p, s, len }, n = Math.max(1, Math.ceil(len / STEP)), id = lines.length, ids = []; for (let i = 0; i <= n; i++) { const a = along(l, (len * i) / n); let z = -1, b = 400; for (let k = 0; k < own; k++) { const e = Math.abs(X[k] - a.x) + Math.abs(Y[k] - a.y); if (e < b) { b = e; z = zone[k]; } } const k = add(a.x, a.y, -1, z, i / n, id, (len * i) / n, 5); rate[k] = d; ids.push(k); } const both = Math.abs(Z[ids[0]] - Z[ids[n]]) < Math.max(4, len * 0.02); for (let i = 0; i < n; i++) { link(ids[i], ids[i + 1], 'ski', len / n); if (both) link(ids[i + 1], ids[i], 'ski', len / n); } if (both) { const m = ids.slice().reverse(); lines.push({ run: -1, ids: m, len, side: true }); } else lines.push({ run: -1, ids, len, side: true }); }
  const nRun = X.length; for (let i = 0; i < nRun; i++) { const k = cell(X[i], Y[i]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  /** Metres of woods on the straight line between two points: nobody is sent through trees to save a minute. */
  const leaf = W.canopy ?? W.tree, woods = (a, b) => { const l = Math.hypot(X[a] - X[b], Y[a] - Y[b]), n = Math.ceil(l / 5); let m = 0; for (let i = 0; i <= n; i++) { const c = Math.round((X[a] + ((X[b] - X[a]) * i) / n - W.x0) / W.st), q = Math.round((Y[a] + ((Y[b] - Y[a]) * i) / n - W.y0) / W.st); if ((leaf[q * W.nx + c] & 127) > 7) m += l / n; } return m; }, wild = lines.map((l) => l.run >= 0 && (runs[l.run].approx || !!runs[l.run].poly)), clear = (a, b) => woods(a, b) < 22 || !!wild[lineOf[a]] || !!wild[lineOf[b]];
  /** Nearest point of every line within `reach` of a spot. */
  const near = (x, y, reach, ok = () => true) => { const best = new Map(), r = Math.ceil(reach / C), cx = Math.floor(x / C), cy = Math.floor(y / C); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) for (const k of grid.get(cx + i + 1000 * (cy + j)) ?? []) { const d = Math.hypot(X[k] - x, Y[k] - y); if (d > reach || !ok(k, d)) continue; const b = best.get(lineOf[k]); if (!b || d < b.d) best.set(lineOf[k], { k, d }); } return [...best.values()]; };
  // ---- from one run onto another, wherever they touch; the bottom of a run reaches a little further
  for (const l of lines) l.ids.forEach((i, q) => { const last = q === l.ids.length - 1; for (const { k, d } of near(X[i], Y[i], last ? 125 : 95, (k, d) => lineOf[k] !== lineOf[i] && Z[k] <= Z[i] + (last ? 4 : 2.5) && d <= (last && !l.side ? 125 : wide[k] + wide[i] + (l.side ? 26 : 14)) && (d < 30 || clear(i, k)))) link(i, k, 'ski', Math.max(4, d)); });
  // ---- lifts
  const L = lifts.map((l) => { const n = l.p.length, b = add(l.p[0], l.p[1]), t = add(l.p[n - 2], l.p[n - 1]); link(b, t, 'lift', 0, l.k); if (l.t === 1) link(t, b, 'down', 0, l.k); let on = near(X[b], Y[b], 135, (k) => Z[k] >= Z[b] - 7), off = near(X[t], Y[t], 165, (k) => Z[k] <= Z[t] + 4); if (!on.length) on = near(X[b], Y[b], 330, (k) => Z[k] >= Z[b] - 7).sort((p, q) => p.d - q.d).slice(0, 2); if (!off.length) off = near(X[t], Y[t], 330, (k) => Z[k] <= Z[t] + 6).sort((p, q) => p.d - q.d).slice(0, 2); for (const { k, d } of on) link(k, b, 'skate', d); for (const { k, d } of near(X[b], Y[b], 120, (k) => Z[k] <= Z[b] + 3 && S[k] < lines[lineOf[k]].len - 60 && !lines[lineOf[k]].side)) if (clear(b, k)) link(b, k, 'skate', d); for (const { k, d } of off) link(t, k, 'skate', d); return { ...l, b, t }; });
  const wider = (x, y, ok) => { const l = near(x, y, 300, ok); return l.length ? l : near(x, y, 440, ok); };
  // a run whose foot leads nowhere, or whose top nothing leads to, is joined to whatever lies nearest and at the right height
  const into = new Set(); out.forEach((o, k) => { for (const e of o) if (lineOf[k] !== lineOf[e.to] && lineOf[e.to] >= 0) into.add(lineOf[e.to] * 2 + (S[e.to] < 90 ? 1 : 0)); }); lines.forEach((l, id) => { if (l.side || into.has(id * 2 + 1)) return; const i = l.ids[0]; for (const { k, d } of wider(X[i], Y[i], (k) => lineOf[k] !== id && Z[k] >= Z[i] - 8).map((q) => ({ ...q, w: q.d + 5 * woods(q.k, i) })).sort((p, q) => p.w - q.w).slice(0, 3)) link(k, i, 'skate', d); });
  for (const l of lines) { if (l.side) continue; const i = l.ids[l.ids.length - 1]; if (out[i].some((e) => lineOf[e.to] !== lineOf[i])) continue; const down = (up) => wider(X[i], Y[i], (k) => lineOf[k] !== lineOf[i] && Z[k] <= Z[i] + up), to = down(12); for (const { k, d } of (to.length ? to : down(30)).map((q) => ({ ...q, w: q.d + 5 * woods(i, q.k) })).sort((p, q) => p.w - q.w).slice(0, 3)) link(i, k, 'skate', d); }
  // ---- on foot: between lift stations and places that lie close together
  const hubs = L.flatMap((l) => [l.b, l.t]), foot = (a, b) => { const d = Math.hypot(X[a] - X[b], Y[a] - Y[b]) * 1.2; link(a, b, 'walk', d); link(b, a, 'walk', d); };
  hubs.forEach((a, i) => hubs.forEach((b, j) => { if (j > i && Math.hypot(X[a] - X[b], Y[a] - Y[b]) < 330 && Math.abs(Z[a] - Z[b]) < 28) foot(a, b); }));
  const P = spots.map((s) => { const p = add(s.x, s.y), h = hubs.map((k) => ({ k, d: Math.hypot(X[k] - s.x, Y[k] - s.y) })).sort((a, b) => a.d - b.d), r = near(s.x, s.y, 170, (k) => Math.abs(Z[k] - Z[p]) < 30); for (const { k } of r) foot(p, k); const c = h.filter((q) => q.d < 340); for (const { k } of c.length || r.length ? c : h.slice(0, 2)) foot(p, k); return { ...s, node: p }; });
  P.forEach((a, i) => P.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.y - b.y) < 300) foot(a.node, b.node); }));
  // a peak is wherever you stand once you are up there: at the top of its lifts and at the heads of its runs
  const heads = [...L.map((l) => l.t), ...lines.filter((l) => !l.side && l.ids).map((l) => l.ids[0])], K = peaks.map((s) => { const z = W.at(s.x, s.y), d = (k) => Math.hypot(X[k] - s.x, Y[k] - s.y); let l = heads.filter((k) => d(k) < 430 && Z[k] > z - 55); if (!l.length) l = heads.slice().sort((a, b) => d(a) - d(b)).slice(0, 3); return { ...s, node: l[0], nodes: l }; });
  return { X, Y, Z, run, zone, part, rate, out, lines, S, lifts: L, liftBy: new Map(L.map((l) => [l.k, l])), spots: P, spotBy: new Map([...P, ...K].map((p) => [p.i, p])), lineOf, runs };
}

/** Points where a way may start or end: a place, the foot of a lift, the bottom of a run (to leave it) or its top (to ski it). */
export function ends(net, what, start, reach = 0.22) {
  if (what.spot) { const p = net.spotBy.get(what.spot); return p.nodes ?? [p.node]; } if (what.lift) return [net.liftBy.get(what.lift).b];
  if (what.at) { const [x, y] = what.at, d = (k) => Math.hypot(net.X[k] - x, net.Y[k] - y), best = new Map(); net.X.forEach((_, k) => { const q = d(k), l = net.lineOf[k]; if (q > (l < 0 ? 260 : 70)) return; const key = l < 0 ? `h${k}` : l; if (!best.has(key) || q < best.get(key).q) best.set(key, { k, q }); }); return [...best.values()].map((b) => b.k); }
  const l = net.lines.filter((q) => q.run === what.run).sort((a, b) => b.len - a.len)[0]; return start ? l.ids.filter((k) => net.S[k] >= l.len - Math.max(80, l.len * 0.15)) : l.ids.filter((k) => net.S[k] <= Math.max(60, l.len * reach));
}

/**
 * The quickest way. `open(run, part)` says whether a run may be skied at a share `part` of the way down, `iceAt(zone, ms)` gives 0..1, `hours(lift, ms)` gives
 * [opens, closes] when that lift runs on the day of `ms`, or null.
 */
export function route(net, { from, to, at, level = 'intermediate', avoid = false, open, iceAt, wetAt = () => 0, hours }) {
  const lv = LEVELS[level], goal = new Set(), { X, Y, Z, run, zone, part, rate, out, lineOf } = net, n = X.length, go = (block) => {
    const cost = new Float64Array(n).fill(Infinity), time = new Float64Array(n), via = new Array(n), done = new Uint8Array(n), heap = [], push = (c, k) => { heap.push([c, k]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
    for (const k of ends(net, from, true)) { cost[k] = 0; time[k] = 0; push(0, k); }
    while (heap.length) {
      const [c, a] = pop(); if (done[a]) continue; done[a] = 1; if (goal.has(a)) return trace(a, via, time); const t = time[a];
      for (const e of out[a]) {
        const b = e.to; if (done[b]) continue; let dt, w = 1, more = 0, ice = 0, wet = 0, pause = 0; if (lineOf[b] >= 0 && e.kind !== 'walk' && (rate[b] > lv.max || (run[b] >= 0 && !open(run[b], part[b])))) continue;
        if (e.kind === 'ski') { if (lineOf[a] !== lineOf[b]) more = run[b] < 0 ? 40 : 9; const g = (Z[a] - Z[b]) / Math.max(e.len, 1); ice = iceAt(zone[b], at + t * 1e3); wet = wetAt(zone[b], at + t * 1e3); dt = e.len / (lv.v * Math.max(0.42, Math.min(1, 0.5 + 4 * g)) * (g > 0.45 ? 0.8 : 1) * (1 - 0.28 * Math.max(0, ice - 0.35))); const q = 10 * ice; if (avoid) { if (block && q >= 5.5) continue; w = 1 + 0.35 * Math.max(0, q - 1.5) ** 1.7; } else w = 1 + 0.03 * q; }
        else if (e.kind === 'skate') { const up = Z[b] - Z[a]; dt = e.len / SKATE + Math.max(0, up) * 3; }
        else if (e.kind === 'walk') { dt = e.len / WALK + Math.max(0, Z[b] - Z[a]) * 2.4; w = 1.5; }
        else { const h = hours(e.ref, at + t * 1e3); if (!h) continue; const now = at + t * 1e3, wait = Math.max(0, h[0] - now) / 1e3; if (now + wait * 1e3 >= h[1]) continue; dt = wait + net.liftBy.get(e.ref).m * 60 + 60; more = 75; pause = wait; }
        const q = c + dt * w + more; if (q < cost[b]) { cost[b] = q; time[b] = t + dt; via[b] = { from: a, e, dt, ice, wet, pause }; push(q, b); }
      }
    } return null;
  };
  const trace = (end, via, time) => { const o = []; let k = end; while (via[k]) { o.push({ ...via[k], to: k }); k = via[k].from; } o.reverse(); return Object.assign(tell(net, o, time[end], k, end), { hops: o }); };
  // the top of a run first; if nothing open leads there, a point further down it
  let r = null, forced = false; for (const reach of to.run === undefined ? [0.22] : [0.22, 0.55, 1]) { goal.clear(); for (const k of ends(net, to, false, reach)) goal.add(k); r = go(avoid); if (!r && avoid) { r = go(false); forced = !!r; } if (r) { r.partway = reach > 0.22; break; } } if (r) { r.at = at; r.forced = forced; r.end = at + r.secs * 1e3; } return r;
}

/** Turns the chain of little hops into steps a person can follow. */
function tell(net, hops, secs, first, last) {
  const { X, Y, Z, run } = net, steps = [], pt = (k, up = 0) => [X[k], Z[k] + up, Y[k]]; let s = null; const start = (kind, extra, k) => { s = { kind, len: 0, down: 0, up: 0, secs: 0, ice: 0, sum: 0, wet: 0, soak: 0, pts: [pt(k)], a: k, b: k, ...extra }; steps.push(s); };
  for (const h of hops) {
    const { e, from: a, to: b, dt } = h, kind = e.kind === 'ski' ? 'ski' : e.kind === 'lift' || e.kind === 'down' ? 'lift' : 'walk';
    if (kind === 'lift') { const l = net.liftBy.get(e.ref); start('lift', { lift: e.ref, back: e.kind === 'down' }, a); const P = l.p, q = []; for (let i = 0; i < P.length; i += 2) q.push([P[i], P[i + 1]]); if (e.kind === 'down') q.reverse(); s.pts = q.map(([x, y]) => [x, y]); s.up = Math.max(0, Z[b] - Z[a]); s.drop = Math.max(0, Z[a] - Z[b]); s.secs = dt; s.wait = h.pause; s.b = b; for (let i = 1; i < q.length; i++) s.len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); s = null; continue; }
    if (kind === 'ski') { if (!s || s.kind !== 'ski' || s.run !== run[b]) start('ski', { run: run[b] }, a); s.ice = Math.max(s.ice, h.ice); s.sum += h.ice * e.len; s.wet = Math.max(s.wet, h.wet); s.soak += h.wet * e.len; s.down += Math.max(0, Z[a] - Z[b]); }
    else if (!s || s.kind !== 'walk') { if (s?.kind === 'ski' && e.kind === 'skate') { s.len += e.len; s.secs += dt; s.pts.push(pt(b)); s.b = b; continue; } start('walk', { skate: e.kind === 'skate' }, a); }
    s.len += e.len; s.secs += dt; s.pts.push(pt(b)); s.b = b;
  }
  // a few metres across another run, or from the lift to the snow, are not worth a step of their own
  for (let i = 0; i < steps.length; i++) { const q = steps[i], p = steps[i - 1], f = steps[i + 1]; const small = (q.kind === 'ski' && q.len < (q.run < 0 ? 140 : 70) && (p?.kind === 'ski' || f?.kind === 'ski')) || (q.kind === 'walk' && (q.len < 45 || (q.skate && q.len < 150)) && (p || f)); if (!small) continue; const into = f && f.kind === 'ski' ? f : p ?? f; if (!into) continue; into.secs += q.secs; if (into.kind === 'ski') { into.len += q.len; into.down += q.down; if (q.kind === 'ski') { into.ice = Math.max(into.ice, q.ice); into.sum += q.sum; into.wet = Math.max(into.wet, q.wet); into.soak += q.soak; } if (into === f) { into.pts = [...q.pts, ...into.pts.slice(1)]; into.a = q.a; } else { into.pts.push(...q.pts.slice(1)); into.b = q.b; } } steps.splice(i, 1); i = Math.max(-1, i - 2); }
  for (let i = 1; i < steps.length; i++) if (steps[i].kind === 'ski' && steps[i - 1].kind === 'ski' && steps[i].run === steps[i - 1].run) { const p = steps[i - 1], q = steps[i]; for (const k of ['len', 'secs', 'down', 'sum', 'soak']) p[k] += q[k]; p.ice = Math.max(p.ice, q.ice); p.wet = Math.max(p.wet, q.wet); p.pts.push(...q.pts.slice(1)); p.b = q.b; steps.splice(i--, 1); }
  const ski = steps.filter((q) => q.kind === 'ski'), lifts = steps.filter((q) => q.kind === 'lift'), worst = ski.slice().sort((a, b) => b.ice - a.ice)[0] ?? null;
  return { secs, steps, skied: ski.reduce((a, q) => a + q.len, 0), down: ski.reduce((a, q) => a + q.down, 0), up: lifts.reduce((a, q) => a + q.up, 0), lifts: lifts.length, walked: steps.filter((q) => q.kind === 'walk').reduce((a, q) => a + q.len, 0), worst, first, last };
}
