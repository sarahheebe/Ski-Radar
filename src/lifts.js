// Chairlifts and gondolas: towers, cables, stations, and the loop each chair travels. Painted dark green, as Deer Valley's are.
const mix = (a, b, t) => a + (b - a) * t, N = 256;

/** Collects boxes into one shape. A corner may also be tied to the ground or cable (wy) and to either side of the lift (wz). */
function kit(four) {
  const v = [], n = [], w = [], c = []; const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const quad = (a, b, d, e, N, col) => { for (const q of [a, b, d, a, d, e]) { v.push(q[0], q[1], q[2]); w.push(q[3] ?? 0, q[4] ?? 0); n.push(...N); c.push(...col); } };
  const box = (cx, cy, cz, hx, hy, hz, col, part = 0, wy = [0, 0], wz = [0, 0]) => { for (const f of F) { const u = [f[1], f[2], f[0]], t = [f[2], f[0], f[1]], at = (a, b) => { const p = [0, 1, 2].map((i) => f[i] + u[i] * a + t[i] * b); return [cx + p[0] * hx, cy + p[1] * hy, cz + p[2] * hz, p[1] > 0 ? wy[1] : wy[0], p[2] > 0 ? wz[1] : wz[0]]; }; quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), f, four ? [...col, part] : col); } };
  return { box, quad, out: () => ({ v: new Float32Array(v), n: new Float32Array(n), w: new Float32Array(w), c: new Float32Array(c), count: v.length / 3 }) };
}

export function chairShapes() {
  const steel = [0.17, 0.24, 0.23], pad = [0.06, 0.35, 0.26], dark = [0.1, 0.16, 0.16], jacket = [1, 0, 0];
  const full = kit(true); full.box(0, 0.05, 0, 0.36, 0.17, 0.13, dark); full.box(-0.05, -1.1, 0, 0.075, 1.1, 0.075, steel); full.box(-0.1, -2.2, 0, 0.07, 0.07, 1.28, steel); for (const z of [-1.22, 1.22]) full.box(-0.15, -2.72, z, 0.055, 0.55, 0.055, steel);
  full.box(-0.32, -2.76, 0, 0.08, 0.42, 1.2, pad); full.box(0.1, -3.2, 0, 0.43, 0.075, 1.2, pad); full.box(0.56, -2.8, 0, 0.045, 0.045, 1.16, steel); full.box(0.61, -3.26, 0, 0.04, 0.46, 0.04, steel); full.box(0.63, -3.74, 0, 0.05, 0.045, 0.8, steel);
  [-0.9, -0.3, 0.3, 0.9].forEach((z, i) => { full.box(0.0, -2.72, z, 0.18, 0.36, 0.22, jacket, i + 1); full.box(0.02, -2.2, z, 0.14, 0.15, 0.13, [0.12, 0.14, 0.2], i + 1); full.box(0.3, -3.03, z, 0.32, 0.11, 0.17, [0.17, 0.2, 0.28], i + 1); full.box(0.62, -3.4, z, 0.1, 0.33, 0.14, [0.17, 0.2, 0.28], i + 1); full.box(0.86, -3.78, z, 0.85, 0.035, 0.075, jacket, i + 1); });
  const lite = kit(true); lite.box(-0.05, -1.1, 0, 0.13, 1.15, 0.13, steel); lite.box(-0.3, -2.72, 0, 0.14, 0.5, 1.25, pad); lite.box(0.14, -3.2, 0, 0.5, 0.13, 1.25, pad); [-0.8, 0, 0.8].forEach((z, i) => lite.box(0.05, -2.68, z, 0.24, 0.62, 0.28, jacket, i + 1));
  const cabin = kit(true), shell = [0.07, 0.3, 0.23], glass = [0.12, 0.17, 0.2], blue = [0.06, 0.35, 0.26]; cabin.box(0, 0.05, 0, 0.5, 0.18, 0.15, dark); cabin.box(0, -1, 0, 0.09, 1, 0.09, steel); cabin.box(0, -2.08, 0, 0.95, 0.12, 0.9, shell); cabin.box(0, -2.72, 0, 1.12, 0.56, 1.06, glass); for (const x of [-1.1, 1.1]) for (const z of [-1.04, 1.04]) cabin.box(x, -2.72, z, 0.07, 0.58, 0.07, shell); cabin.box(0, -3.62, 0, 1.16, 0.38, 1.1, blue); cabin.box(0, -4.06, 0, 1.0, 0.1, 0.95, shell); for (const z of [-1.24, 1.24]) cabin.box(0, -3.3, z, 0.5, 0.75, 0.07, dark);
  return { full: full.out(), lite: lite.out(), cabin: cabin.out() };
}

/** A skier in a tuck, a metre and three quarters tall, looking along +x. */
export function skierShape() {
  const k = kit(false), jacket = [1, 0.33, 0.12], trousers = [0.1, 0.13, 0.22], skin = [0.93, 0.76, 0.64], helmet = [0.97, 0.98, 1], ski = [0.98, 0.79, 0.16], pole = [0.16, 0.19, 0.27];
  /* a bar from one point to another, square in section */
  const bar = (a, b, r, col) => { const d = a.map((v, i) => b[i] - v), l = Math.hypot(...d), f = d.map((v) => v / l), u0 = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], c = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], n = (p) => { const m = Math.hypot(...p); return p.map((v) => v / m); }, s = n(c(f, u0)), u = c(s, f), at = (e, i, j) => e.map((v, q) => v + (s[q] * i + u[q] * j) * r); for (const [N, i0, j0, i1, j1] of [[s, 1, -1, 1, 1], [s.map((v) => -v), -1, 1, -1, -1], [u, 1, 1, -1, 1], [u.map((v) => -v), -1, -1, 1, -1]]) k.quad(at(a, i0, j0), at(b, i0, j0), at(b, i1, j1), at(a, i1, j1), N, col); k.quad(at(a, -1, -1), at(a, 1, -1), at(a, 1, 1), at(a, -1, 1), f.map((v) => -v), col); k.quad(at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1), f, col); };
  for (const z of [-0.17, 0.17]) { k.box(0.06, 0.03, z, 0.92, 0.028, 0.055, ski); bar([0.95, 0.04, z], [1.13, 0.15, z], 0.045, ski); k.box(0.02, 0.17, z, 0.17, 0.12, 0.075, pole); bar([0.02, 0.24, z], [0.27, 0.58, z * 1.15], 0.088, trousers); bar([0.27, 0.58, z * 1.15], [-0.1, 0.88, z * 0.75], 0.105, trousers); }
  bar([-0.12, 0.84, 0], [0.26, 1.34, 0], 0.2, jacket); for (const z of [-1, 1]) { bar([0.2, 1.3, z * 0.23], [0.34, 1.02, z * 0.4], 0.07, jacket); bar([0.34, 1.02, z * 0.4], [0.62, 1.07, z * 0.36], 0.062, jacket); bar([0.64, 1.09, z * 0.37], [-0.42, 0.42, z * 0.52], 0.022, pole); }
  k.box(0.4, 1.53, 0, 0.13, 0.15, 0.13, helmet); k.box(0.52, 1.52, 0, 0.035, 0.055, 0.11, pole); k.box(0.5, 1.43, 0, 0.05, 0.05, 0.075, skin); return k.out();
}
export function towerShape() { const k = kit(false), st = [0.08, 0.33, 0.25], dk = [0.06, 0.24, 0.19]; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.2832, b = ((i + 1) / 6) * 6.2832, m = (a + b) / 2, p = (g, r, w) => [Math.cos(g) * r, 0, Math.sin(g) * r, w, 0]; k.quad(p(a, 0.62, 0), p(b, 0.62, 0), p(b, 0.42, 1), p(a, 0.42, 1), [Math.cos(m), 0, Math.sin(m)], st); } k.box(0, 0.42, 0, 0.28, 0.27, 0.3, st, 0, [1, 1], [-1, 1]); for (const s of [-1, 1]) k.box(0, 0.12, 0, 1.7, 0.2, 0.24, dk, 0, [1, 1], [s, s]); return k.out(); }
export function stationShape() {
  const k = kit(false), roof = [0.07, 0.34, 0.255], band = [0.9, 0.93, 0.95], dk = [0.06, 0.2, 0.165], ring = [[-4.6, -1.3], [-4.9, 0.4], [-4.1, 1.9], [-2.2, 2.7], [2.2, 2.7], [4.1, 1.9], [4.9, 0.4], [4.6, -1.3]], X = [[-7, 0.55], [-5.6, 0.9], [-3, 1], [8, 1], [10.6, 0.88], [12, 0.5]];
  for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j < ring.length; j++) { const a = ring[j], b = ring[(j + 1) % ring.length], [x0, s0] = X[i], [x1, s1] = X[i + 1], p = (x, s, q) => [x, q[1] * s, q[0] * s, 1, 0], ny = -(b[0] - a[0]), nz = b[1] - a[1], l = Math.hypot(ny, nz) || 1; k.quad(p(x0, s0, a), p(x1, s1, a), p(x1, s1, b), p(x0, s0, b), [0, -ny / l, -nz / l], j === 7 ? dk : j === 0 || j === 6 ? dk : j === 1 || j === 5 ? band : roof); }
  for (const [x, s, nx] of [[-7, 0.55, -1], [12, 0.5, 1]]) for (let j = 1; j + 1 < ring.length; j++) { const p = (q) => [x, q[1] * s, q[0] * s, 1, 0]; k.quad(p(ring[0]), p(ring[j]), p(ring[j + 1]), p(ring[j + 1]), [nx, 0, 0], roof); }
  for (const x of [-2.5, 6.5]) k.box(x, 0, 0, 0.55, 0.8, 1.3, dk, 0, [0, 1]); return k.out();
}

export function lifts(W, list) {
  const path = new Float32Array(N * 2 * 4 * list.length), cable = { a: [], b: [], k: [] }, towers = { i: [], j: [] }, stations = { i: [], j: [] };
  const out = list.map((L, row) => {
    const pts = []; for (let k = 0; k < L.p.length; k += 2) pts.push([L.p[k], L.p[k + 1]]); const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const len = cum[cum.length - 1], gon = L.t === 1;
    const seg = (s) => { let k = 1; while (k < cum.length - 1 && cum[k] < s) k++; return k; }, along = (s) => { const k = seg(s), f = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1); return [mix(pts[k - 1][0], pts[k][0], f), mix(pts[k - 1][1], pts[k][1], f)]; };
    // the direction eases round a bend, so chairs do not jump sideways there
    const dirAt = (k) => { const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, dir = (s) => { const k = seg(s); let d = dirAt(k); for (const j of [k - 1, k]) { if (j < 1 || j >= pts.length - 1) continue; const g = Math.abs(s - cum[j]); if (g < 25) { const e = dirAt(j), f = dirAt(j + 1), t = 0.5 + ((s - cum[j]) / 25) * 0.5; d = [mix(e[0], f[0], t), mix(e[1], f[1], t)]; } } const l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l]; };
    const n = Math.max(2, Math.round(len / (gon ? 150 : 105))), H = gon ? 15 : 11, tow = []; for (let k = 0; k <= n; k++) { const s = (len * k) / n, q = along(s); tow.push([s, W.at(q[0], q[1]) + (k === 0 || k === n ? (gon ? 7 : 5.5) : H)]); }
    // lift the cable wherever a rise in the ground would come too close
    for (let pass = 0; pass < 3; pass++) for (let k = 1; k <= n; k++) for (let j = 1; j < 6; j++) { const s = mix(tow[k - 1][0], tow[k][0], j / 6), q = along(s), z = mix(tow[k - 1][1], tow[k][1], j / 6) - 4 * (j / 6) * (1 - j / 6) * (len / n) * 0.02, low = W.at(...q) + 5.5 - z; if (low > 0) { if (k - 1 > 0) tow[k - 1][1] += low * 0.6; if (k < n) tow[k][1] += low * 0.6; } }
    const alt = (s) => { const k = Math.min(n, Math.max(1, Math.ceil((s / len) * n))), f = (s - tow[k - 1][0]) / (tow[k][0] - tow[k - 1][0] || 1); return mix(tow[k - 1][1], tow[k][1], f) - 4 * f * (1 - f) * (len / n) * 0.02; };
    tow.forEach(([s, z], k) => { const q = along(s), d = dir(s), g = W.at(...q), end = k === 0 || k === n; if (!end) { towers.i.push(q[0], q[1], g - 1, z - g + 1); towers.j.push(d[0], d[1], row, 1); } else { const o = k ? 1 : -1; stations.i.push(q[0], q[1], g - 1, z - g + 1); stations.j.push(d[0] * o, d[1] * o, row, gon ? 1.35 : len < 420 ? 0.7 : 1); } });
    const from = cable.k.length / 4, m = n * 5; for (let k = 0; k < m; k++) for (const sd of [-1, 1]) { const s0 = (len * k) / m, s1 = (len * (k + 1)) / m, a = along(s0), b = along(s1), d = dir((s0 + s1) / 2); cable.a.push(a[0], a[1], alt(s0), 0); cable.b.push(b[0], b[1], alt(s1), 0); cable.k.push(-d[1], d[0], sd, row); }
    const e = Math.min(0.12, 60 / (2 * len + 120));   /* chairs slow down through the stations, as real ones do */ for (let i = 0; i < N; i++) {
      const u = i / N; let s, ox, oy, tx, ty; const cap = (d, a) => { const c = Math.cos(a), g = Math.sin(a), nx = -d[1], ny = d[0]; ox = nx * c + d[0] * g; oy = ny * c + d[1] * g; tx = -nx * g + d[0] * c; ty = -ny * g + d[1] * c; };
      if (u < 0.5 - e) { s = (u / (0.5 - e)) * len; const d = dir(s); ox = -d[1]; oy = d[0]; tx = d[0]; ty = d[1]; } else if (u < 0.5) { s = len; cap(dir(len), ((u - 0.5 + e) / e) * Math.PI); } else if (u < 1 - e) { s = (1 - (u - 0.5) / (0.5 - e)) * len; const d = dir(s); ox = d[1]; oy = -d[0]; tx = -d[0]; ty = -d[1]; } else { s = 0; const d = dir(0); cap([-d[0], -d[1]], ((u - 1 + e) / e) * Math.PI); }
      const q = along(s), o = (row * N * 2 + 2 * i) * 4; path.set([q[0], q[1], alt(s), 0, ox, oy, tx, ty], o);
    }
    const mid = along(len / 2), bx = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))], zs = tow.map((t) => t[1]);
    return { ...L, row, len, half: Math.floor(N * (0.5 - e)), cable: [from, cable.k.length / 4 - from], xs: pts.map((p) => p[0]), ys: pts.map((p) => p[1]), rise: Math.abs(W.at(...pts[pts.length - 1]) - W.at(...pts[0])), count: Math.max(4, Math.round((2 * len) / (gon ? 95 : 48) / 4) * 4), open: true, phase: (row * 0.37) % 1, mid: [mid[0], alt(len / 2), mid[1]], seats: [0.5, 0.36, 0.64, 0.22, 0.78].map((f) => { const at = (v) => { const q = along(v); return [q[0], alt(v), q[1]]; }, h = Math.min(len * 0.12, 90); return { m: at(f * len), a: at(f * len - h), b: at(f * len + h) }; }), ball: [(bx[0] + bx[2]) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, (bx[1] + bx[3]) / 2, Math.hypot(bx[2] - bx[0], bx[3] - bx[1], Math.max(...zs) - Math.min(...zs)) / 2 + 80] };
  });
  return { list: out, path, N, cable: { a: new Float32Array(cable.a), b: new Float32Array(cable.b), k: new Float32Array(cable.k), n: cable.k.length / 4 }, towers: { i: new Float32Array(towers.i), j: new Float32Array(towers.j), n: towers.i.length / 4 }, stations: { i: new Float32Array(stations.i), j: new Float32Array(stations.j), n: stations.i.length / 4 } };
}
