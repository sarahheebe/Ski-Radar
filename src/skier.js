// The skier: a grown-up in a red shell, dark pants, helmet and goggles, knees bent and hands forward, the way people really ski. Twice: as a shape for the mountain
// (skiing, or sitting on a chair), and drawn from the side for the graphs.
const mix = (a, b, t) => a + (b - a) * t, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (p) => { const l = Math.hypot(...p) || 1; return p.map((v) => v / l); };
const C = { shell: '#d63a2f', dark: '#a82a22', yoke: '#232c4a', pants: '#2b3555', shade: '#1e2640', boot: '#e8ecf4', ink: '#141a30', glove: '#1a2038', skin: '#eab892', helmet: '#f5f8fc', trim: '#d63a2f', lens: '#f0a020', glare: '#fff3cf', ski: '#1f6fe0', tip: '#f5f8fc', pole: '#39425f', green: '#125a43' }, rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
/** Height of the rope above a seated skier's feet, before scaling. */
export const HANG = 2.62;

/** Rounded parts gathered into one mesh. */
function clay() {
  const v = [], n = [], c = [], ix = [], point = (p, m, col) => { v.push(...p); n.push(...unit(m)); c.push(...col); }, skin = (first, rows, cols) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
  /** A ball squeezed to the radii `r`, leaning forward by `lean`; `low` and `high` cut it off, from -1 at its foot to 1 at its top. */
  function ball(at, r, col, { low = -1, high = 1, lean = 0, cols = 16, rows = 10 } = {}) {
    const first = v.length / 3, k = rgb(col), a = Math.asin(low), b = Math.asin(high), co = Math.cos(lean), si = Math.sin(lean), turn = ([x, y, z]) => [x * co + y * si, y * co - x * si, z];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = mix(a, b, i / rows), t = (j / cols) * 2 * Math.PI, d = [Math.cos(p) * Math.cos(t), Math.sin(p), Math.cos(p) * Math.sin(t)]; point(add(at, turn(d.map((q, s) => q * r[s]))), turn(d.map((q, s) => q / r[s])), k); } skin(first, rows, cols);
  }
  /** A soft rod through the points `P`, `r` thick, or flat with [height, width]; its ends are round. `taper` makes it thinner or thicker along the way. */
  function rod(P, r, col, { cols = 10, fine = 4, taper = null } = {}) {
    const first = v.length / 3, k = rgb(col), [ra, rb] = Array.isArray(r) ? r : [r, r], Q = []; for (let i = 0; i + 1 < P.length; i++) { const p = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let s = 0; s < fine; s++) { const t = s / fine; Q.push([0, 1, 2].map((q) => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t ** 3))); } } Q.push(P[P.length - 1]);
    const rings = [], L = Q.length - 1; Q.forEach((q, i) => { const T = unit(add(Q[Math.min(L, i + 1)], Q[Math.max(0, i - 1)], -1)), S = unit(Math.abs(T[1]) > 0.93 ? cross([1, 0, 0], T) : cross(T, [0, 1, 0])), U = cross(S, T), g = taper ? taper(i / L) : 1; const put = (o, w, e) => rings.push({ q: add(q, T, o), T, S, U, w: w * g, e }); if (i === 0) for (const a of [80, 50, 22]) put(-Math.sin((a * Math.PI) / 180) * ra * g, Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)); put(0, 1, 0); if (i === L) for (const a of [22, 50, 80]) put(Math.sin((a * Math.PI) / 180) * ra * g, Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)); });
    for (const { q, T, S, U, w, e } of rings) for (let j = 0; j <= cols; j++) { const t = (j / cols) * 2 * Math.PI, y = Math.cos(t), z = Math.sin(t); point(add(add(q, U, y * ra * w), S, z * rb * w), add(add(U.map((m) => (m * y) / ra), S, z / rb).map((m) => m * Math.max(0.05, w)), T, e / ra), k); } skin(first, rings.length - 1, cols);
  }
  /** A ring lying flat around `at`, `R` wide and `r` thick. */
  function ring(at, [rx, rz], r, col, lean = 0, cols = 22) { const first = v.length / 3, k = rgb(col), co = Math.cos(lean), si = Math.sin(lean), turn = ([x, y, z]) => [x * co + y * si, y * co - x * si, z], rows = 8; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const a = (i / rows) * 2 * Math.PI, t = (j / cols) * 2 * Math.PI, o = Math.cos(a), h = Math.sin(a); point(add(at, turn([Math.cos(t) * (rx + o * r), h * r * 1.15, Math.sin(t) * (rz + o * r)])), turn([Math.cos(t) * o, h, Math.sin(t) * o]), k); } skin(first, rows, cols); }
  return { ball, rod, ring, out: () => ({ v: new Float32Array(v), n: new Float32Array(n), c: new Float32Array(c), ix: new Uint16Array(ix) }) };
}

/** The skier in his stance, about 1.8 high, looking along +x with his skis on the ground, or `seated` on a chair that hangs from a rope `HANG` above. */
export function skierShape(seated = false) {
  const k = clay(), both = (f) => [-1, 1].forEach(f), Z = 0.145;
  // skis: wide at the shovel and the tail, narrow under the boot, tips turned up
  both((s) => {
    const z = s * Z, x0 = seated ? 0.52 : 0.04; k.rod([[x0 - 0.86, 0.045, z], [x0 - 0.5, 0.024, z], [x0, 0.024, z], [x0 + 0.52, 0.026, z], [x0 + 0.8, 0.07, z], [x0 + 0.96, 0.18, z]], [0.022, 0.066], C.ski, { fine: 4, taper: (f) => (f < 0.5 ? mix(1.08, 0.86, f * 2) : f < 0.84 ? mix(0.86, 1.16, (f - 0.5) / 0.34) : mix(1.16, 0.7, (f - 0.84) / 0.16)) }); k.rod([[x0 + 0.72, 0.052, z], [x0 + 0.84, 0.098, z], [x0 + 0.955, 0.187, z]], [0.024, 0.066], C.tip, { fine: 3, taper: (f) => mix(1.1, 0.72, f) });
    // boots, bindings and legs
    k.ball([x0 + 0.03, 0.105, z], [0.165, 0.062, 0.062], C.boot); k.rod([[x0 - 0.045, 0.11, z], [x0 - 0.02, 0.18, z], [x0 + 0.008, 0.25, z]], [0.076, 0.066], C.boot, { fine: 2 }); k.rod([[x0 - 0.13, 0.055, z], [x0 + 0.19, 0.055, z]], [0.022, 0.05], C.ink, { fine: 1 });
    if (seated) { k.rod([[-0.1, 0.62, s * 0.105], [0.18, 0.625, s * 0.125], [0.42, 0.6, z]], [0.105, 0.1], C.pants, { cols: 14, fine: 4 }); k.rod([[0.42, 0.6, z], [0.49, 0.44, z], [0.515, 0.25, z]], [0.098, 0.09], C.pants, { cols: 14, fine: 4 }); }
    else { k.rod([[-0.1, 0.86, s * 0.095], [0.06, 0.72, s * 0.125], [0.235, 0.555, s * 0.15]], [0.122, 0.112], C.pants, { cols: 14, fine: 4, taper: (f) => mix(1.04, 0.84, f) }); k.rod([[0.235, 0.56, s * 0.15], [0.14, 0.4, z], [0.045, 0.235, z]], [0.103, 0.092], C.pants, { cols: 14, fine: 4, taper: (f) => mix(0.97, 1, f) }); }
  });
  // the shell over hips, back and chest, with a darker yoke over the shoulders and a pale line across the chest
  const B = seated ? [[-0.12, 0.66, 0], [-0.13, 0.86, 0], [-0.09, 1.05, 0], [-0.03, 1.22, 0]] : [[-0.13, 0.86, 0], [-0.07, 1.02, 0], [0.04, 1.19, 0], [0.16, 1.33, 0]], N = B[3]; k.rod(B, [0.142, 0.188], C.shell, { cols: 20, fine: 6, taper: (f) => (f < 0.35 ? mix(1.0, 0.95, f / 0.35) : f < 0.75 ? mix(0.95, 1.1, (f - 0.35) / 0.4) : mix(1.1, 0.86, (f - 0.75) / 0.25)) });
  const M = add(B[2], add(N, B[2], -1), 0.62); k.rod([M, add(M, add(N, M, -1), 0.6), N], [0.158, 0.206], C.yoke, { cols: 20, fine: 4, taper: (f) => mix(0.99, 0.8, f) }); k.rod([add(M, add(N, M, -1), -0.42), add(M, add(N, M, -1), -0.2)], [0.1555, 0.2055], C.tip, { cols: 20, fine: 1, taper: () => 1 });
  both((s) => {
    const a = add(N, [-0.015, -0.03, s * 0.185]), [e, hand] = seated ? [[0.02, 1.0, s * 0.3], [0.3, 0.86, s * 0.2]] : [[0.17, 1.085, s * 0.345], [0.46, 1.04, s * 0.335]], d = unit(add(hand, e, -1)); k.ball(a, [0.098, 0.1, 0.092], C.yoke); k.rod([a, add(mix3(a, e, 0.5), [-0.02, 0, s * 0.02]), e], 0.082, C.shell, { cols: 12, fine: 4, taper: (f) => mix(1.08, 0.88, f) }); k.rod([e, mix3(e, hand, 0.5), hand], 0.072, C.shell, { cols: 12, fine: 3, taper: (f) => mix(1, 0.86, f) }); k.rod([add(hand, d, -0.035), add(hand, d, 0.03)], 0.068, C.glove, { cols: 12, fine: 1 }); k.ball(add(hand, d, 0.085), [0.078, 0.068, 0.058], C.glove, { cols: 12, rows: 8 });
    if (!seated) { const g = add(hand, d, 0.085), top = add(g, [0.075, 0.075, 0]), tip = [-0.44, 0.3, s * 0.43]; k.rod([top, g, tip], 0.0135, C.pole, { cols: 6, fine: 1 }); k.rod([top, add(top, add(g, top, -1), 0.7)], 0.024, C.ink, { cols: 8, fine: 1 }); const q = mix3(tip, g, 0.055); k.ball(q, [0.05, 0.05, 0.05], C.ink, { rows: 5, cols: 10, low: -0.3, high: 0.3 }); }
  });
  if (seated) k.rod([[0.36, 0.9, -0.5], [0.38, 0.92, 0], [0.36, 0.9, 0.62]], 0.0135, C.pole, { cols: 6 });
  // neck gaiter and face; helmet with ear pads and a peak; goggles worn where they belong
  const H = add(N, seated ? [0.04, 0.29, 0] : [0.145, 0.265, 0]); k.rod([add(N, [0.01, 0.06, 0]), mix3(N, H, 0.52), add(H, [0.012, -0.085, 0])], [0.088, 0.084], C.yoke, { cols: 14, fine: 3 });
  k.ball(add(H, [0.028, -0.01, 0]), [0.112, 0.135, 0.1], C.skin, { cols: 18, rows: 12 }); k.ball(add(H, [0.134, -0.07, 0]), [0.032, 0.032, 0.021], C.skin, { cols: 10, rows: 6 }); k.ball(add(H, [0.05, -0.125, 0]), [0.096, 0.05, 0.09], C.yoke, { cols: 16, rows: 8 });
  k.ball(add(H, [-0.01, 0.045, 0]), [0.174, 0.163, 0.15], C.helmet, { low: -0.3, lean: -0.42, cols: 24, rows: 12 }); k.rod([add(H, [-0.15, 0.105, 0]), add(H, [-0.03, 0.208, 0]), add(H, [0.115, 0.165, 0])], [0.012, 0.03], C.trim, { cols: 10, fine: 4 }); both((s) => { k.ball(add(H, [-0.03, -0.055, s * 0.113]), [0.056, 0.066, 0.03], C.ink, { cols: 14, rows: 8 }); }); k.ring(add(H, [-0.004, 0.02, 0]), [0.165, 0.145], 0.016, C.ink, 0.1, 26);
  k.ball(add(H, [0.098, 0.012, 0]), [0.074, 0.075, 0.122], C.ink, { cols: 20, rows: 12 }); k.ball(add(H, [0.12, 0.013, 0]), [0.068, 0.059, 0.107], C.lens, { cols: 20, rows: 12 }); k.ball(add(H, [0.177, 0.036, -0.036]), [0.012, 0.012, 0.03], C.glare, { cols: 10, rows: 6 });
  if (seated) { // the chair, in the dark green of the lifts
    k.rod([[0.3, 0.47, -0.46], [0.3, 0.47, 0], [0.3, 0.47, 0.46]], 0.04, C.green); k.ball([0.06, 0.475, 0], [0.3, 0.05, 0.52], C.green, { cols: 18 }); k.ball([-0.32, 0.82, 0], [0.05, 0.3, 0.52], C.green, { cols: 18 }); k.rod([[-0.34, 0.9, 0], [-0.46, 1.4, 0], [-0.37, 2.0, 0], [-0.08, 2.36, 0], [0, HANG, 0]], 0.038, C.green); k.ball([0, HANG, 0], [0.15, 0.07, 0.07], C.ink);
  }
  return k.out();
}

/** The same skier from the side, for the graphs: standing on (x, y) and tilted with the slope, or `seated` on a chair on his way up. */
export function skier(g, x, y, tilt, look, k = 1, seated = false) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  for (const [grow, only] of [[2.6, look === 'dark' ? '#0b1322' : '#ffffff'], [0, null]]) {
    const line = (P, w, col) => { g.beginPath(); g.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const e = i === P.length - 2 ? P[i + 1] : [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; g.quadraticCurveTo(...P[i], ...e); } if (P.length === 2) g.lineTo(...P[1]); g.lineWidth = w + grow; g.strokeStyle = only ?? col; g.stroke(); }, bent = (P, w, col) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineWidth = w + grow; g.strokeStyle = only ?? col; g.stroke(); }, oval = (cx, cy, rx, ry, col, turn = 0, from = 0, to = 7) => { g.beginPath(); g.ellipse(cx, cy, rx + grow / 2, ry + grow / 2, turn, from, to); g.fillStyle = only ?? col; g.fill(); }, body = (P, col) => { g.beginPath(); g.moveTo(...P[0]); for (let i = 1; i < P.length; i += 3) g.bezierCurveTo(...P[i], ...P[i + 1], ...P[i + 2]); g.closePath(); g.fillStyle = g.strokeStyle = only ?? col; g.lineWidth = grow; if (grow) g.stroke(); g.fill(); };
    // `h` is where the hip is; everything above it is the same whether he skis or sits
    const h = seated ? [-1.6, -11.6] : [-2.2, -16.6], U = (a, b) => (seated ? [h[0] + a * 0.72 + b * 0.3, h[1] - b * 0.96 + a * 0.24] : [h[0] + a, h[1] - b]);
    if (seated) { line([[-6.4, -15], [-9, -28], [-7.2, -40], [0, -47]], 1.4, C.green); line([[-6.4, -8.6], [-7, -19.5]], 2, C.green); line([[-6, -8], [6.4, -8]], 2, C.green); line([[-4.6, -0.8], [3, -0.6], [18, -0.6], [23.4, -3.8]], 1.9, C.ski); line([[20.4, -1.9], [23.4, -3.8]], 1.9, C.tip); bent([[10.2, -5.6], [9.7, -2.2]], 3.4, C.boot); oval(11, -2, 3, 1.3, C.boot); bent([h, [8.6, -11.8], [10.2, -6.2]], 4, C.pants); }
    else { line([[-16.6, -1], [-8, -0.6], [12, -0.6], [18.8, -3.9]], 1.9, C.ski); line([[15.4, -2], [18.8, -3.9]], 1.9, C.tip); bent([[-1.4, -16.4], [3.2, -11], [-0.6, -5.4]], 4, C.shade); bent([[0.4, -6.4], [-0.6, -2.4]], 3.4, C.boot); oval(0.9, -2.1, 3.2, 1.35, C.boot); bent([h, [4.9, -11], [1.5, -6]], 4.2, C.pants); bent([[10.9, -23.4], [-9.2, -5.8]], 0.75, C.pole); oval(-8.2, -6.7, 1.2, 0.5, C.ink, -0.8); }
    body([U(-3.1, 1.2), U(-3.5, 4.8), U(-0.6, 8.6), U(3.4, 11.4), U(5.2, 12.1), U(7, 10.7), U(6.5, 8.6), U(5.6, 5.4), U(4.2, 2.4), U(2.7, -1.6), U(0.8, -2.6), U(-2.4, -1.9), U(-3.1, 1.2)], C.shell); body([U(0.2, 8.8), U(1.6, 10.3), U(2.7, 11), U(3.6, 11.5), U(5.3, 12.1), U(7, 10.8), U(6.5, 8.7), U(6.3, 7.8), U(5.9, 7), U(5.6, 6.3), U(3.8, 7.4), U(2, 8.2), U(0.2, 8.8)], C.yoke);
    const a = U(3.7, 9.6), e = seated ? [5, -17.4] : [4.2, -20.6], w = seated ? [9.4, -15.6] : [9.4, -20.4]; bent([a, e, w], 2.9, C.dark); bent([a, e, w], 2.2, C.shell); oval(w[0] + 0.9, w[1] - 0.1, 1.55, 1.4, C.glove); if (seated) line([[7, -17], [13.6, -14.4]], 0.75, C.pole);
    const [q, p] = U(8.3, 16.1), f = seated ? 0 : 0.1; bent([U(5, 11.6), [q - 0.6, p + 2.6]], 3.3, C.yoke); oval(q + 0.5, p, 2.3, 2.7, C.skin, f); oval(q + 2.7, p + 0.9, 0.6, 0.6, C.skin); line([[q - 1.2, p + 2.6], [q + 1.9, p + 2.3]], 1.5, C.yoke); g.save(); g.translate(q - 0.1, p - 0.7); g.rotate(f); g.beginPath(); g.moveTo(-3.5 - grow / 2, 1.9); g.bezierCurveTo(-4.1 - grow / 2, -4.9 - grow / 2, 3.2 + grow / 2, -5 - grow / 2, 3.3 + grow / 2, -0.6); g.lineTo(-0.7, 0.1); g.lineTo(-0.9, 2.5 + grow / 2); g.closePath(); g.fillStyle = only ?? C.helmet; g.fill(); if (only) { g.strokeStyle = only; g.lineWidth = 0.8; g.stroke(); } g.restore();
    if (!only) { g.strokeStyle = '#c3cbdb'; g.lineWidth = 0.5; g.beginPath(); g.ellipse(q - 0.3, p - 0.9, 3.4, 3.2, f, Math.PI, 1.93 * Math.PI); g.stroke(); line([[q - 3.5, p - 0.1], [q - 0.6, p - 0.8], [q + 1.6, p - 0.8]], 0.95, C.ink); } oval(q + 2.2, p - 0.7, 1.15, 1.55, C.ink, f); oval(q + 2.6, p - 0.7, 0.9, 1.15, C.lens, f); if (!only) oval(q + 2.8, p - 1.2, 0.3, 0.35, C.glare);
  }
  g.restore();
}
