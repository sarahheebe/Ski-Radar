// The mountain as numbers: loading it, asking it for heights, and finding the run at a spot.

export const gunzip = async (r) => new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

function unpack(b, o, nx, ny) {   // heights were stored as the change of the change along each row
  const n = nx * ny, a = new Float32Array(n), lo = o, hi = o + n; let first = 0;
  for (let y = 0, i = 0; y < ny; y++) {
    let v = 0, d = 0;
    for (let x = 0; x < nx; x++, i++) { const z = b[lo + i] | (b[hi + i] << 8), q = z & 1 ? -((z + 1) >> 1) : z >> 1; if (x === 0) { first += q; v = first; d = 0; } else if (x === 1) { d = q; v += d; } else { d += q; v += d; } a[i] = v; }
  }
  return a;
}

export async function loadWorld(from) {
  const r = typeof from === 'string' ? await fetch(from) : from; if (!r.ok) throw new Error('terrain ' + r.status);
  const b = await gunzip(r), v = new DataView(b.buffer), g = (k) => v.getInt32(4 + 4 * k, true);
  const W = { x0: g(0), y0: g(1), nx: g(2), ny: g(3), st: g(4), wn: g(5), ws: g(6), wx0: v.getFloat32(36, true), wy0: v.getFloat32(40, true) }; let o = 44;
  W.h = unpack(b, o, W.nx, W.ny); for (let i = 0; i < W.h.length; i++) W.h[i] /= 10; o += W.nx * W.ny * 2;
  W.wide = unpack(b, o, W.wn, W.wn); o += W.wn * W.wn * 2; W.tree = b.subarray(o, o + W.nx * W.ny);
  // the fine ground eases into the coarse ground around it, so there is no step at the border
  const far = (x, y) => { const c = (x - W.wx0) / W.ws, q = (y - W.wy0) / W.ws, i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.wn + i; return (W.wide[k] * (1 - f) + W.wide[k + 1] * f) * (1 - e) + (W.wide[k + W.wn] * (1 - f) + W.wide[k + W.wn + 1] * f) * e; }, B = 34;
  for (let y = 0; y < W.ny; y++) for (let x = 0; x < W.nx; x++) { const m = Math.min(x, y, W.nx - 1 - x, W.ny - 1 - y); if (m >= B) { if (x === B) x = W.nx - B - 1; continue; } const t = m / B, k = t * t * (3 - 2 * t), i = y * W.nx + x; W.h[i] = far(W.x0 + x * W.st, W.y0 + y * W.st) * (1 - k) + W.h[i] * k; }
  return W;
}

/** Gives the mountain its questions: how high is it here, and how high is the softened ground the camera rides on. */
export function ask(W) {
  W.at = (x, y) => {
    let c = (x - W.x0) / W.st, q = (y - W.y0) / W.st;
    if (c >= 0 && q >= 0 && c < W.nx - 1 && q < W.ny - 1) { const i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.nx + i; return (W.h[k] * (1 - f) + W.h[k + 1] * f) * (1 - e) + (W.h[k + W.nx] * (1 - f) + W.h[k + W.nx + 1] * f) * e; }
    c = (x - W.wx0) / W.ws; q = (y - W.wy0) / W.ws; if (c < 0 || q < 0 || c >= W.wn - 1 || q >= W.wn - 1) return 1800;
    const i = c | 0, j = q | 0, f = c - i, e = q - j, k = j * W.wn + i; return (W.wide[k] * (1 - f) + W.wide[k + 1] * f) * (1 - e) + (W.wide[k + W.wn] * (1 - f) + W.wide[k + W.wn + 1] * f) * e;
  };
  const C = W.cam, look = (g, x, y) => { const c = Math.max(0, Math.min(C.nx - 1.001, (x - W.x0) / C.st)), q = Math.max(0, Math.min(C.ny - 1.001, (y - W.y0) / C.st)), i = c | 0, j = q | 0, a = c - i, b = q - j, f = a * a * (3 - 2 * a), e = b * b * (3 - 2 * b), k = j * C.nx + i; return (g[k] * (1 - f) + g[k + 1] * f) * (1 - e) + (g[k + C.nx] * (1 - f) + g[k + C.nx + 1] * f) * e; };
  W.ride = (x, y, d) => { const t = Math.max(0, Math.min(1, (d - 500) / 2600)); return look(C.near, x, y) * (1 - t) + look(C.far, x, y) * t; };
  W.roof = (x, y) => (x < W.x0 || y < W.y0 || x > W.x0 + (W.nx - 1) * W.st || y > W.y0 + (W.ny - 1) * W.st ? W.at(x, y) + 20 : look(C.top, x, y));
  return W;
}

/** How long a run in several pieces is from top to bottom: chutes side by side do not add up, an upper and a lower part do. */
function whole(lines) {
  const near = (a, L) => { let d = 1e9, s = 0; L.p.forEach((q, k) => { const e = Math.hypot(q[0] - a[0], q[1] - a[1]); if (e < d) { d = e; s = L.s[k]; } }); return [d, s]; };
  const on = (L, from, seen) => { const rest = L.len - from, end = L.p[L.p.length - 1]; let best = rest; for (const M of lines) if (!seen.includes(M)) { const [d, s] = near(end, M); if (d < 60 && M.len - s > 30) best = Math.max(best, rest + d + on(M, s, [...seen, M])); } return best; };
  return Math.max(...lines.filter((L) => !lines.some((M) => { if (M === L) return false; const [d, s] = near(L.p[0], M); return d < 60 && s > 30; })).map((L) => on(L, 0, [L])));   // a piece that begins on another one is a side way, not a top
}

/** Turns the packed run list into lines with a middle and a half-width, in metres. */
export function readRuns(json) {
  return json.runs.map((r, i) => {
    let zone = r.z[0]; const lines = (r.g ?? []).map((g) => { const nz = g[0], p = []; let x = 0, y = 0, w = 0; for (let k = 1; k < g.length; k += 3) { x += g[k]; y += g[k + 1]; w += g[k + 2]; p.push([x, y, w / 2]); } const s = [0]; for (let k = 1; k < p.length; k++) s.push(s[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1])); const L = { p, s, len: s[s.length - 1], zone, nz }; zone += nz; return L; });
    const poly = r.p ? Array.from({ length: r.p.length / 2 }, (_, k) => [r.p[2 * k], r.p[2 * k + 1]]) : null, axis = r.ax ? [[r.ax[0], r.ax[1]], [r.ax[2], r.ax[3]], [r.ax[4], r.ax[5]]] : null;
    const pts = poly ?? lines.flatMap((l) => l.p), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { ...r, idx: i, id: r.i, name: r.n, area: json.areas[r.a], lines, poly, axis, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], first: r.z[0], count: r.z[1], len: lines.length > 1 ? Math.round(whole(lines)) : r.l, top: r.h[0], bottom: r.h[1], steep: r.k, diff: r.d, approx: !!r.x };
  });
}

/** The spot `s` metres down a line: where, how wide to either side, and which way it runs there. */
export function along(L, s) { let k = 1; while (k < L.s.length - 1 && L.s[k] < s) k++; const f = Math.max(0, Math.min(1, (s - L.s[k - 1]) / (L.s[k] - L.s[k - 1] || 1))), a = L.p[k - 1], b = L.p[k], g = Math.max(0, k - 3), h = Math.min(L.p.length - 1, k + 2), dx = L.p[h][0] - L.p[g][0], dy = L.p[h][1] - L.p[g][1], l = Math.hypot(dx, dy) || 1; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, w: a[2] + (b[2] - a[2]) * f, dx: dx / l, dy: dy / l }; }
/** How colours lie in the picture the mountain reads them from: four steps from each stretch to the next, then one mark for every run. */
export const FINE = 4, MARKS = 4800, ROWS = 20;
export const mainLine = (r) => (r.lines.length ? r.lines.slice().sort((a, b) => b.len - a.len)[0] : null);

/** Finds the run at a spot, or the nearest within `reach` metres. Sorts every piece of every run into 100 m squares first. */
export function finder(runs) {
  const C = 100, grid = new Map(), add = (x0, y0, x1, y1, e) => { for (let y = Math.floor((y0 - 60) / C); y <= Math.floor((y1 + 60) / C); y++) for (let x = Math.floor((x0 - 60) / C); x <= Math.floor((x1 + 60) / C); x++) { const k = y * 4096 + x; let l = grid.get(k); if (!l) grid.set(k, (l = [])); l.push(e); } };
  for (const r of runs) { for (const L of r.lines) for (let k = 0; k + 1 < L.p.length; k++) { const a = L.p[k], b = L.p[k + 1]; add(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [r.idx, a, b]); } if (r.poly) add(...r.box, [r.idx, r.poly]); }
  const inside = (P, x, y) => { let o = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) o = !o; return o; };
  return (x, y, reach = 0, skip = null) => {
    let best = -1, bd = reach; const seen = new Set(); for (let cy = Math.floor((y - reach) / C); cy <= Math.floor((y + reach) / C); cy++) for (let cx = Math.floor((x - reach) / C); cx <= Math.floor((x + reach) / C); cx++) for (const e of grid.get(cy * 4096 + cx) ?? []) {
      if (seen.has(e) || (skip && skip(e[0]))) continue; seen.add(e); if (e.length === 2) { if (best < 0 && inside(e[1], x, y)) { best = e[0]; bd = Math.min(bd, -0.01); } continue; }
      const [i, a, b] = e, dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) - (a[2] + (b[2] - a[2]) * t); if (d < bd) { bd = d; best = i; }
    } return best;
  };
}
