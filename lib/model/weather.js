// Turns forecasts, a satellite and nearby stations into the weather at any spot on the mountain, hour by hour.
import { sunAt, clearSky } from './sun.js';

export const POINTS = {
  base: [40.6379, -111.4789, 2195], mid: [40.6205, -111.4895, 2469], summit: [40.6128, -111.479, 2865],
  east: [40.619, -111.44, 2015], empire: [40.6135, -111.515, 2900], thaynes: [40.6235, -111.5332, 2822],
};
export const NAMES = Object.keys(POINTS);
const num = (v) => (v == null || Number.isNaN(+v) ? NaN : +v), ok = Number.isFinite, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mean = (a) => { let s = 0, n = 0; for (const v of a) if (ok(v)) { s += v; n++; } return n ? s / n : NaN; };

/** A thermometer that has frozen on one number says nothing: drop runs of six or more equal readings. */
export function unstick(series, run = 6) {
  const out = series.slice(); let a = 0;
  for (let i = 1; i <= series.length; i++) if (i === series.length || series[i][1] !== series[a][1]) { if (i - a >= run) for (let k = a; k < i; k++) out[k] = null; a = i; }
  return out.filter(Boolean);
}

/**
 * `hrrr`, `ecmwf`, `nbm`, `goes`: Open-Meteo answers, one per point in NAMES order (all but hrrr may be missing).
 * `station`: Map of hour (ms) to temperature at the Thaynes Canyon snow station.
 */
export function buildWeather({ hrrr, ecmwf, nbm, goes, station, precip, now = Date.now(), readings = null }) {
  const H = hrrr.map((p) => p.hourly), t = H[0].time.map((s) => (typeof s === 'number' ? s * 1000 : Date.parse(s + (s.endsWith('Z') ? '' : 'Z')))), n = t.length, P = NAMES.length;
  const at = new Map(t.map((v, i) => [v, i]));
  const pick = (src, p, key) => { const o = new Float64Array(n).fill(NaN), s = src?.[p]?.hourly; if (!s?.[key]) return o; const ts = s.time; for (let i = 0; i < ts.length; i++) { const j = at.get(typeof ts[i] === 'number' ? ts[i] * 1000 : Date.parse(ts[i] + (ts[i].endsWith?.('Z') ? '' : 'Z'))); if (j !== undefined) o[j] = num(s[key][i]); } return o; };
  const get = (key) => NAMES.map((_, p) => { const o = Float64Array.from(H[p][key] ?? [], num); for (let i = 1; i < n; i++) if (!ok(o[i])) o[i] = o[i - 1]; return o; });
  const ta = get('temperature_2m'), rh = get('relative_humidity_2m'), pr = get('surface_pressure'), wet = get('precipitation'), u = get('wind_speed_10m'), dir = get('wind_direction_10m'), cc = get('cloud_cover');
  // snowfall and rain: the blend of national models and the European one catch far more of this mountain's storms than HRRR does
  const wN = NAMES.map((_, p) => pick(nbm, p, 'precipitation')), wE = NAMES.map((_, p) => pick(ecmwf, p, 'precipitation'));
  for (let p = 0; p < P; p++) for (let i = 0; i < n; i++) { const a = wN[p][i], b = wE[p][i]; if (ok(a) || ok(b)) wet[p][i] = ok(a) && ok(b) ? 0.55 * a + 0.45 * b : ok(a) ? a : b; else if (!ok(wet[p][i])) wet[p][i] = 0; }
  const swH = get('shortwave_radiation'), swE = NAMES.map((_, p) => pick(ecmwf, p, 'shortwave_radiation')), ccE = NAMES.map((_, p) => pick(ecmwf, p, 'cloud_cover')), swG = NAMES.map((_, p) => pick(goes, p, 'shortwave_radiation'));

  // ---- how far off the forecast has been lately, judged at the snow station: recent hours and the same time of day count most
  const th = NAMES.indexOf('thaynes'), D = new Float64Array(n).fill(NaN);
  if (station) for (let i = 0; i < n; i++) { const v = station.get(t[i]); if (ok(v) && Math.abs(v - ta[th][i]) < 9) D[i] = v - ta[th][i]; }
  let last = -1; for (let i = 0; i < n; i++) if (ok(D[i]) && t[i] <= now) last = i;
  const C = new Float64Array(n), have = last >= 0;
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0; const j1 = Math.min(i, last);
    for (let j = Math.max(0, j1 - 168); j <= j1; j++) { if (!ok(D[j])) continue; let dh = (i - j) % 24; dh = Math.min(dh, 24 - dh); const q = Math.exp(-(i - j) / 72) * Math.exp(-(dh * dh) / 18) + 0.02 * Math.exp(-(i - j) / 3); s += q * D[j]; w += q; }
    C[i] = w > 1e-4 ? clamp(s / w, -6, 6) : 0;
  }
  // shares fitted on one winter and checked on the next: none at the base, all of it up high
  const fix = (z, i) => { const a = z <= 2195 ? 0 : z <= 2469 ? ((z - 2195) / 274) * 0.16 : z <= 2865 ? 0.16 + ((z - 2469) / 396) * 0.53 : 0.69, b = z <= 2195 ? 0 : z <= 2469 ? ((z - 2195) / 274) * 0.42 : z <= 2865 ? 0.42 + ((z - 2469) / 396) * 0.33 : 0.75; return have ? a * C[i] + b : 1.7 * clamp((z - 2195) / 670, 0, 1.2); };

  // ---- sunshine: the satellite and two forecasts, weighted by how well each one does over this mountain
  const sun = t.map((v) => sunAt(v - 1800000)), k = new Float64Array(n).fill(NaN), cloud = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const cs = NAMES.map((q) => clearSky(sun[i], POINTS[q][2]));
    const day = sun[i].el > 6, g = day ? mean(swG.map((a, p) => a[i] / cs[p])) : NaN, e = day ? mean(swE.map((a, p) => a[i] / cs[p])) : NaN, h = day ? mean(swH.map((a, p) => a[i] / cs[p])) : NaN;
    let s = 0, w = 0; const add = (v, q) => { if (ok(v)) { s += clamp(v, 0, 1.12) * q; w += q; } };
    add(e, 1.2); add(g, 0.6); add(ok(h) ? h - 0.1 * (1 - Math.min(1, h)) - 0.06 : NaN, ok(e) || ok(g) ? 0.35 : 1);
    if (w) k[i] = clamp(s / w, 0.03, 1.08);
    const cm = mean(ccE.map((a) => a[i])), ch = mean(cc.map((a) => a[i])); cloud[i] = clamp((ok(cm) ? 0.6 * cm + 0.4 * ch : ch) / 100, 0, 1);
    if (day && ok(k[i]) && sun[i].el > 12) cloud[i] = 0.5 * cloud[i] + 0.5 * clamp(1.25 * (1 - k[i]), 0, 1);
  }
  for (let i = 0; i < n; i++) if (!ok(k[i])) k[i] = 1 - 0.65 * cloud[i];

  // ---- snowfall and rain, scaled to what the snow station has caught
  const pq = new Float64Array(n).fill(1);
  if (precip?.size) for (let i = 0; i < n; i++) { const a = precip.get(t[i]), b = precip.get(t[i] - 86400000 * 3); if (ok(a) && ok(b)) { let s = 0; for (let j = Math.max(0, i - 71); j <= i; j++) s += wet[th][j] || 0; if (s > 3 && a - b > 2) pq[i] = clamp((a - b) / s, 0.6, 1.7); } }
  for (let i = 1; i < n; i++) if (pq[i] === 1 && t[i] > now - 3 * 86400000) pq[i] = pq[i - 1];

  // ---- resort thermometers, only when they are moving and make sense
  const nudge = { base: 0, mid: 0, summit: 0 }, iNow = Math.max(0, t.findIndex((v) => v > now) - 1);
  const profile = (z, east, i) => {
    const lo = ta[0][i] * (1 - east) + ta[3][i] * east, zl = 2195 * (1 - east) + 2015 * east, m = ta[1][i], hi = (ta[2][i] + ta[4][i]) / 2, zh = 2882;
    return z <= 2469 ? lo + ((m - lo) * (z - zl)) / (2469 - zl) : m + ((hi - m) * (z - 2469)) / (zh - 2469);
  };
  if (readings) for (const q of ['base', 'mid', 'summit']) { const v = readings[q]; if (!ok(v)) continue; const z = POINTS[q][2], est = ta[NAMES.indexOf(q)][iNow] + fix(z, iNow); if (Math.abs(v - est) < 5) nudge[q] = v - est; }

  /** Weather at a spot: height `z` (m), `east` 0..1 toward the Jordanelle side, `open` 0..1 exposure to wind. */
  function spot(z, east, open, out, i) {
    const age = Math.abs(i - iNow), f = readings ? Math.exp(-age / 4) : 0;
    const ng = z <= 2469 ? nudge.base + ((nudge.mid - nudge.base) * clamp((z - 2195) / 274, 0, 1)) : nudge.mid + (nudge.summit - nudge.mid) * clamp((z - 2469) / 396, 0, 1);
    const T = profile(z, east, i) + fix(z, i) + ng * f;
    const a = clamp((z - 2195) / 670, 0, 1.1), r0 = rh[0][i] * (1 - a) * (1 - east) + rh[3][i] * (1 - a) * east + ((rh[2][i] + rh[4][i]) / 2) * a, r = clamp(r0 + 14 - 9 * a, 8, 100);
    const p = pr[0][i] * 100 * Math.exp(-(z - 2195) / 7900), es = T >= 0 ? 611.2 * Math.exp((17.62 * T) / (243.12 + T)) : 611.2 * Math.exp((22.46 * T) / (272.62 + T)), e = (r / 100) * es;
    const wind = (u[0][i] * (1 - a) + ((u[2][i] + u[4][i]) / 2) * a), U = Math.max(0.3, wind * (0.24 + 0.1 * a + 0.72 * open));
    const wp = Math.max(0, (wet[0][i] * (1 - east) + wet[3][i] * east) * (1 - a) + ((wet[2][i] + wet[4][i]) / 2) * a) * pq[i];
    const tw = T - (1 - r / 100) * (3.2 + 0.09 * T), rain = 1 / (1 + Math.exp(-(tw - 0.6) / 0.35));
    out.ta = T; out.q = (0.622 * e) / (p - 0.378 * e); out.u = U; out.p = p; const sn = wp * (1 - rain); out.snow = sn > 0.02 ? sn : 0; out.rain = wp - out.snow; out.rh = r;
    const tk = T + 273.15, clear = 0.23 + 0.484 * (e / tk) ** 0.125, em = clear * (1 - cloud[i] ** 2) + 0.965 * cloud[i] ** 2; out.sky = em * 5.670374e-8 * tk ** 4; out.trees = 0.97 * 5.670374e-8 * (tk + (k[i] > 0.5 && sun[i].el > 15 ? 1.5 : 0)) ** 4;
    return out;
  }
  return { t, n, sun, k, cloud, spot, iNow, wind: (i) => (u[2][i] + u[4][i]) / 2, windDir: (i) => dir[2][i], correction: C[iNow], station: have };
}
