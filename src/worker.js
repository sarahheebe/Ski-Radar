// Prepares the mountain away from the page, so the page never freezes while it loads.
import { loadWorld } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Average of the ground over a square of (2r+1) cells. */
function soften(h, nx, ny, r) {
  const t = new Float32Array(nx * ny), o = new Float32Array(nx * ny), n = 2 * r + 1;
  for (let y = 0; y < ny; y++) { const q = y * nx; let s = 0; for (let x = -r; x <= r; x++) s += h[q + clamp(x, 0, nx - 1)]; for (let x = 0; x < nx; x++) { t[q + x] = s / n; s += h[q + Math.min(nx - 1, x + r + 1)] - h[q + Math.max(0, x - r)]; } }
  const c = new Float32Array(nx); for (let y = -r; y <= r; y++) { const q = clamp(y, 0, ny - 1) * nx; for (let x = 0; x < nx; x++) c[x] += t[q + x]; }
  for (let y = 0; y < ny; y++) { const q = y * nx, a = Math.min(ny - 1, y + r + 1) * nx, b = Math.max(0, y - r) * nx; for (let x = 0; x < nx; x++) { o[q + x] = c[x] / n; c[x] += t[a + x] - t[b + x]; } } return o;
}
/** Clouds that repeat without a seam. Each value is its own rank, so "the top 40%" is always exactly 40% of the sky. */
function clouds(n) {
  const a = new Float32Array(n * n); let amp = 1; for (const F of [6, 12, 25, 50, 100]) { const g = Float32Array.from({ length: F * F }, (_, i) => rnd(i * 31 + F * 977)); for (let y = 0; y < n; y++) { const q = (y / n) * F, j = q | 0, v = q - j, e = v * v * (3 - 2 * v), r0 = j * F, r1 = ((j + 1) % F) * F; for (let x = 0; x < n; x++) { const p = (x / n) * F, i = p | 0, u = p - i, f = u * u * (3 - 2 * u), k = (i + 1) % F; a[y * n + x] += amp * ((g[r0 + i] * (1 - f) + g[r0 + k] * f) * (1 - e) + (g[r1 + i] * (1 - f) + g[r1 + k] * f) * e); } } amp *= 0.52; }
  let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const B = 4096, h = new Uint32Array(B), w = (v) => Math.min(B - 1, ((v - lo) / (hi - lo)) * B | 0); for (const v of a) h[w(v)]++; for (let i = 1; i < B; i++) h[i] += h[i - 1]; return Uint8Array.from(a, (v) => (h[w(v)] / a.length) * 255);
}
const rnd = (a) => { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d); a = Math.imul(a ^ (a >>> 12), 0x297a2d39); return ((a ^ (a >>> 15)) >>> 0) / 4294967296; };

onmessage = async ({ data }) => {
  try {
    const W = await loadWorld(data.url), { nx, ny, st, h } = W, n = nx * ny, wide = soften(h, nx, ny, 12);
    // which way the ground faces, and how open each spot is to the sky
    const nrm = new Uint8Array(n * 4), canopy = new Uint8Array(n); for (let i = 0; i < n; i++) canopy[i] = W.tree[i] & 127;
    for (let y = 0, i = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const gx = -(h[x < nx - 1 ? i + 1 : i] - h[x ? i - 1 : i]) / (2 * st), gy = -(h[y < ny - 1 ? i + nx : i] - h[y ? i - nx : i]) / (2 * st), k = 1 / Math.sqrt(gx * gx + 1 + gy * gy); nrm[4 * i] = 127.5 + 127.5 * gx * k; nrm[4 * i + 1] = 127.5 + 127.5 * gy * k; nrm[4 * i + 2] = 255 * clamp(0.82 + (h[i] - wide[i]) / 70, 0.25, 1); nrm[4 * i + 3] = W.tree[i] >> 7 ? 255 : 0; }
    // the camera rides on softened ground, so it never bobs: gently softened close up, strongly from afar; and a roof it may not sink below
    const M = 4, cx = Math.floor((nx - 1) / M) + 1, cy = Math.floor((ny - 1) / M) + 1, near = new Float32Array(cx * cy), far = new Float32Array(cx * cy), roof = new Float32Array(cx * cy), a = soften(soften(h, nx, ny, 5), nx, ny, 5), b = soften(soften(wide, nx, ny, 20), nx, ny, 16);
    for (let y = 0; y < cy; y++) for (let x = 0; x < cx; x++) { const i = y * M * nx + x * M, k = y * cx + x; near[k] = a[i]; far[k] = b[i]; let m = 0; for (let q = -6; q <= 6; q += 2) for (let p = -6; p <= 6; p += 2) m = Math.max(m, h[clamp(y * M + q, 0, ny - 1) * nx + clamp(x * M + p, 0, nx - 1)]); roof[k] = m; } const top = soften(roof, cx, cy, 2);
    // one tree for each ten-metre square that has one, in blocks, shuffled so that any first part of a block is an even sample
    const T = 64, blocks = [], all = []; let total = 0;
    for (let ty = 0; ty < ny - 1; ty += T) for (let tx = 0; tx < nx - 1; tx += T) { const o = []; let lo = 1e9, hi = -1e9; for (let y = ty; y <= Math.min(ny - 1, ty + T); y++) for (let x = tx; x <= Math.min(nx - 1, tx + T); x++) { const i = y * nx + x, z = h[i]; if (z < lo) lo = z; if (z > hi) hi = z; if (x === tx + T || y === ty + T || x >= nx - 1 || y >= ny - 1) continue; const t = canopy[i]; if (t < 5) continue; o.push([rnd(i * 3 + 2), (x + (rnd(i * 13 + 5) - 0.5) * 0.95) * st, (y + (rnd(i * 17 + 9) - 0.5) * 0.95) * st, t, rnd(i * 7 + 1), W.tree[i] >> 7]); } o.sort((p, q) => p[0] - q[0]); blocks.push({ x: tx, y: ty, lo, hi, from: total, n: o.length }); total += o.length; all.push(o); }
    const trees = new Uint16Array(total * 4); let k = 0; for (const o of all) for (const [, x, y, t, s, asp] of o) { trees[k++] = clamp(x * 5, 0, 65535); trees[k++] = clamp(y * 5, 0, 65535); trees[k++] = t * 256; trees[k++] = (Math.floor(s * 32767) & 32767) | (asp << 15); }
    const out = { x0: W.x0, y0: W.y0, nx, ny, st, wn: W.wn, ws: W.ws, wx0: W.wx0, wy0: W.wy0, h, wide: W.wide, nrm, canopy, trees, blocks, cam: { nx: cx, ny: cy, st: st * M, near, far, top }, cloud: clouds(512) };
    postMessage({ W: out }, [out.cloud.buffer, h.buffer, W.wide.buffer, nrm.buffer, canopy.buffer, trees.buffer, near.buffer, far.buffer, top.buffer]);
  } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};
