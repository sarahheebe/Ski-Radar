// Where someone stands, from the position their own device gives. It never leaves the device.
/** Latitude and longitude as metres on the map: east, and south. */
export const local = (la, lo) => { const e = lo + 111.48, n = la - 40.62; return [2900.16 + 84583.45 * e + 607.4 * n, 2714.04 + 455.24 * e - 110982.83 * n]; };
/** Whether that is off the map. */
export const away = (x, y) => x < -1500 || x > 7600 || y < -500 || y > 7000;
/** How far a spot is from a run, in metres. */
export function beside(r, x, y) {
  let m = 1e9; for (const P of r.lines.length ? r.lines.map((L) => L.p) : [r.axis]) for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } return Math.max(0, m - (r.w ?? 30) / 2);
}
