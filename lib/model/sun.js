// Where the sun is, and how much of it reaches the ground on a clear day.
const R = Math.PI / 180;

/** Sun height and compass direction in degrees, and sunlight above the air in W/m2. */
export function sunAt(ms, lat = 40.615, lon = -111.48) {
  const d = (ms - 946728000000) / 86400000;
  const L = (280.46 + 0.9856474 * d) % 360, g = ((357.528 + 0.9856003 * d) % 360) * R;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 4e-7 * d) * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(lam)), ra = Math.atan2(Math.cos(e) * Math.sin(lam), Math.cos(lam));
  const st = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24, ha = (st * 15 + lon) * R - ra;
  const sinEl = Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha);
  const az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(lat * R) * Math.sin(dec) - Math.sin(lat * R) * Math.cos(dec) * Math.cos(ha));
  const el = Math.asin(sinEl) / R, r = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
  return { el, az: ((az / R) + 360) % 360, top: 1361 / (r * r) };
}

/** Clear-sky sunlight on level ground at a height of `z` metres. */
export function clearSky(sun, z = 2500) {
  if (sun.el <= 0) return 0;
  const s = Math.sin(sun.el * R), am = (1 / (s + 0.50572 * (sun.el + 6.07995) ** -1.6364)) * Math.exp(-z / 8400);
  return sun.top * s * 0.77 ** (am ** 0.678) * 1.12;
}

/** Where the moon is, and how much of its face is lit (0..1). */
export function moonAt(ms, lat = 40.615, lon = -111.48) {
  const d = (ms - 946728000000) / 86400000, r = (v) => (v % 360) * R, l0 = 218.316 + 13.176396 * d, M = r(134.963 + 13.064993 * d), F = r(93.272 + 13.22935 * d), D = r(297.85 + 12.190749 * d), Ms = r(357.529 + 0.98560028 * d);
  const lam = (l0 + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F)) * R, b = (5.128 * Math.sin(F) + 0.28 * Math.sin(M + F) + 0.277 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F)) * R, e = 23.439 * R;
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(lam)), ra = Math.atan2(Math.sin(lam) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(lam)), st = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24, ha = (st * 15 + lon) * R - ra;
  const el = Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha)), az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(lat * R) * Math.sin(dec) - Math.sin(lat * R) * Math.cos(dec) * Math.cos(ha)), px = 0.95 * Math.cos(el);
  return { el: el / R - px, az: (az / R + 360) % 360, lit: (1 - Math.cos(b) * Math.cos(lam - (280.46 + 0.9856474 * d + 1.915 * Math.sin(Ms)) * R)) / 2 };
}

/** Sunrise and sunset on the day around `noon`, a moment near the middle of that day: when the top edge of the sun meets a flat horizon. */
export function riseSet(noon) {
  const up = (t) => sunAt(t).el > -0.833, edge = (dark, light) => { for (let k = 0; k < 30; k++) { const m = (dark + light) / 2; if (up(m)) light = m; else dark = m; } return light; };
  return { rise: edge(noon - 9 * 3600e3, noon), set: edge(noon + 9 * 3600e3, noon) };
}
