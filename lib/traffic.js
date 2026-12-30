// How busy every stretch of every run is. Nobody counts skiers, but what goes up must come down: every running lift sends people up in
// proportion to what it can carry, they pick a way down that suits their level, and everyone ends at the foot of a lift again.
// Which run a skier picks is a guess, so the answer is an average over several plausible ways of choosing, and it is only partly believed.

const CLASS = [{ w: 0.14, max: 0 }, { w: 0.5, max: 1 }, { w: 0.28, max: 3 }, { w: 0.08, max: 4 }];   // beginner, intermediate, advanced, expert
/** What a hundred metres of a run cost each of them in pleasure: nothing on just the right run, much on one that is too hard, too dull, or too rough. */
const COST = [(d, g) => (g ? 0.02 : 0.07), (d, g) => [g ? 0.05 : 0.08, g ? 0.02 : 0.1][d], (d, g) => [0.07, g ? 0.03 : 0.05, g ? 0.02 : 0.05, g ? 0.02 : 0.05][d], (d, g) => [0.1, 0.06, 0.04, 0.02, 0.02][d]], ROUGH = [1, 0.3, 0.05, 0];
/** Ways of choosing: how often people take a run that begins beside theirs, how often they cut across to one, how picky they are, and how far they go from the lift to start. */
const WAYS = [[0.35, 0.08, 1, 60], [0.5, 0.08, 1, 60], [0.2, 0.08, 1, 60], [0.35, 0.16, 1, 60], [0.35, 0.03, 1, 60], [0.35, 0.08, 0.4, 60], [0.35, 0.08, 2.5, 60], [0.35, 0.08, 1, 120]];
/** People an hour on each metre of width on the average groomed run, which is what the model's plain hour of skiing stands for, and how much of a difference from it is believed. */
const PLAIN = 14, BELIEF = 0.6, LEAST = 0.3, MOST = 2.4;

/** `net` is the network of the directions (src/route.js). */
export function traffic(net, runs, zones) {
  const { X, Z, S, run, part, zone, rate, out, lineOf, lines } = net, n = X.length, J = net.lifts.length, base = new Map(net.lifts.map((l, j) => [l.b, j]));
  // where one line first and last touches another, in one go: only there do people change over
  const K = out.map(() => []); for (const l of lines) { const seen = new Map(), last = (o) => { if (o.last) K[o.a].push({ b: o.last.to, k: 2, len: o.last.len }); }; l.ids.forEach((a, q) => { const best = new Map(); for (const e of out[a]) { const b = e.to; if (e.kind !== 'ski' && e.kind !== 'skate') continue; if (base.has(b)) { if (S[a] > 120 || l.len < 300) K[a].push({ b, k: 0, len: e.len }); } else if (lineOf[b] === lineOf[a]) { if (b === l.ids[q + 1]) K[a].push({ b, k: 1, len: e.len }); } else if (lineOf[b] >= 0 && !(best.get(lineOf[b])?.len <= e.len)) best.set(lineOf[b], e); }
    for (const [id, e] of best) { const o = seen.get(id); if (!o || o.q < q - 3) { if (o) last(o); seen.set(id, { q, a, last: null }); K[a].push({ b: e.to, k: 2, len: e.len }); } else { o.q = q; o.a = a; o.last = e; } } if (q === l.ids.length - 1) for (const o of seen.values()) last(o); }); }
  for (const l of net.lifts) for (const e of out[l.t]) if (e.kind === 'skate' && lineOf[e.to] >= 0) K[l.t].push({ b: e.to, k: 3, len: e.len }); else if (e.kind === 'walk' && base.has(e.to) && e.len < 60) K[l.t].push({ b: e.to, k: 0, len: e.len });   /* off to ski, or on to the next lift */
  // heights that only ever fall along a line, so that nobody goes in circles; a foot from which there is only a way up is taken a round later
  const H = Float64Array.from(Z); for (const l of lines) { let m = 1e9; for (const k of l.ids) H[k] = m = Math.min(m - 1e-3, Z[k]); } for (const l of net.lifts) { H[l.t] = 1e6; H[l.b] = -1e6; } const order = [...Array(n).keys()].filter((a) => K[a].length).sort((a, b) => H[b] - H[a]), foot = new Set(lines.map((l) => l.ids[l.ids.length - 1])), head = new Set(lines.flatMap((l) => l.ids.slice(0, 2)));
  // how wide each stretch is, and which points lie on it
  const wide = new Float64Array(zones.length), count = new Float64Array(zones.length); for (const r of runs) for (const l of r.lines) { const m = l.p.length; l.p.forEach((p, i) => { const s = l.s ? l.s[i] / (l.len || 1) : i / (m - 1), k = l.zone + Math.min(l.nz - 1, Math.floor(s * l.nz)); wide[k] += 2 * p[2]; count[k]++; }); } for (let k = 0; k < zones.length; k++) wide[k] = count[k] ? Math.max(8, wide[k] / count[k]) : 45;

  /** `open(run, part)`, `groomed(run)`, `on(lift)`; `crowd` is 1 on an ordinary day. Returns one factor for every stretch: 1 is an ordinary run. */
  return function ({ open, groomed, on: runs1, crowd = 1, ways = WAYS }) {
    const on = net.lifts.map((l) => !!runs1(l.k)), all = on.filter(Boolean).length < 3; if (all) on.fill(true); const cap = net.lifts.map((l, j) => (on[j] ? l.c || 1200 : 0)), can = (c, a) => rate[a] <= CLASS[c].max && (run[a] < 0 || open(run[a], part[a])), sum = new Float64Array(zones.length);
    for (const [turn, cut, picky, reach] of ways) {
      const G = CLASS.map((_, c) => order.filter((a) => lineOf[a] < 0 || can(c, a)).map((a) => {
        const B = [], O = [], U = [], L = [], end = foot.has(a); let stay = -1, aside = 0;
        for (const e of K[a]) {
          if (e.k === 0) { if (on[base.get(e.b)]) { const o = (end ? 3 : 0.5) * Math.exp(-e.len / 70); B.push(e.b); O.push(o); U.push(0); L.push(0); aside += o; } continue; }
          const late = H[e.b] >= H[a]; if (!can(c, e.b) || (late && !end)) continue; const r = run[e.b] >= 0 ? runs[run[e.b]] : null, cost = r ? COST[c](r.diff, groomed(r.idx)) + (r.approx || r.poly || r.moguls ? ROUGH[c] : 0) : 0.1, o = e.k === 1 ? 0 : e.k === 3 ? Math.exp(-e.len / reach) : (end ? 1 : head.has(e.b) ? turn : cut) * (r ? 1 : 0.5) * Math.exp(-e.len / 60);
          if (e.k === 1) stay = B.length; else aside += o; B.push(e.b); O.push(o); U.push(e.k === 1 ? (-e.len / 100) * cost * picky : 0); L.push(late ? 1 : 0);
        }
        if (stay >= 0) O[stay] = Math.max(0.3, 1 - aside); else if (L.includes(0) && L.includes(1)) for (let i = L.length - 1; i >= 0; i--) if (L[i]) for (const q of [B, O, U, L]) q.splice(i, 1);
        const sum = O.reduce((x, y) => x + y, 0); return { a, B, E: O.map((o, i) => (o / sum) * Math.exp(U[i])), L };
      }).filter((q) => q.B.length));
      const pull = new Float64Array(J), f = Float64Array.from(cap, (v) => v * 0.5), F = new Float64Array(n), old = CLASS.map(() => new Float64Array(n)), wait = CLASS.map(() => new Float64Array(n));
      for (let round = 0; round < 30; round++) {
        const come = new Float64Array(J); F.fill(0);
        CLASS.forEach((cl, c) => {
          const N = G[c], M = new Float64Array(n), T = new Float64Array(n), was = old[c], next = new Float64Array(n); net.lifts.forEach((l, j) => { if (on[j]) M[l.b] = Math.exp(pull[j]); });
          for (let i = N.length - 1; i >= 0; i--) { const q = N[i]; let v = 0; for (let k = 0; k < q.B.length; k++) v += q.E[k] * (q.L[k] ? was[q.B[k]] : M[q.B[k]]); M[q.a] = v; }
          net.lifts.forEach((l, j) => { if (on[j] && M[l.t] > 0) T[l.t] += f[j] * cl.w; }); for (let k = 0; k < n; k++) T[k] += wait[c][k];
          for (const q of N) { const v = T[q.a]; if (!(v > 0) || !(M[q.a] > 0)) continue; for (let k = 0; k < q.B.length; k++) { const p = (v * q.E[k] * (q.L[k] ? was[q.B[k]] : M[q.B[k]])) / M[q.a]; if (p > 0) (q.L[k] ? next : T)[q.B[k]] += p; } }
          net.lifts.forEach((l, j) => { come[j] += T[l.b]; }); for (let k = 0; k < n; k++) F[k] += T[k]; old[c] = M; wait[c] = next;
        });
        // a lift is as busy as people come to it, held between that and what it was built for
        for (let j = 0; j < J; j++) if (on[j]) { const a = Math.max(5, come[j]); f[j] += 0.4 * (Math.min(cap[j] * 0.92, Math.sqrt(a * cap[j] * 0.5)) - f[j]); pull[j] = Math.max(-0.6, Math.min(0.6, pull[j] + 0.3 * Math.log(f[j] / a))); }
      }
      const s = new Float64Array(zones.length), m = new Float64Array(zones.length); for (let k = 0; k < n; k++) if (run[k] >= 0) { s[zone[k]] += F[k]; m[zone[k]]++; } for (let k = 0; k < zones.length; k++) sum[k] += Math.log(Math.max(1, m[k] ? (s[k] / m[k]) * crowd : 1) / wide[k]) / ways.length;
    }
    return Float32Array.from(sum, (v) => Math.max(LEAST, Math.min(MOST, Math.exp(BELIEF * (v - Math.log(PLAIN))))));
  };
}
/** Christmas to New Year and the long weekends are the busiest days of a ski season, and weekends come before the days in between. */
export function crowd(day) {
  const d = new Date(`${day}T12:00:00Z`), w = d.getUTCDay(), m = d.getUTCMonth(), q = d.getUTCDate(); if ((m === 11 && q >= 26) || (m === 0 && q <= 2)) return 1.4;
  const third = (mon) => m === mon && [0, 1, 5, 6].includes(w) && (() => { const f = new Date(Date.UTC(d.getUTCFullYear(), mon, 1)).getUTCDay(), monday = 1 + ((8 - f) % 7) + 14; return q >= monday - 3 && q <= monday; })(); if (third(0) || third(1)) return 1.35;
  return w === 0 || w === 6 ? 1.1 : w === 5 ? 1 : 0.85;
}
