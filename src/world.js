// The mountain as numbers: loading it, asking it for heights, and painting every run onto a fine grid.
export const CELL = 4, EDGE = 16;   // paint grid in metres, and how far beyond a run's edge the distance is kept

const gunzip = async (r) => new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

function unpack(b, o, nx, ny) {   // heights were stored as the change of the change along each row
  const n = nx * ny, a = new Float32Array(n), lo = o, hi = o + n; let first = 0;
  for (let y = 0, i = 0; y < ny; y++) {
    let v = 0, d = 0;
    for (let x = 0; x < nx; x++, i++) { const z = b[lo + i] | (b[hi + i] << 8), q = z & 1 ? -((z + 1) >> 1) : z >> 1; if (x === 0) { first += q; v = first; d = 0; } else if (x === 1) { d = q; v += d; } else { d += q; v += d; } a[i] = v; }
  }
  return a;
}

export async function loadWorld(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('terrain ' + r.status);
  const b = await gunzip(r), v = new DataView(b.buffer), g = (k) => v.getInt32(4 + 4 * k, true);
  const W = { x0: g(0), y0: g(1), nx: g(2), ny: g(3), st: g(4), wn: g(5), ws: g(6), wx0: v.getFloat32(36, true), wy0: v.getFloat32(40, true) }; let o = 44;
  W.h = unpack(b, o, W.nx, W.ny); for (let i = 0; i < W.h.length; i++) W.h[i] /= 10; o += W.nx * W.ny * 2;
  W.wide = unpack(b, o, W.wn, W.wn); o += W.wn * W.wn * 2; W.tree = b.subarray(o, o + W.nx * W.ny);
  // the fine ground eases into the coarse ground around it, so there is no step at the border
  const far = (x, y) => { const c = (x - W.wx0) / W.ws, q = (y - W.wy0) / W.ws, i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.wn + i; return (W.wide[k] * (1 - f) + W.wide[k + 1] * f) * (1 - e) + (W.wide[k + W.wn] * (1 - f) + W.wide[k + W.wn + 1] * f) * e; }, B = 34;
  for (let y = 0; y < W.ny; y++) for (let x = 0; x < W.nx; x++) { const m = Math.min(x, y, W.nx - 1 - x, W.ny - 1 - y); if (m >= B) { if (x === B) x = W.nx - B - 1; continue; } const t = m / B, k = t * t * (3 - 2 * t), i = y * W.nx + x; W.h[i] = far(W.x0 + x * W.st, W.y0 + y * W.st) * (1 - k) + W.h[i] * k; }
  /** Ground height at a spot, metres. */
  W.at = (x, y) => {
    let c = (x - W.x0) / W.st, q = (y - W.y0) / W.st;
    if (c >= 0 && q >= 0 && c < W.nx - 1 && q < W.ny - 1) { const i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.nx + i; return (W.h[k] * (1 - f) + W.h[k + 1] * f) * (1 - e) + (W.h[k + W.nx] * (1 - f) + W.h[k + W.nx + 1] * f) * e; }
    c = (x - W.wx0) / W.ws; q = (y - W.wy0) / W.ws; if (c < 0 || q < 0 || c >= W.wn - 1 || q >= W.wn - 1) return 1800;
    const i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.wn + i; return (W.wide[k] * (1 - f) + W.wide[k + 1] * f) * (1 - e) + (W.wide[k + W.wn] * (1 - f) + W.wide[k + W.wn + 1] * f) * e;
  };
  return W;
}

/** Turns the packed run list into lines with a middle and a half-width, in metres. */
export function readRuns(json) {
  return json.runs.map((r, i) => {
    let zone = r.z[0]; const lines = (r.g ?? []).map((g) => { const nz = g[0], p = []; let x = 0, y = 0, w = 0; for (let k = 1; k < g.length; k += 3) { x += g[k]; y += g[k + 1]; w += g[k + 2]; p.push([x, y, w / 2]); } const s = [0]; for (let k = 1; k < p.length; k++) s.push(s[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); const L = { p, s, len: s[s.length - 1], zone, nz }; zone += nz; return L; });
    const poly = r.p ? Array.from({ length: r.p.length / 2 }, (_, k) => [r.p[2 * k], r.p[2 * k + 1]]) : null, axis = r.ax ? [[r.ax[0], r.ax[1]], [r.ax[2], r.ax[3]], [r.ax[4], r.ax[5]]] : null;
    const pts = poly ?? lines.flatMap((l) => l.p), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { ...r, idx: i, id: r.i, name: r.n, area: json.areas[r.a], lines, poly, axis, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], first: r.z[0], count: r.z[1], len: r.l, top: r.h[0], bottom: r.h[1], steep: r.k, diff: r.d, approx: !!r.x };
  });
}

/**
 * Paints the runs: for every 4 m cell, which stretch it belongs to, how far along, and how far it is from the edge.
 * Where two runs overlap, the cell goes to the one it lies deeper inside.
 */
export function paint(W, runs) {
  const nx = Math.round(((W.nx - 1) * W.st) / CELL) + 1, ny = Math.round(((W.ny - 1) * W.st) / CELL) + 1, n = nx * ny;
  const best = new Float32Array(n).fill(99), next = new Float32Array(n).fill(99), zone = new Uint16Array(n).fill(65535), frac = new Uint8Array(n), run = new Uint16Array(n).fill(65535);
  const put = (i, d, r, z) => {   // d: metres from the edge, below zero inside
    if (d >= EDGE) return;
    if (run[i] === r) { if (d < best[i]) { best[i] = d; zone[i] = z | 0; frac[i] = (z - (z | 0)) * 255; } return; }
    if (d < best[i]) { if (run[i] !== 65535) next[i] = best[i]; best[i] = d; run[i] = r; zone[i] = z | 0; frac[i] = (z - (z | 0)) * 255; } else if (d < next[i]) next[i] = d;
  };
  for (const r of runs) {
    for (const L of r.lines) for (let k = 0; k + 1 < L.p.length; k++) {
      const [ax, ay, aw] = L.p[k], [bx, by, bw] = L.p[k + 1], m = Math.max(aw, bw) + EDGE, dx = bx - ax, dy = by - ay, ll = dx * dx + dy * dy || 1, seg = Math.sqrt(ll), endA = k === 0, endB = k + 2 === L.p.length;
      const c0 = Math.max(0, Math.ceil((Math.min(ax, bx) - m - W.x0) / CELL)), c1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx) + m - W.x0) / CELL)), r0 = Math.max(0, Math.ceil((Math.min(ay, by) - m - W.y0) / CELL)), r1 = Math.min(ny - 1, Math.floor((Math.max(ay, by) + m - W.y0) / CELL));
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
        const px = W.x0 + i * CELL - ax, py = W.y0 + j * CELL - ay; let t = (px * dx + py * dy) / ll; const u = t < 0 ? 0 : t > 1 ? 1 : t, ex = px - u * dx, ey = py - u * dy; let d = Math.sqrt(ex * ex + ey * ey) - (aw + (bw - aw) * u);
        if (endA && t < 0) d = Math.max(d, -t * seg); if (endB && t > 1) d = Math.max(d, (t - 1) * seg);   // square ends
        if (d >= EDGE) continue;
        const q = ((L.s[k] + u * seg) / (L.len || 1)) * L.nz - 0.5; put(j * nx + i, d, r.idx, L.zone + Math.max(0, Math.min(L.nz - 1, q)));
      }
    }
    if (r.poly) {
      const P = r.poly, [x0, y0, x1, y1] = r.box, A = r.axis, vx = A[2][0] - A[0][0], vy = A[2][1] - A[0][1], vv = vx * vx + vy * vy || 1;
      for (let j = Math.max(0, Math.ceil((y0 - EDGE - W.y0) / CELL)); j <= Math.min(ny - 1, (y1 + EDGE - W.y0) / CELL); j++) for (let i = Math.max(0, Math.ceil((x0 - EDGE - W.x0) / CELL)); i <= Math.min(nx - 1, (x1 + EDGE - W.x0) / CELL); i++) {
        const x = W.x0 + i * CELL, y = W.y0 + j * CELL; let inside = false, d = 1e9;
        for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [xa, ya] = P[a], [xb, yb] = P[b]; if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside; const ex = xb - xa, ey = yb - ya, t = Math.max(0, Math.min(1, ((x - xa) * ex + (y - ya) * ey) / (ex * ex + ey * ey || 1))), qx = x - xa - t * ex, qy = y - ya - t * ey; d = Math.min(d, qx * qx + qy * qy); }
        d = Math.sqrt(d) * (inside ? -1 : 1); if (d < 0) d = Math.max(d, -6);   // open bowls give way to the runs that cross them
        if (d < EDGE) put(j * nx + i, d, r.idx, r.first + Math.max(0, Math.min(2, (((x - A[0][0]) * vx + (y - A[0][1]) * vy) / vv) * 2)));
      }
    }
  }
  const edge = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let d = best[i]; if (next[i] < 90) d = Math.max(d, (best[i] - next[i]) / 2 + 0.6); edge[i] = Math.max(0, Math.min(255, 128 + d * 8)); }
  return { nx, ny, zone, frac, run, edge, /** the run at or nearest to a spot, within `reach` metres */
    find(x, y, reach = 0) {
      const look = (a, b) => { const i = Math.round((a - W.x0) / CELL), j = Math.round((b - W.y0) / CELL); if (i < 0 || j < 0 || i >= nx || j >= ny) return null; const k = j * nx + i; return run[k] !== 65535 && edge[k] <= 130 ? { run: run[k], zone: zone[k] + (frac[k] > 127 ? 1 : 0) } : null; };
      let r = look(x, y); if (r) return r; for (let d = CELL; d <= reach; d += CELL) for (let a = 0, m = Math.max(8, Math.round(d * 1.2)); a < m; a++) { r = look(x + d * Math.cos((a / m) * 6.2832), y + d * Math.sin((a / m) * 6.2832)); if (r) return r; } return null;
    } };
}
