// Turns run outlines into ribbons that lie on the ground: a middle line, a direction across it, and a width.
const gauss = (a, s) => { const r = Math.ceil(2.5 * s), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))); return a.map((_, i) => { let v = 0, w = 0; for (let j = -r; j <= r; j++) { const q = i + j; if (q < 0 || q >= a.length) continue; v += a[q] * k[j + r]; w += k[j + r]; } return v / w; }); };

export function ribbons(W, runs) {
  const C = [], S = [], I = [], ix = []; let n = 0;
  const strip = (pts, zone, run, woods, loop = false) => {   // pts: [x, y, half-width]
    const m = pts.length; if (m < 2) return; const base = n;
    for (let k = 0; k < m; k++) {
      const a = pts[loop ? (k - 1 + m - 1) % (m - 1) : Math.max(0, k - 1)], b = pts[loop ? (k + 1) % (m - 1) : Math.min(m - 1, k + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; const [x, y, w] = pts[k], z = W.at(x, y), rx = -dy, ry = dx;
      for (const e of [-1, 1]) { C.push(x, z, y); S.push(rx, ry, w, W.at(x + rx * w * e, y + ry * w * e) - z); I.push(zone(k), run, e, woods); n++; }
      if (k) { const i = base + 2 * k; ix.push(i - 2, i - 1, i, i - 1, i + 1, i); }
    }
  };
  for (const r of runs) {
    const woods = r.t ? 1 : 0;
    for (const L of r.lines) {
      const w = gauss(L.p.map((p) => p[2]), 1.4), pts = L.p.map((p, k) => [p[0], p[1], w[k]]), s = L.s.slice(), cap = (a, b, hw) => { const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1; return [[0.45, 0.89], [0.8, 0.6], [0.98, 0.18]].map(([f, g]) => [a[0] + (dx / l) * hw * f, a[1] + (dy / l) * hw * f, hw * g]); };
      if (pts.length > 1) { const head = cap(pts[0], pts[1], pts[0][2]).reverse(), tail = cap(pts[pts.length - 1], pts[pts.length - 2], pts[pts.length - 1][2]); pts.unshift(...head); pts.push(...tail); s.unshift(0, 0, 0); s.push(L.len, L.len, L.len); }
      strip(pts, (k) => L.zone + Math.max(0, Math.min(L.nz - 1, (s[k] / (L.len || 1)) * L.nz - 0.5)), r.idx, woods);
    }
    if (r.poly) { const P = [...r.poly, r.poly[0]], z = zoneIn(r), q = []; for (let k = 0; k + 1 < P.length; k++) { const l = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]), m = Math.max(1, Math.round(l / 14)); for (let j = 0; j < m; j++) q.push([P[k][0] + ((P[k + 1][0] - P[k][0]) * j) / m, P[k][1] + ((P[k + 1][1] - P[k][1]) * j) / m, 1.5]); } q.push(q[0]); strip(q, (k) => z(q[k][0], q[k][1]), r.idx, woods, true); }
  }
  return { C: new Float32Array(C), S: new Float32Array(S), I: new Float32Array(I), ix: new Uint32Array(ix) };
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
