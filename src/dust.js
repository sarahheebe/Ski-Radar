// The loading picture: dust swirls in, settles into a mountain from the ground up, and snow falls on top. It runs in a helper of its
// own, so it stays smooth while the page is busy. It follows the real progress of loading: when everything is there, so is the mountain.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (p, q) => rnd(p * 57.3 + q * 131.9); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
/** The mountain: one sharp summit, two shoulders, and ridges running down from them. */
function rise(x, y) {
  const peak = (cx, cy, h, w, turn) => { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy * 1.12) / w, a = Math.atan2(dy, dx) + turn, rib = 1 - Math.abs(Math.sin(a * 2.5 + 0.55 * Math.sin(r * 5))) ** 0.75; return h * (Math.max(0, 1 - r ** 0.86) + 0.27 * rib * r * Math.max(0, 1 - r) * 1.9); };
  let h = Math.max(peak(0.02, 0, 1, 0.98, 0.3), peak(-0.47, 0.13, 0.63, 0.62, 1.1), peak(0.5, 0.1, 0.55, 0.6, 2.2)); let v = 0, k = 0.5, f = 4.2; for (let o = 0; o < 4; o++) { v += k * (1 - Math.abs(2 * noise(x * f + 9, y * f + 4) - 1)); k *= 0.5; f *= 2.1; } h += (v - 0.55) * 0.2 * smooth(0, 0.3, h); return Math.max(0, h) * smooth(1.13, 0.72, Math.hypot(x, y * 1.05));
}

export function dust(canvas, { w, h, k, dark, still }) {
  canvas.width = w * k; canvas.height = h * k; const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, img = g.createImageData(W, H), px = new Uint32Array(img.data.buffer);
  const NX = 150, NY = 92, n = NX * NY, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), L = new Float32Array(n), S = new Float32Array(n), D = new Float32Array(n), A = new Float32Array(n), R = new Float32Array(n);
  for (let j = 0, i = 0; j < NY; j++) for (let q = 0; q < NX; q++, i++) {
    const x = ((q + 0.5 + (rnd(i) - 0.5) * 0.9) / NX) * 2.3 - 1.15, y = ((j + 0.5 + (rnd(i + 0.5) - 0.5) * 0.9) / NY) * 2 - 1, z = rise(x, y), e = 0.018, nx = -(rise(x + e, y) - rise(x - e, y)) / (2 * e), ny = -(rise(x, y + e) - rise(x, y - e)) / (2 * e), l = Math.hypot(nx, ny, 1);
    X[i] = x; Y[i] = y; Z[i] = z; L[i] = clamp(0.28 + 0.95 * ((-0.74 * nx - 0.34 * ny + 0.42) / l), 0, 1.15); S[i] = z + (noise(x * 7, y * 7) - 0.5) * 0.24 - 0.13 * smooth(1.7, 3.6, Math.hypot(nx, ny)); D[i] = 0.05 + 0.6 * z + 0.13 * rnd(i * 1.7); A[i] = rnd(i * 2.3) * TAU; R[i] = 1.02 + 0.75 * rnd(i * 3.1);
  }
  const flakes = Array.from({ length: 260 }, (_, i) => ({ x: rnd(i * 5.1) * 2.2 - 1.1, y: rnd(i * 6.7) * 1.4 - 0.7, o: rnd(i * 7.9), s: 0.16 + 0.14 * rnd(i * 8.3), w: rnd(i * 9.1) * TAU })), motes = Array.from({ length: 520 }, (_, i) => ({ a: rnd(i * 4.7) * TAU, r: 0.72 + 0.72 * rnd(i * 5.9), z: rnd(i * 6.1) ** 2.2 * 0.34, s: 0.35 + 0.5 * rnd(i * 7.3) }));
  const C = dark ? { lo: [38, 54, 98], hi: [148, 172, 226], dust: [168, 188, 236], sl: [104, 134, 206], sh: [255, 255, 255] } : { lo: [44, 62, 108], hi: [142, 166, 214], dust: [104, 128, 184], sl: [134, 164, 226], sh: [255, 255, 255] }, line = new Float32Array(W), size = Math.max(1, Math.round(k * (w > 330 ? 1.5 : 1.3)));
  const dot = (x, y, r, gg, b, a, s) => { x |= 0; y |= 0; for (let q = 0; q < s; q++) for (let p = 0; p < s; p++) { const u = x + p, v = y + q; if (u < 0 || v < 0 || u >= W || v >= H) continue; const i = v * W + u, was = px[i], wa = (was >>> 24) / 255, oa = a + wa * (1 - a); if (oa <= 0) continue; const m = (c, sft) => (c * a + ((was >>> sft) & 255) * wa * (1 - a)) / oa; px[i] = ((oa * 255) << 24) | (m(b, 16) << 16) | (m(gg, 8) << 8) | m(r, 0); } };
  let P = still ? 1 : 0, goal = 0.12, T = 0, last = 0, done = false, over = null;
  const sway = () => 0.34 * Math.sin(T * 0.42 - 0.5), at = (x, y, z, c, s) => { const u = x * c - y * s, v = x * s + y * c, d = 3.1 + v, f = 2.62 / d; return [W * 0.5 + u * f * W * 0.375, H * 0.72 - z * f * H * 0.63 - v * f * H * 0.15, v]; };
  function frame(t) {
    const dt = last ? Math.min(60, t - last) / 1000 : 0.016; last = t; T += dt; P += (goal - P) * (1 - Math.exp(-dt / (done ? 0.16 : 0.5))); px.fill(0); const th = sway(), c = Math.cos(th), s = Math.sin(th), snow = smooth(0.42, 0.97, P), cut = 1.02 - 0.7 * snow; line.fill(H * 2);
    // from the front row back: a grain is hidden once the slope in front of it stands higher
    for (let j = 0; j < NY; j++) { const now = []; for (let q = 0; q < NX; q++) {
      const i = j * NX + q, e = smooth(D[i], D[i] + 0.27, P * 1.04), z = Z[i]; if (z < 0.012 && e > 0.96) continue; let x = X[i], y = Y[i], zz = z, a = 1;
      if (e < 1) { const o = 1 - e, an = A[i] + T * 1.15 + o * 2.6, r = R[i] + 0.12 * Math.sin(T * 1.7 + A[i] * 3), up = 0.03 + 0.3 * rnd(i * 4.9) * Math.sin(Math.PI * Math.min(1, e * 1.25 + 0.12)); x = X[i] * e + Math.cos(an) * r * o; y = Y[i] * e + Math.sin(an) * r * 0.8 * o; zz = z * e * e + up * o; a = e < 0.02 ? 0.2 + 0.2 * rnd(i * 5.3) : 0.34 + 0.66 * e; if (e < 0.02 && i % 3) continue; }
      const [sx, sy] = at(x, y, zz, c, s), ix = clamp(sx | 0, 0, W - 1); if (e > 0.9) { if (sy > line[ix] + 1.5 * k) continue; now.push(ix, sy); } const li = L[i], w = smooth(cut, cut + 0.09, S[i]) * e; let r = C.lo[0] + (C.hi[0] - C.lo[0]) * li, gg = C.lo[1] + (C.hi[1] - C.lo[1]) * li, b = C.lo[2] + (C.hi[2] - C.lo[2]) * li; if (e < 1) { const m = (1 - e) * 0.8; r += (C.dust[0] - r) * m; gg += (C.dust[1] - gg) * m; b += (C.dust[2] - b) * m; } if (w > 0) { const q2 = smooth(0.1, 0.62, li); r += (C.sl[0] + (C.sh[0] - C.sl[0]) * q2 - r) * w; gg += (C.sl[1] + (C.sh[1] - C.sl[1]) * q2 - gg) * w; b += (C.sl[2] + (C.sh[2] - C.sl[2]) * q2 - b) * w; } dot(sx, sy, r, gg, b, a, size + (e > 0.9 ? 1 : 0)); }
      const reach = Math.ceil((W * 0.375 * 2.3) / NX * 0.62); for (let q = 0; q < now.length; q += 2) for (let u = Math.max(0, now[q] - reach); u <= Math.min(W - 1, now[q] + reach); u++) if (now[q + 1] < line[u]) line[u] = now[q + 1]; }
    for (const m of motes) { const a = m.a + T * m.s, [x, y] = at(Math.cos(a) * m.r, Math.sin(a) * m.r * 0.82, m.z * (0.6 + 0.4 * Math.sin(T + m.a * 5)), c, s); dot(x, y, ...C.dust, 0.34 * (1 - 0.65 * smooth(0.7, 1, P)), size); }
    if (snow > 0.01) for (const f of flakes) { if (f.o > snow * 1.15) continue; const q = (f.o * 7 + T * f.s) % 1, gz = rise(f.x, f.y), top = 1.42, z = top - q * (top - gz), [x, y] = at(f.x + 0.035 * Math.sin(T * 2.2 + f.w), f.y, z, c, s); dot(x, y, dark ? 255 : 236, dark ? 255 : 244, 255, 0.95 * smooth(0, 0.08, q) * smooth(1, 0.96, q), size + 1); if (!dark) dot(x + size + 1, y + 1, 120, 150, 214, 0.3 * smooth(0, 0.08, q), 1); }
    g.putImageData(img, 0, 0); if (done && P > 0.985) over?.();
  }
  return { frame, to(v) { goal = Math.max(goal, v); if (v >= 1) done = true; }, set(p, t) { P = goal = p; T = t; last = 0; }, end: (f) => (over = f) };
}

if (typeof document === 'undefined') { let d = null, stop = false; onmessage = ({ data }) => { if (data.canvas) { d = dust(data.canvas, data); d.end(() => { postMessage('built'); }); if (data.still) { d.set(1, 3); d.frame(0); return; } const loop = (t) => { if (stop) return; d.frame(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop); } else if (data.stop) { stop = true; close(); } else if (data.p != null) d?.to(data.p); }; }
