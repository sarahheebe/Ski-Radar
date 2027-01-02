// Turns forecasts, a satellite and the thermometers standing on the mountain into the weather at any spot, hour by hour.
import { sunAt, clearSky } from './sun.js';

export const POINTS = {
  base: [40.6379, -111.4789, 2195], mid: [40.6205, -111.4895, 2469], summit: [40.6128, -111.479, 2865],
  east: [40.619, -111.44, 2015], empire: [40.6135, -111.515, 2900], thaynes: [40.6235, -111.5332, 2822],
};
export const NAMES = Object.keys(POINTS);
/** Weather stations on and beside the runs: place on the map, height (m), and their usual wind as a share of the forecast's (0: no wind kept).
 *  Nine belong to Deer Valley, two to the road beside it; the National Weather Service hands them out. The last is the snow station in Thaynes Canyon. */
export const STATIONS = {
  DVAUR: [5848, 2462, 1983, 0.4], DVE: [2954, 1157, 2235, 0.37], DVB: [2826, 2314, 2560, 0.38], DVVUL: [3606, 4759, 2510, 0.66], SNV: [275, 3232, 2530, 0], DVP: [1809, 5710, 2703, 0.32], DVO: [1420, 3912, 2774, 0],
  MBY: [2877, 3946, 2849, 1.86], EMPUT: [-1097, 3591, 2917, 1.53], UTMFS: [4873, -927, 2112, 0.98], UTONM: [1483, 2118, 2354, 1], THAYNES: [-1599, 2290, 2822, 0],
};
/** What the blend of forecasts usually leaves out at the six stations that were read through two winters, by hour and by cloud (the lower valley traps cold air, the slopes stay
 *  milder on clear nights than any forecast says). Written as pulls, so that it spreads over the mountain the way today's corrections do. Each row goes with habitAt().
 *  Learned on one winter and tried on the other, it takes a tenth off the error of the air temperature one and two days ahead. */
const HABIT = {
  DVE: [-0.59, 0.54, 1.89, 0.17, -1.14, -0.26, -0.33, -1.54],
  DVB: [0.65, -0.04, -0.34, 0.14, -0.12, -0.53, -0.07, -0.19],
  MBY: [0.8, 0.43, 0.3, 0.03, -0.25, -1.07, -0.5, 0.29],
  UTMFS: [-0.86, -0.51, -1.87, -0.01, 0.64, 0.55, 0.48, 1.36],
  UTONM: [1.21, 0.41, 0.48, -0.39, 0.44, 0.36, -0.17, 0.72],
  THAYNES: [0.14, 0.14, 0.87, -0.18, -0.08, -0.12, 0.08, -0.81],
};
/** The gauge on Bald Mountain as a multiple of the wind this model keeps for the ridges. The ridge wind itself (`1.4 * NBM + 0.6 * HRRR - 1.4`, m/s) was fitted to that gauge over two winters. */
const GAUGE = 2.25;
const habitAt = (h, q) => { const a = (h * Math.PI) / 12, s = Math.sin(a), c = Math.cos(a); return [1, s, c, Math.sin(2 * a), Math.cos(2 * a), q, q * s, q * c]; };
const num = (v) => (v == null || Number.isNaN(+v) ? NaN : +v), ok = Number.isFinite, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), HOUR = 3600e3;
const mean = (a) => { let s = 0, n = 0; for (const v of a) if (ok(v)) { s += v; n++; } return n ? s / n : NaN; };
const vapour = (t) => (t >= 0 ? 611.2 * Math.exp((17.62 * t) / (243.12 + t)) : 611.2 * Math.exp((22.46 * t) / (272.62 + t)));
/** The temperature at which air of `t` degrees and `r` percent humidity would start to form dew, as weather stations reckon it. */
export const dew = (t, r) => { const g = Math.log(clamp(r, 1, 100) / 100) + (17.62 * t) / (243.12 + t); return (243.12 * g) / (17.62 - g); };
const moist = (td) => 611.2 * Math.exp((17.62 * td) / (243.12 + td));
/** Wet-bulb temperature: what a falling flake feels. `e` is the vapour in the air and `p` the pressure, both in Pa. */
export function wetBulb(t, e, p) { const g = (1005 * p) / (0.622 * 2.5e6); let w = t; for (let k = 0; k < 4; k++) { const s = moist(w); w -= (s - e - g * (t - w)) / ((s * 4283.8) / (243.12 + w) ** 2 + g); } return w; }
/** Share of precipitation that falls as rain (Wang and others 2019, from stations all over the northern half of the world). */
export const rainShare = (w) => 1 / (1 + Math.exp(-2 * (w - 0.81)));

/** A thermometer that has frozen on one number says nothing: drop runs of six or more equal readings. */
export function unstick(series, run = 6) {
  const out = series.slice(); let a = 0;
  for (let i = 1; i <= series.length; i++) if (i === series.length || series[i][1] !== series[a][1]) { if (i - a >= run) for (let k = a; k < i; k++) out[k] = null; a = i; }
  return out.filter(Boolean);
}

/** How much a reading at one place says about another: mostly the difference in height, a little the distance. */
const alike = (a, b) => Math.exp(-0.5 * ((a[2] - b[2]) / 220) ** 2 - Math.hypot(a[0] - b[0], a[1] - b[1]) / 20000), IDS = Object.keys(STATIONS), PLACE = Object.values(STATIONS), KIN = PLACE.map((a) => PLACE.map((b) => alike(a, b)));
/** Solves for the pull of each station so that together they explain what was read at all of them. A reading far from what the others say is left out. */
function pull(miss, out, far) {
  let g = []; for (let k = 0; k < IDS.length; k++) if (ok(miss[k]) && Math.abs(miss[k]) < 2.2 * far) g.push(k);
  for (let round = 0; round < 3; round++) {
    out.fill(0); const m = g.length; if (!m) return false; const A = g.map((p, i) => { const r = g.map((q, j) => KIN[p][q] + (i === j ? 0.3 : 0)); r.push(miss[p]); return r; });
    for (let c = 0; c < m; c++) for (let r = c + 1; r < m; r++) { const f = A[r][c] / A[c][c]; if (f) for (let j = c; j <= m; j++) A[r][j] -= f * A[c][j]; }
    for (let c = m - 1; c >= 0; c--) { let s = A[c][m]; for (let j = c + 1; j < m; j++) s -= A[c][j] * out[g[j]]; out[g[c]] = s / A[c][c]; }
    if (m < 4) return true; let worst = far, bad = -1; for (const p of g) { let s = 0; for (const q of g) if (q !== p) s += KIN[p][q] * out[q]; const d = Math.abs(miss[p] - s); if (d > worst) { worst = d; bad = p; } }
    if (bad < 0) return true; g = g.filter((p) => p !== bad);
  }
  return true;
}
/** Carries the pulls over gaps, and past the last reading: the last hours fade, and the same hour of the last days takes over. Both shares were fitted on two winters. */
function carry(A, has, last) {
  const n = A.length, K = IDS.length; let p = -1;
  for (let i = 0; i <= last; i++) { if (!has[i]) continue; if (p >= 0 && i - p > 1 && i - p < 8) for (let j = p + 1; j < i; j++) { const f = (j - p) / (i - p); for (let k = 0; k < K; k++) A[j][k] = A[p][k] * (1 - f) + A[i][k] * f; } p = i; }
  if (last < 0) return; const near = [last, last - 1, last - 2].filter((j) => has[j]);
  for (let i = last + 1; i < n; i++) { const L = i - last, a = 0.8 * Math.exp(-L / 6) + 0.2, b = 0.45 * (1 - 0.75 * Math.exp(-L / 3)) * Math.exp(-L / 120), same = []; for (let j = i - 24 * Math.ceil(L / 24); j >= 0 && j > last - 132 && same.length < 5; j -= 24) if (has[j]) same.push(j); for (let k = 0; k < K; k++) { let s = 0, q = 0; for (const j of near) s += A[j][k]; for (const j of same) q += A[j][k]; A[i][k] = (near.length ? (a * s) / near.length : 0) + (same.length ? (b * q) / same.length : 0); } }
}

/**
 * `hrrr`, `ecmwf`, `nbm`, `goes`: Open-Meteo answers, one per point in NAMES order (all but hrrr may be missing).
 * `station`: Map of hour (ms) to temperature at the Thaynes Canyon snow station. `seen`: hourly readings of the other stations, {id: [[hour ms, C, dew point C, wind m/s]]}.
 */
export function buildWeather({ hrrr, ecmwf, nbm, goes, station, precip, seen = null, now = Date.now(), readings = null }) {
  const H = hrrr.map((p) => p.hourly), t = H[0].time.map((s) => (typeof s === 'number' ? s * 1000 : Date.parse(s + (s.endsWith('Z') ? '' : 'Z')))), n = t.length, P = NAMES.length;
  const at = new Map(t.map((v, i) => [v, i]));
  const pick = (src, p, key) => { const o = new Float64Array(n).fill(NaN), s = src?.[p]?.hourly; if (!s?.[key]) return o; const ts = s.time; for (let i = 0; i < ts.length; i++) { const j = at.get(typeof ts[i] === 'number' ? ts[i] * 1000 : Date.parse(ts[i] + (ts[i].endsWith?.('Z') ? '' : 'Z'))); if (j !== undefined) o[j] = num(s[key][i]); } return o; };
  const get = (key) => NAMES.map((_, p) => { const o = Float64Array.from(H[p][key] ?? [], num); for (let i = 1; i < n; i++) if (!ok(o[i])) o[i] = o[i - 1]; return o; });
  const ta = get('temperature_2m'), rh = get('relative_humidity_2m'), pr = get('surface_pressure'), wet = get('precipitation'), u = get('wind_speed_10m'), dir = get('wind_direction_10m'), cc = get('cloud_cover');
  // snowfall and rain: the plain mean of three forecasts. HRRR alone catches too little here and the other two a little too much; over two winters at the
  // snow gauge in Thaynes Canyon the mean of all three got the day's total right and missed by a tenth less than the two without HRRR
  const wN = NAMES.map((_, p) => pick(nbm, p, 'precipitation')), wE = NAMES.map((_, p) => pick(ecmwf, p, 'precipitation'));
  for (let p = 0; p < P; p++) for (let i = 0; i < n; i++) { const a = wN[p][i], b = wE[p][i], c = wet[p][i]; if (ok(a) && ok(b)) wet[p][i] = ok(c) ? (a + b + c) / 3 : 0.55 * a + 0.45 * b; else if (ok(a) || ok(b)) wet[p][i] = ok(a) ? a : b; else if (!ok(c)) wet[p][i] = 0; }
  const swH = get('shortwave_radiation'), swE = NAMES.map((_, p) => pick(ecmwf, p, 'shortwave_radiation')), ccE = NAMES.map((_, p) => pick(ecmwf, p, 'cloud_cover')), swG = NAMES.map((_, p) => pick(goes, p, 'shortwave_radiation'));

  // ---- air: three forecasts, each weighted by how well it did beside the resort last winter, by day and by night
  const tN = NAMES.map((_, p) => pick(nbm, p, 'temperature_2m')), tE = NAMES.map((_, p) => pick(ecmwf, p, 'temperature_2m')), dN = NAMES.map((_, p) => pick(nbm, p, 'dew_point_2m')), uN = NAMES.map((_, p) => pick(nbm, p, 'wind_speed_10m')), td = NAMES.map(() => new Float64Array(n)), uu = NAMES.map(() => new Float64Array(n));
  for (let i = 0; i < n; i++) {
    const h = ((((t[i] / HOUR - 7) % 24) + 24) % 24), day = Math.sqrt(clamp(1 - Math.abs(h - 13) / 6.5, 0, 1)), mix = (a, b) => a * day + b * (1 - day);
    for (let p = 0; p < P; p++) {
      const a = ta[p][i], b = tN[p][i], c = tE[p][i], up = clamp((POINTS[NAMES[p]][2] - 2195) / 670, 0, 1.1);
      td[p][i] = ok(dN[p][i]) ? dN[p][i] - 0.5 * Math.min(1, 2.5 * up) : dew(a, clamp(rh[p][i] + (day > 0.5 ? -4 : 10), 5, 100));
      ta[p][i] = ok(b) && ok(c) ? mix(0.16, 0.31) * a + mix(0.67, 0.64) * b + mix(0.2, 0.1) * c + mix(0.55, 0.38) : ok(b) ? 0.3 * a + 0.7 * b + mix(0.75, 0.3) : a + mix(1, 0.4) + 1.2 * up;
      uu[p][i] = up > 0.6 ? Math.max(0.3, (ok(uN[p][i]) ? 1.4 * uN[p][i] + 0.6 * u[p][i] - 1.4 : 1.1 * u[p][i] - 0.3) / GAUGE) : ok(uN[p][i]) ? 0.16 * u[p][i] + 0.65 * uN[p][i] : 0.46 * u[p][i];
    }
  }
  const profile = (F, z, east, i) => {
    const lo = F[0][i] * (1 - east) + F[3][i] * east, zl = 2195 * (1 - east) + 2015 * east, m = F[1][i], hi = (F[2][i] + F[4][i]) / 2, zh = 2882;
    return z <= 2469 ? lo + ((m - lo) * (z - zl)) / (2469 - zl) : m + ((hi - m) * (z - 2469)) / (zh - 2469);
  }, side = (x) => clamp((x - 3300) / 1800, 0, 1), breeze = (z, i) => { const a = clamp((z - 2195) / 670, 0, 1.1); return uu[0][i] * (1 - a) + ((uu[2][i] + uu[4][i]) / 2) * a; };

  // ---- the stations: what each one read beyond the forecast, and what that says about every other spot
  const K = IDS.length, read = PLACE.map(() => [new Float64Array(n).fill(NaN), new Float64Array(n).fill(NaN), new Float64Array(n).fill(NaN)]), iNow = Math.max(0, t.findIndex((v) => v > now) - 1);
  if (station) for (const [ms, v] of station) { const i = at.get(ms); if (i !== undefined && i <= iNow + 1) read[K - 1][0][i] = v; }
  if (seen) IDS.forEach((id, k) => { for (const [ms, a, d, w] of unstick(seen[id] ?? [])) { const i = at.get(ms); if (i === undefined || i > iNow + 1) continue; if (ok(num(a))) read[k][0][i] = a; if (ok(num(a)) && ok(num(d))) read[k][1][i] = d; if (ok(num(w))) read[k][2][i] = w; } });
  const habit = t.map((v, i) => { const q = mean([cc[1][i], ccE[1][i]]), f = habitAt(v / HOUR - 7, ok(q) ? q / 100 : 0.5), all = ok(tN[1][i]) && ok(tE[1][i]); return PLACE.map((_, k) => (all && HABIT[IDS[k]]?.reduce((s, c, j) => s + c * f[j], 0)) || 0); });   /* learned from the three forecasts together, so only for hours that have all three */
  const solve = (F, q, far, usual = null) => { const A = Array.from({ length: n }, () => new Float64Array(K)), has = new Uint8Array(n), miss = new Float64Array(K); let last = -1; for (let i = 0; i < n; i++) { let some = false; for (let k = 0; k < K; k++) { const v = read[k][q][i]; miss[k] = ok(v) ? v - profile(F, PLACE[k][2], side(PLACE[k][0]), i) - (usual ? KIN[k].reduce((s, c, j) => s + c * usual[i][j], 0) : 0) : NaN; some ||= ok(v); } if (some && pull(miss, A[i], far)) { has[i] = 1; last = i; } } carry(A, has, last); if (usual) A.forEach((a, i) => { for (let k = 0; k < K; k++) a[k] += usual[i][k]; }); return A; };
  const aT = solve(ta, 0, 4.5, habit), aD = solve(td, 1, 6);
  // wind: how much more or less than usual the stations feel, those among the trees and those on the ridges
  const gust = [[0, 1.2, 3], [1.2, 9, 1]].map(([a, b, least]) => { const o = new Float64Array(n).fill(1); let g = 0, l = -99; for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = 0; k < K; k++) { const v = read[k][2][i], c = PLACE[k][3]; if (ok(v) && c > a && c <= b) { s += Math.log((v + 0.4) / (c * breeze(PLACE[k][2], i) + 0.4)); w++; } } if (w >= least) { const q = clamp(s / w, -0.8, 0.9); g = l === i - 1 ? 0.4 * g + 0.6 * q : q; l = i; } o[i] = Math.exp(g * Math.exp(-(i - l) / 6)); } return o; });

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
  const pq = new Float64Array(n).fill(1), th = NAMES.indexOf('thaynes');
  if (precip?.size) for (let i = 0; i < n; i++) { const a = precip.get(t[i]), b = precip.get(t[i] - 86400000 * 3); if (ok(a) && ok(b)) { let s = 0; for (let j = Math.max(0, i - 71); j <= i; j++) s += wet[th][j] || 0; if (s > 3 && a - b > 2) pq[i] = clamp((a - b) / s, 0.6, 1.7); } }
  // hours the gauge has not reported yet go by the last ones, but not the hours to come: how the last storm came out says nothing about the next (tested on two winters)
  for (let i = 1; i < n; i++) if (pq[i] === 1 && t[i] > now - 86400000 && t[i] <= now) pq[i] = pq[i - 1];

  /** How much each station says about a place on the map. */
  const reach = (x, y, z) => { const o = new Float64Array(K), p = [x, y, z]; for (let k = 0; k < K; k++) o[k] = alike(p, PLACE[k]); return o; };
  const sum = (A, c, i) => { let s = 0; const a = A[i]; for (let k = 0; k < K; k++) s += a[k] * c[k]; return s; };
  // ---- the resort's own three numbers, only when no station of theirs has spoken lately
  const quiet = !IDS.slice(0, 9).some((_, k) => ok(read[k][0][iNow]) || ok(read[k][0][iNow - 1]) || ok(read[k][0][Math.max(0, iNow - 2)])), nudge = { base: 0, mid: 0, summit: 0 };
  if (readings && quiet) for (const q of ['base', 'mid', 'summit']) { const v = readings[q]; if (!ok(v)) continue; const z = POINTS[q][2], est = profile(ta, z, 0, iNow) + sum(aT, reach(2500, 3000, z), iNow); if (Math.abs(v - est) < 6) nudge[q] = v - est; }

  /** Weather at a spot: height `z` (m), `east` 0..1 toward the Jordanelle side, `open` 0..1 exposure to wind; `c` from reach() for an exact place. */
  function spot(z, east, open, out, i, c = reach(3300 + 1800 * east, 2700, z)) {
    const f = readings && quiet ? Math.exp(-Math.abs(i - iNow) / 4) : 0, ng = z <= 2469 ? nudge.base + ((nudge.mid - nudge.base) * clamp((z - 2195) / 274, 0, 1)) : nudge.mid + (nudge.summit - nudge.mid) * clamp((z - 2469) / 396, 0, 1);
    const T = profile(ta, z, east, i) + sum(aT, c, i) + ng * f, a = clamp((z - 2195) / 670, 0, 1.1), D = Math.min(T, profile(td, z, east, i) + sum(aD, c, i));
    const p = pr[0][i] * 100 * Math.exp(-(z - 2195) / 7900), e = Math.min(vapour(T), moist(D)), r = clamp((100 * e) / moist(T), 5, 100);
    const U = Math.max(0.3, breeze(z, i) * (gust[0][i] * (0.36 + 0.1 * a) * (1 - open) + gust[1][i] * 1.95 * open));
    const wp = Math.max(0, (wet[0][i] * (1 - east) + wet[3][i] * east) * (1 - a) + ((wet[2][i] + wet[4][i]) / 2) * a) * pq[i];
    const rain = wp > 0 ? rainShare(wetBulb(T, e, p)) : 0;
    out.ta = T; out.q = (0.622 * e) / (p - 0.378 * e); out.u = U; out.p = p; const sn = wp * (1 - rain); out.snow = sn > 0.02 ? sn : 0; out.rain = wp - out.snow; out.rh = r;
    const tk = T + 273.15, clear = 0.23 + 0.484 * (e / tk) ** 0.125, em = clear * (1 - cloud[i] ** 2) + 0.965 * cloud[i] ** 2; out.sky = em * 5.670374e-8 * tk ** 4; out.trees = 0.97 * 5.670374e-8 * (tk + (k[i] > 0.5 && sun[i].el > 15 ? 1.5 : 0)) ** 4;
    return out;
  }
  const ridge = (i) => ((uu[2][i] + uu[4][i]) / 2) * gust[1][i] * GAUGE;
  return { t, n, sun, k, cloud, spot, reach, iNow, wind: ridge, gusts: (i) => 1.2 * ridge(i) + 1, windDir: (i) => dir[2][i], correction: sum(aT, reach(2500, 3000, 2469), iNow), station: read.some((r) => ok(r[0][iNow]) || ok(r[0][Math.max(0, iNow - 1)]) || ok(r[0][Math.max(0, iNow - 2)]) || ok(r[0][Math.max(0, iNow - 3)])), stations: read.filter((r) => ok(r[0][iNow]) || ok(r[0][Math.max(0, iNow - 1)])).length };
}
