// The little skier: a round head in a beanie with a pom-pom, goggles pushed up, rosy cheeks, a puffy jacket and a scarf that flutters behind. The same character twice:
// as a shape for the mountain (skiing, or sitting on a chair), and drawn from the side for the graphs.
const mix = (a, b, t) => a + (b - a) * t, add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (p) => { const l = Math.hypot(...p) || 1; return p.map((v) => v / l); };
const C = { coat: '#ff5b3d', hem: '#d93f26', cream: '#fff4e0', sun: '#ffc22b', gold: '#f09a10', navy: '#26397a', ink: '#141d3d', skin: '#ffcfae', cheek: '#ff8f80', hair: '#7a4527', ski: '#ff3f7a', lens: '#38c3f0', glare: '#ffffff', green: '#125a43' }, rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255);
/** Height of the eyes, about which they close for a blink, and of the rope above a seated skier's feet, both before scaling. */
export const EYES = 1.345, HANG = 2.62;

/** Rounded parts gathered into one mesh. The fourth number of a colour tells what moves: nothing (0), a scarf end by how loosely it hangs (up to 1), an eye (2). */
function clay() {
  const v = [], n = [], c = [], ix = [], point = (p, m, col, move) => { v.push(...p); n.push(...unit(m)); c.push(...col, move); }, skin = (first, rows, cols) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = first + i * (cols + 1) + j, b = a + cols + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
  /** A ball squeezed to the radii `r`, leaning forward by `lean`; `low` and `high` cut it off, from -1 at its foot to 1 at its top. */
  function ball(at, r, col, { low = -1, high = 1, lean = 0, move = 0, cols = 16, rows = 10 } = {}) {
    const first = v.length / 3, k = rgb(col), a = Math.asin(low), b = Math.asin(high), co = Math.cos(lean), si = Math.sin(lean), turn = ([x, y, z]) => [x * co + y * si, y * co - x * si, z];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = mix(a, b, i / rows), t = (j / cols) * 2 * Math.PI, d = [Math.cos(p) * Math.cos(t), Math.sin(p), Math.cos(p) * Math.sin(t)]; point(add(at, turn(d.map((q, s) => q * r[s]))), turn(d.map((q, s) => q / r[s])), k, move); } skin(first, rows, cols);
  }
  /** A soft rod through the points `P`, `r` thick, or flat with [height, width]; its ends are round. `move` may grow along it. */
  function rod(P, r, col, { cols = 10, fine = 4, move = null, taper = null } = {}) {
    const first = v.length / 3, k = rgb(col), [ra, rb] = Array.isArray(r) ? r : [r, r], Q = []; for (let i = 0; i + 1 < P.length; i++) { const p = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(P.length - 1, i + 2)]]; for (let s = 0; s < fine; s++) { const t = s / fine; Q.push([0, 1, 2].map((q) => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * t + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * t * t + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * t ** 3))); } } Q.push(P[P.length - 1]);
    const rings = [], L = Q.length - 1; Q.forEach((q, i) => { const T = unit(add(Q[Math.min(L, i + 1)], Q[Math.max(0, i - 1)], -1)), S = unit(Math.abs(T[1]) > 0.93 ? cross([1, 0, 0], T) : cross(T, [0, 1, 0])), U = cross(S, T), g = taper ? taper(i / L) : 1; const put = (o, w, e) => rings.push({ q: add(q, T, o), T, S, U, w: w * g, e, f: i / L }); if (i === 0) for (const a of [80, 50, 22]) put(-Math.sin((a * Math.PI) / 180) * ra * g, Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)); put(0, 1, 0); if (i === L) for (const a of [22, 50, 80]) put(Math.sin((a * Math.PI) / 180) * ra * g, Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)); });
    for (const { q, T, S, U, w, e, f } of rings) for (let j = 0; j <= cols; j++) { const t = (j / cols) * 2 * Math.PI, y = Math.cos(t), z = Math.sin(t); point(add(add(q, U, y * ra * w), S, z * rb * w), add(add(U.map((m) => (m * y) / ra), S, z / rb).map((m) => m * Math.max(0.05, w)), T, e / ra), k, move ? move(f) : 0); } skin(first, rings.length - 1, cols);
  }
  /** A ring lying flat around `at`, `R` wide and `r` thick. */
  function ring(at, [rx, rz], r, col, lean = 0, cols = 22) { const first = v.length / 3, k = rgb(col), co = Math.cos(lean), si = Math.sin(lean), turn = ([x, y, z]) => [x * co + y * si, y * co - x * si, z], rows = 8; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const a = (i / rows) * 2 * Math.PI, t = (j / cols) * 2 * Math.PI, o = Math.cos(a), h = Math.sin(a); point(add(at, turn([Math.cos(t) * (rx + o * r), h * r * 1.15, Math.sin(t) * (rz + o * r)])), turn([Math.cos(t) * o, h, Math.sin(t) * o]), k, 0); } skin(first, rows, cols); }
  return { ball, rod, ring, out: () => ({ v: new Float32Array(v), n: new Float32Array(n), c: new Float32Array(c), ix: new Uint16Array(ix) }) };
}

/** The skier about two metres tall, looking along +x with his skis on the ground, or `seated` on a chair that hangs from a rope `HANG` above. */
export function skierShape(seated = false) {
  const k = clay(), both = (f) => [-1, 1].forEach(f), lean = seated ? 0.02 : 0.2, up = seated ? 0 : 0.04, hx = seated ? 0 : 0.1;
  // skis, boots and legs
  both((s) => {
    const z = s * 0.17, x0 = seated ? 0.46 : 0.02, y0 = seated ? -0.02 : 0;
    k.rod([[x0 - 0.7, y0 + 0.07, z], [x0 - 0.42, y0 + 0.035, z], [x0, y0 + 0.032, z], [x0 + 0.5, y0 + 0.036, z], [x0 + 0.76, y0 + 0.1, z], [x0 + 0.9, y0 + 0.23, z]], [0.032, 0.1], C.ski, { fine: 3, taper: (f) => (f > 0.86 ? mix(1, 0.72, (f - 0.86) / 0.14) : 1) });
    k.ball([x0 + 0.03, y0 + 0.15, z], [0.17, 0.115, 0.108], C.ink); k.ring([x0 - 0.01, y0 + 0.235, z], [0.085, 0.085], 0.034, C.cream);
    if (seated) k.rod([[-0.02, 0.62, s * 0.13], [0.3, 0.6, s * 0.16], [0.44, 0.46, z], [0.45, 0.27, z]], 0.122, C.navy, { cols: 14, fine: 5 }); else k.rod([[0, 0.23, z], [0.1, 0.4, s * 0.18], [0.03, 0.55, s * 0.15], [-0.05, 0.68, s * 0.12]], 0.128, C.navy, { cols: 14, fine: 5 });
  });
  // jacket: a soft egg with a hem, a pale stripe, and sleeves in mittens
  k.ball([0.0, 0.82 + up, 0], [0.275, 0.31, 0.295], C.coat, { lean, low: -0.72, cols: 20, rows: 12 }); k.ring([-0.045, 0.62 + up, 0], [0.185, 0.205], 0.066, C.hem, lean); k.ball([0.0, 0.82 + up, 0], [0.281, 0.316, 0.301], C.cream, { lean, low: -0.12, high: 0.16, cols: 20, rows: 3 });
  both((s) => {
    const hand = seated ? [0.36, 0.76, s * 0.2] : [0.45, 0.8, s * 0.41]; k.rod(seated ? [[0.02, 1.0, s * 0.23], [0.12, 0.84, s * 0.34], hand] : [[0.05, 1.02, s * 0.23], [0.13, 0.84, s * 0.42], hand], 0.092, C.coat); k.ring(hand, [0.05, 0.05], 0.05, C.hem); k.ball(add(hand, [0.06, 0.02, 0]), [0.105, 0.1, 0.095], C.sun); k.ball(add(hand, [0.03, 0.09, -s * 0.05]), [0.045, 0.055, 0.04], C.sun);
    if (!seated) { const tip = [-0.42, 0.1, s * 0.52]; k.rod([add(hand, [0.09, 0.13, 0]), add(hand, [0.05, 0, 0]), tip], 0.02, C.ink, { cols: 6, fine: 2 }); k.ball(add(tip, [0.05, 0.05, 0]), [0.075, 0.018, 0.075], C.ink, { rows: 5, cols: 10 }); }
  });
  // scarf: wound round the neck, both ends loose behind
  k.ring([hx * 0.55, 1.1 + up, 0], [0.135, 0.145], 0.082, C.sun, lean * 0.7); const y = 1.1 + up; for (const P of [[[-0.07, y, 0.09], [-0.2, y, 0.27], [-0.36, y - 0.04, 0.42], [-0.54, y + 0.02, 0.56]], [[-0.08, y - 0.03, 0.05], [-0.22, y - 0.09, 0.2], [-0.35, y - 0.15, 0.32], [-0.48, y - 0.13, 0.41]]]) { k.rod(P, [0.028, 0.082], C.sun, { cols: 8, move: (f) => Math.max(0.001, f) }); k.rod([add(P[3], add(P[3], P[2], -1), -0.45), add(P[3], add(P[3], P[2], -1), -0.12)], [0.033, 0.088], C.cream, { cols: 8, fine: 1, move: () => 0.9 }); }
  // head: hair behind, and a face with bright eyes, pink cheeks and a smile
  const H = [hx, 1.36 + up, 0], R = 0.325, on = (a, b, o = 0) => [H[0] + Math.cos(b) * Math.cos(a) * (R + o), H[1] + Math.sin(b) * (R + o), Math.cos(b) * Math.sin(a) * (R + o)]; k.ball(H, [R, R * 0.97, R * 1.02], C.skin, { cols: 22, rows: 14 }); k.ball(add(H, [-0.05, 0.03, 0]), [R * 1.0, R * 1.0, R * 1.07], C.hair, { cols: 22, rows: 14, lean: -0.5, low: -0.62 });
  both((s) => { k.ball(on(s * 0.37, -0.045, -0.004), [0.03, 0.07, 0.048], C.ink, { move: 2, cols: 12, rows: 8 }); k.ball(on(s * 0.37 + 0.065, 0.035, 0.021), [0.014, 0.022, 0.017], C.glare, { move: 2, cols: 8, rows: 6 }); k.ball(on(s * 0.74, -0.31, -0.018), [0.046, 0.046, 0.064], C.cheek, { cols: 12, rows: 8 }); k.ball(add(H, [-0.02, -0.06, s * 0.325]), [0.05, 0.062, 0.035], C.skin, { cols: 10, rows: 6 }); });
  k.ball(on(0, -0.2, 0.006), [0.026, 0.026, 0.032], C.cheek, { cols: 10, rows: 6 }); k.rod([on(-0.17, -0.36, 0.004), on(-0.08, -0.43, 0.004), on(0.08, -0.43, 0.004), on(0.17, -0.36, 0.004)], 0.012, C.hem, { cols: 6, fine: 2 });
  // beanie with a wide brim and a pom-pom, goggles pushed up on it
  const B = [hx - 0.02, 1.47 + up, 0]; k.ball(B, [0.352, 0.33, 0.362], C.sun, { low: 0, lean: -0.14, cols: 24, rows: 10 }); k.ring(add(B, [0.005, 0.015, 0]), [0.318, 0.33], 0.062, C.cream, -0.14, 28); k.ball(add(B, [-0.07, 0.39, 0]), [0.118, 0.112, 0.118], C.cream, { cols: 14, rows: 9 });
  k.ring(add(B, [-0.015, 0.135, 0]), [0.312, 0.324], 0.026, C.ink, -0.2, 28); const G = add(B, [0.272, 0.165, 0]); k.ball(G, [0.085, 0.112, 0.225], C.glare, { lean: -0.42, cols: 18, rows: 10 }); k.ball(add(G, [0.02, 0.008, 0]), [0.083, 0.088, 0.196], C.lens, { lean: -0.42, cols: 18, rows: 10 }); k.ball(add(G, [0.083, 0.055, -0.085]), [0.016, 0.018, 0.05], C.glare, { lean: -0.42, cols: 10, rows: 6 });
  if (seated) { // the chair, in the dark green of the lifts
    k.rod([[0.34, 0.46, -0.42], [0.34, 0.46, 0], [0.34, 0.46, 0.42]], 0.045, C.green); k.ball([0.1, 0.47, 0], [0.3, 0.06, 0.52], C.green, { cols: 18 }); k.ball([-0.3, 0.82, 0], [0.055, 0.3, 0.52], C.green, { cols: 18 }); k.rod([[-0.32, 0.9, 0], [-0.44, 1.4, 0], [-0.36, 2.0, 0], [-0.08, 2.36, 0], [0, HANG, 0]], 0.042, C.green); k.ball([0, HANG, 0], [0.15, 0.07, 0.07], C.ink); k.rod([[0.36, 0.8, -0.44], [0.4, 0.8, 0], [0.36, 0.8, 0.44]], 0.022, C.ink, { cols: 6 });
  }
  return k.out();
}

/** The same skier from the side, for the graphs: standing on (x, y) and tilted with the slope, or `seated` on a chair on his way up. */
export function skier(g, x, y, tilt, look, k = 1, seated = false) {
  const wave = (n, a) => Math.sin(x * 0.32 + n) * a; g.save(); g.translate(x, y); g.rotate(tilt); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
  for (const [grow, only] of [[2.8, look === 'dark' ? '#0b1322' : '#ffffff'], [0, null]]) {
    const line = (P, w, col) => { g.beginPath(); g.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const e = i === P.length - 2 ? P[i + 1] : [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]; g.quadraticCurveTo(...P[i], ...e); } if (P.length === 2) g.lineTo(...P[1]); g.lineWidth = w + grow; g.strokeStyle = only ?? col; g.stroke(); }, oval = (cx, cy, rx, ry, col, turn = 0, from = 0, to = 7) => { g.beginPath(); g.ellipse(cx, cy, rx + grow / 2, ry + grow / 2, turn, from, to); g.fillStyle = only ?? col; g.fill(); };
    if (seated) { line([[-6.3, -17], [-8.6, -28], [-7, -36], [0, -41]], 1.4, C.green); line([[-6.2, -9.5], [-6.7, -19]], 2.4, C.green); line([[-5.6, -8.2], [6, -8.2]], 2.4, C.green); line([[-2.6, -1.4], [6, -0.9], [16, -0.9], [20.6, -4]], 2.6, C.ski); oval(8.3, -3, 3, 2, C.ink); line([[-0.4, -10.8], [6.4, -11.4], [7.4, -9.4], [7.5, -5]], 4.4, C.navy); }
    else { line([[-11.6, -1.5], [-6, -0.8], [10.5, -0.8], [15.4, -4.2]], 2.6, C.ski); line([[9.7, -17.8], [-7.2, -2]], 1, C.ink); oval(-6.4, -2.6, 1.6, 0.6, C.ink, 0.2); oval(1, -2.9, 3, 2.1, C.ink); line([[0, -4.4], [2.6, -7.6], [-0.6, -11.6]], 4.7, C.navy); }
    line([[-2, -19.8], [-5.8, -21.4 + wave(0, 0.8)], [-9.4, -19.6 + wave(1, 1.2)], [-13.6, -21.6 + wave(2, 1.6)]], 2.3, C.sun); line([[-12.2, -20.9 + wave(1.7, 1.45)], [-13.6, -21.6 + wave(2, 1.6)]], 2.3, C.cream); line([[-2, -19.4], [-5, -19 + wave(0.6, 0.8)], [-7.6, -17.6 + wave(1.5, 1.2)], [-10.8, -18.4 + wave(2.4, 1.6)]], 2.1, C.gold);
    oval(0, -15, 4.8, 5.4, C.coat, seated ? 0 : 0.2); line([[-4.6, -14.1], [0.2, -13.2], [4.9, -14.9]], 1.7, C.cream); line([[-3.9, -10.9], [0, -10.2], [3.5, -11.4]], 2.2, C.hem); const hand = seated ? [7.2, -13.6] : [8.6, -14.8]; line([[0.8, -17.8], [2.6, -14.2], hand], 4.2, C.hem); line([[0.8, -17.9], [2.6, -14.5], hand], 3.1, C.coat); oval(hand[0] + 0.6, hand[1] - 0.2, 2, 1.9, C.sun);
    line([[-2.4, -19.8], [1, -18.9], [4.4, -20.2]], 3, C.sun); oval(1.1, -24.6, 5.9, 5.8, C.hair); oval(3.1, -24.1, 5.1, 5.1, C.skin); oval(-0.2, -23.4, 1.3, 1.6, C.skin); oval(8.2, -23.2, 0.8, 0.75, C.cheek);
    if (!only) { oval(4.7, -21.8, 1.5, 1.15, C.cheek); oval(5.6, -24.5, 1.05, 1.6, C.ink); oval(6, -25.2, 0.4, 0.5, C.glare); line([[5.9, -20.9], [6.9, -20.4], [7.6, -21.2]], 0.8, C.hem); }
    oval(1.3, -26.4, 6.3, 6.4, C.sun, -0.1, Math.PI, 2 * Math.PI); line([[-4.7, -29], [1.4, -29.9], [6.6, -29.4]], 1, C.ink); line([[-5, -25.9], [1.4, -27], [7.7, -26.9]], 2.9, C.cream); oval(6.9, -30, 1.9, 2.4, C.glare, -0.25); oval(7.3, -30, 1.35, 1.85, C.lens, -0.25); oval(0.2, -33.7, 2.2, 2.1, C.cream);
  }
  g.restore();
}
