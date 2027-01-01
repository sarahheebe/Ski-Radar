// Turns run outlines into ribbons that lie on the ground: a middle line, a direction across it, and a width.
import { pieces, gaps } from './edges.js';

/** Inside a sharp bend the edge of a wide run would run back over itself. There it turns in one point. `E`: one side, `pts`: the middle line with its half-widths. */
function unfold(E, pts, N) {
  const m = E.length, meet = (p, q, r, t) => { const ax = q[0] - p[0], ay = q[1] - p[1], bx = t[0] - r[0], by = t[1] - r[1], d = ax * by - ay * bx; if (Math.abs(d) < 1e-6) return null; const u = ((r[0] - p[0]) * by - (r[1] - p[1]) * bx) / d, v = ((r[0] - p[0]) * ay - (r[1] - p[1]) * ax) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [p[0] + ax * u, p[1] + ay * u] : null; };
  for (let a = 0; a + 2 < m; a++) { const far = 5 * pts[a][2] + 20; for (let b = Math.min(m - 2, a + 26); b > a + 1; b--) { if (Math.hypot(pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]) > far) continue; const X = meet(E[a], E[a + 1], E[b], E[b + 1]); if (!X) continue; for (let k = a + 1; k <= b; k++) E[k] = X; a = b - 1; break; } }
  // and where the run begins or ends within a bend, the inner side waits for the outer one
  const back = (p, q, n) => (q[0] - p[0]) * n[1] - (q[1] - p[1]) * n[0] < 0, h = m >> 1; for (let k = h; k + 1 < m; k++) if (back(E[k], E[k + 1], N[k + 1])) E[k + 1] = E[k]; for (let k = h; k > 0; k--) if (back(E[k - 1], E[k], N[k - 1])) E[k - 1] = E[k];
  return E;
}
export function ribbons(W, runs) {
  const C = [], S = [], I = [], ix = []; let n = 0;
  const strip = (pts, zone, run, woods, loop = false) => {   // pts: [x, y, half-width]
    const m = pts.length; if (m < 2) return; const base = n;
    const N = pts.map((p, k) => { if (p.length > 5) return [p[5], p[6]]; const a = pts[loop ? (k - 1 + m - 1) % (m - 1) : Math.max(0, k - 1)], b = pts[loop ? (k + 1) % (m - 1) : Math.min(m - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
    const [A, B] = loop ? [] : [-1, 1].map((e) => unfold(pts.map((p, k) => [p[0] + e * N[k][0] * p[2], p[1] + e * N[k][1] * p[2]]), pts, N));
    // each side's outline stands off square to that side, also where a neighbour cuts the run at a slant
    const off = loop ? null : [A, B].map((E) => E.map((p, k) => { let a = k, b = k; const same = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.3; if (a > 0) a--; if (b < m - 1) b++; while (a > 0 && same(E[a])) a--; while (b < m - 1 && same(E[b])) b++; const dx = E[b][0] - E[a][0], dy = E[b][1] - E[a][1], l = Math.hypot(dx, dy); return l > 0.3 ? [-dy / l, dx / l] : N[k]; }));
    for (let k = 0; k < m; k++) for (const e of [-1, 1]) {
      let [x, y, w] = pts[k], [rx, ry] = N[k]; if (!loop) { const p = (e < 0 ? A : B)[k]; w = Math.max(0.2, Math.hypot(B[k][0] - A[k][0], B[k][1] - A[k][1]) / 2); [rx, ry] = off[e < 0 ? 0 : 1][k]; x = p[0] - e * rx * w; y = p[1] - e * ry * w; }
      const z = W.at(x, y); C.push(x, z, y, pts[k].length > 8 ? pts[k][e < 0 ? 7 : 8] : 1); S.push(rx, ry, w, W.at(x + rx * w * e, y + ry * w * e) - z); I.push(zone(k), run, e, woods); n++;
      if (k && e > 0) { const i = base + 2 * k; ix.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
  };
  const cap = (a, b, hw) => { const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1; return [[0.3, 0.955], [0.57, 0.82], [0.8, 0.6], [0.95, 0.31], [1, 0.05]].map(([f, g]) => [a[0] + (dx / l) * hw * f, a[1] + (dy / l) * hw * f, hw * g, a[3]]); };
  for (const r of runs.slice().sort((a, b) => (a.o ?? 0) - (b.o ?? 0))) {   /* first those that others flow into */
    const woods = r.t ? 1 : 0;
    r.lines.forEach((L, q) => { for (const l of pieces(L, r.e?.[q], r.tips?.[q], r.fl?.[q])) { const n = l.length, pts = [...(l.round[0] ? cap(l[0], l[1], l[0][2]).reverse() : []), ...l, ...(l.round[1] ? cap(l[n - 1], l[n - 2], l[n - 1][2]) : [])]; strip(pts, (k) => L.zone + Math.max(0, Math.min(L.nz - 1, (pts[k][3] / (L.len || 1)) * L.nz - 0.5)), r.idx, woods); } });
    if (r.poly) { const P = [...r.poly, r.poly[0]], z = zoneIn(r), q = []; for (let k = 0; k + 1 < P.length; k++) { const l = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]), m = Math.max(1, Math.round(l / 7)); for (let j = 0; j < m; j++) q.push([P[k][0] + ((P[k + 1][0] - P[k][0]) * j) / m, P[k][1] + ((P[k + 1][1] - P[k][1]) * j) / m, 1.5]); } q.push(q[0]); strip(q, (k) => z(q[k][0], q[k][1]), r.idx, woods, true); }
  }
  // where a run goes under another it is interrupted; when that other one is closed, a bridge joins it up again. They stand at the end of the list, each with who lies over whom.
  const n0 = ix.length, bridges = []; for (const r of runs) r.lines.forEach((L, q) => { for (const g of gaps(L, r.e?.[q], r.fl?.[q])) {
    const m = g[g.length >> 1]; let best = null; for (const o of runs) for (const K of o.lines) { if (K === L) continue; for (let i = 0; i + 1 < K.p.length; i++) { const [ax, ay, aw] = K.p[i], [bx, by, bw] = K.p[i + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((m[0] - ax) * dx + (m[1] - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(m[0] - ax - t * dx, m[1] - ay - t * dy) - aw - (bw - aw) * t; if (!best || d < best.d) best = { d, o }; } }
    if (!best || best.d > 4 || best.o === r) continue; const at = ix.length; strip(g, (k) => L.zone + Math.max(0, Math.min(L.nz - 1, (g[k][3] / (L.len || 1)) * L.nz - 0.5)), r.idx, r.t ? 1 : 0); bridges.push({ run: r.idx, zone: L.zone, over: best.o.first, at, n: ix.length - at });
  } });
  return { C: new Float32Array(C), S: new Float32Array(S), I: new Float32Array(I), ix: new Uint32Array(ix), n: n0, bridges };
}
const zoneIn = (r) => { const A = r.axis, vx = A[2][0] - A[0][0], vy = A[2][1] - A[0][1], vv = vx * vx + vy * vy || 1; return (x, y) => r.first + Math.max(0, Math.min(2, (((x - A[0][0]) * vx + (y - A[0][1]) * vy) / vv) * 2)); };

/** Open bowls and tree stands: a surface that follows the ground. */
export function areas(W, runs) {
  const P = [], I = [], woods = [];
  for (const r of runs) {
    if (!r.poly) continue; const z = zoneIn(r), put = (p) => { P.push(p[0], W.at(p[0], p[1]), p[1]); I.push(z(p[0], p[1]), r.idx); woods.push(r.t ? 1 : 0); }, long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 22, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const cut = (a, b, c) => { const ab = long(a, b), bc = long(b, c), ca = long(c, a); if (ab && bc && ca) { const d = mid(a, b), e = mid(b, c), f = mid(c, a); cut(a, d, f); cut(d, b, e); cut(f, e, c); cut(d, e, f); } else if (ab && bc) { const d = mid(a, b), e = mid(b, c); cut(d, b, e); cut(a, d, e); cut(a, e, c); } else if (bc && ca) cut2(b, c, a); else if (ca && ab) cut2(c, a, b); else if (ab) { const d = mid(a, b); cut(a, d, c); cut(d, b, c); } else if (bc) { const d = mid(b, c); cut(b, d, a); cut(d, c, a); } else if (ca) { const d = mid(c, a); cut(c, d, b); cut(d, a, b); } else { put(a); put(b); put(c); } }, cut2 = (a, b, c) => { const d = mid(a, b), e = mid(b, c); cut(d, b, e); cut(a, d, e); cut(a, e, c); };
    // ears off the outline, one by one
    let Q = r.poly.slice(); const area = Q.reduce((s, p, i) => { const q = Q[(i + 1) % Q.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (area < 0) Q.reverse(); const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0;
    while (Q.length > 3 && guard++ < 500) { let done = false; for (let i = 0; i < Q.length; i++) { const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length]; if (cr(a, b, c) <= 0) continue; if (Q.some((p) => p !== a && p !== b && p !== c && cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0)) continue; cut(a, b, c); Q.splice(i, 1); done = true; break; } if (!done) break; } if (Q.length === 3) cut(...Q);
  }
  return { P: new Float32Array(P), I: new Float32Array(I), woods: new Float32Array(woods), n: P.length / 3 };
}
