// The snow surface, simulated layer by layer.
//
// Each step balances the heat the surface gains (sun, sky, trees, air, rain) against what it loses, conducts the difference
// through the snow, melts or refreezes what has to melt or refreeze, and lets meltwater trickle down. Water that freezes again
// binds the grains: that bonded ice is what skiers feel, and it is what the ice estimate is built on.
//
// Grain size and sunlight follow the published Crocus scheme (Vionnet and others 2012); heat conduction, Calonne and others 2011;
// the air's part, Louis 1979 with a floor for still air.

const SIGMA = 5.670374e-8, LF = 333700, LS = 2834500, CI = 2100, CP = 1005, RD = 287.05, RHOI = 917, VK2 = 0.16, G = 9.81, K0 = 273.15;
export const NMAX = 14;

export const PARAMS = {
  z0: 0.003,          // roughness of the snow surface, m
  zu: 10, zt: 2,      // heights the wind and temperature were measured or forecast at, m
  stab: 0.5,          // how strongly still, cold air cuts the snow off from the air above
  hmin: 2.6,          // heat still exchanged in calm air, W/m2/K
  eps: 0.98,          // how well snow gives off heat
  tBottom: -0.6,      // temperature under the snow, C
  depth: 0.8,         // how deep the simulation goes, m
  irr: 0.05,          // share of the pores that can hold water against gravity
};

/** Vapour content of air at the snow surface, kg/kg, and its slope. */
const esat = (t) => (t >= 0 ? 611.2 * Math.exp((17.62 * t) / (243.12 + t)) : 611.2 * Math.exp((22.46 * t) / (272.62 + t)));

export function newState({ depth = PARAMS.depth, rho = 420, t = -4, d = 0.45, tBottom = PARAMS.tBottom } = {}) {
  const S = {
    n: 0, ts: t, dust: 0,   // dust: how much visible light old snow loses here to dirt, wax and machine-made grains
    dz: new Float64Array(NMAX + 2), ice: new Float64Array(NMAX + 2), liq: new Float64Array(NMAX + 2), T: new Float64Array(NMAX + 2),
    mf: new Float64Array(NMAX + 2),   // ice that was melted and refroze since the snow was last broken up, kg/m2
    mg: new Float64Array(NMAX + 2),   // ice that has been wet at some time: coarse, hard grains, even after a groomer breaks the bonds, kg/m2
    d: new Float64Array(NMAX + 2),    // optical grain size, mm
    age: new Float64Array(NMAX + 2),  // days
    melt: 0, refr: 0,
  };
  let z = 0;
  while (z < depth && S.n < NMAX - 1) {
    const h = Math.min(thick(z), depth - z), i = S.n;
    if (h < 0.004) break;
    S.dz[i] = h; S.ice[i] = rho * h; S.T[i] = t + (tBottom - t) * Math.min(1, z / depth); S.d[i] = d; S.age[i] = 10;
    z += h; S.n++;
  }
  return S;
}

/** Wanted thickness of a layer whose top is `z` metres down: about a centimetre at the surface, thicker below. */
const thick = (z) => 0.01 + 0.30 * z;

const FIELDS = ['dz', 'ice', 'liq', 'T', 'mf', 'mg', 'd', 'age'];
function openAt(S, i) { for (const f of FIELDS) S[f].copyWithin(i + 1, i, S.n); S.n++; }
function closeAt(S, i) { for (const f of FIELDS) S[f].copyWithin(i, i + 1, S.n); S.n--; }

/** Joins layer i+1 into layer i. */
function join(S, i) {
  const j = i + 1, a = S.ice[i], b = S.ice[j], m = a + b;
  S.T[i] = (S.T[i] * a + S.T[j] * b) / m; S.d[i] = (S.d[i] * a + S.d[j] * b) / m; S.age[i] = (S.age[i] * a + S.age[j] * b) / m;
  S.dz[i] += S.dz[j]; S.ice[i] = m; S.liq[i] += S.liq[j]; S.mf[i] += S.mf[j]; S.mg[i] += S.mg[j];
  closeAt(S, j);
}

/** Keeps layers near their wanted thickness, and the whole column near its depth. */
export function regrid(S, depth = PARAMS.depth, tBottom = PARAMS.tBottom) {
  let z = 0, i = 0;
  while (i < S.n) {
    const want = thick(z);
    if ((S.dz[i] < 0.45 * want || S.ice[i] < 0.6) && S.n > 3) {
      if (i === 0 || (i < S.n - 1 && S.dz[i + 1] < S.dz[i - 1])) join(S, i); else { i--; z -= S.dz[i]; join(S, i); }
      continue;   // look at the joined layer again: it may still be too thin
    }
    const f = want / S.dz[i];
    if (f < 0.588 && S.n < NMAX && S.ice[i] * Math.min(f, 1 - f) > 0.7) {
      openAt(S, i);
      for (const k of ['dz', 'ice', 'liq', 'mf', 'mg']) { S[k][i] = S[k][i + 1] * f; S[k][i + 1] *= 1 - f; }
    }
    z += S.dz[i++];
  }
  while (S.n > NMAX) join(S, S.n - 2);
  while (S.n > 3 && z - S.dz[S.n - 1] > depth) { z -= S.dz[S.n - 1]; S.n--; }
  if (z < depth * 0.85) {
    const i = S.n - 1, add = depth - z;
    if (S.n < NMAX) { S.dz[S.n] = add; S.ice[S.n] = 430 * add; S.liq[S.n] = 0; S.T[S.n] = Math.min(0, (S.T[i] + tBottom) / 2); S.mf[S.n] = S.mg[S.n] = 0; S.d[S.n] = 0.5; S.age[S.n] = 30; S.n++; }
    else { S.dz[i] += add; S.ice[i] += 430 * add; }
  }
}

/** Share of sunlight reflected, and where the rest is taken in. Three colours of light, after Crocus. */
const ab = { alb: 0.8, skin: 0, v: 0, b1: 40, b2: 100, w1: 0, w2: 0 };
export function optics(S, P) {
  // the top 2 cm decide, weighted toward the surface
  let w = 0, d = 0, a = 0, r = 0, z = 0;
  for (let i = 0; i < S.n && z < 0.02; i++) { const h = Math.min(S.dz[i], 0.02 - z), q = h * Math.exp(-z / 0.008); w += q; d += S.d[i] * q; a += S.age[i] * q; r += (S.ice[i] / S.dz[i]) * q; z += h; }
  d /= w * 1000; a /= w; r /= w;
  const sd = Math.sqrt(d), dd = Math.min(d, 0.0023);
  const a1 = Math.max(0.6, Math.min(0.92, 0.96 - 1.58 * sd) - Math.min(0.2, (P.dirt ?? 1) * 0.2 * a / 60) - (S.dust ?? 0) * Math.min(1, a / 3));
  const a2 = Math.max(0.3, 0.9 - 15.4 * sd), a3 = Math.max(0.05, 346.3 * dd - 32.31 * Math.sqrt(dd) + 0.88);
  const n1 = 0.71 * (1 - a1), n2 = 0.21 * (1 - a2), n3 = 0.08 * (1 - a3);
  ab.alb = 1 - n1 - n2 - n3; ab.w1 = n1; ab.w2 = n2; ab.skin = n3;
  ab.b1 = Math.max(40, 0.00192 * r / sd); ab.b2 = Math.max(100, 0.01098 * r / sd);
  return ab;
}

const lo = new Float64Array(NMAX + 3), di = new Float64Array(NMAX + 3), up = new Float64Array(NMAX + 3), rh = new Float64Array(NMAX + 3), x = new Float64Array(NMAX + 3), src = new Float64Array(NMAX + 3), kc = new Float64Array(NMAX + 3);

/**
 * One step of `dt` seconds.
 * F: ta (C), q (kg/kg), u (m/s), p (Pa), sw (W/m2 falling on this slope), lw (W/m2 from sky and trees), snow and rain (kg/m2 in this step)
 */
export function step(S, F, P, dt) {
  // ---- new snow and rain
  if (F.snow > 0.004) {
    const rn = Math.max(60, Math.min(250, 109 + 6 * Math.min(0, F.ta) + 26 * Math.sqrt(F.u))), h = F.snow / rn;
    if (S.age[0] > 0.6 || S.dz[0] > 0.02 || S.liq[0] > 0) { if (S.n >= NMAX) join(S, S.n - 2); openAt(S, 0); S.dz[0] = 0; S.ice[0] = 0; S.liq[0] = 0; S.mf[0] = S.mg[0] = 0; S.T[0] = Math.min(0, F.ta); S.d[0] = 0.1; S.age[0] = 0; }
    const m = S.ice[0] + F.snow; S.T[0] = (S.T[0] * S.ice[0] + Math.min(0, F.ta) * F.snow) / m; S.d[0] = (S.d[0] * S.ice[0] + 0.1 * F.snow) / m; S.age[0] *= S.ice[0] / m; S.ice[0] = m; S.dz[0] += h;
  }
  const n = S.n, { dz, ice, liq, T } = S;
  let rainHeat = 0;
  if (F.rain > 0) { liq[0] += F.rain; rainHeat = (F.rain * 4180 * Math.max(0, F.ta)) / dt; }

  // ---- sunlight taken in at each depth
  const o = optics(S, P);
  let z = 0;
  const s1 = F.sw * o.w1, s2 = F.sw * o.w2;
  let skin = F.sw * o.skin + rainHeat, e1 = 1, e2 = 1;
  for (let i = 0; i < n; i++) { z += dz[i]; const f1 = Math.exp(-o.b1 * z), f2 = Math.exp(-o.b2 * z); src[i] = s1 * (e1 - f1) + s2 * (e2 - f2); e1 = f1; e2 = f2; }

  // ---- heat conducted between layers
  for (let i = 0; i < n; i++) { const r = Math.min(700, ice[i] / dz[i]); kc[i] = (2.5e-6 * r * r - 1.23e-4 * r + 0.024) || 0.05; }
  const tb = P.tBottom;
  const rhoA = F.p / (RD * (F.ta + K0));
  const lnU = Math.log(P.zu / P.z0), cn = VK2 / (lnU * (Math.log(P.zt / P.z0) + 2.3));
  const u = Math.max(0.3, F.u);
  let ts = Math.min(0, S.ts), fixed = false, melt = 0, le = 0, sub = 0;
  for (let it = 0; it < 3; it++) {
    // the air: still, cold air resists; moving air does not
    const ri = (G * (F.ta - ts) * P.zu) / ((F.ta + K0) * u * u);
    const f = ri > 0 ? 1 / (1 + 3 * P.stab * ri * Math.sqrt(1 + P.stab * ri)) : 1 - (15 * ri) / (1 + 75 * cn * Math.sqrt((-ri * P.zu) / P.z0));
    const ch = rhoA * cn * f * u, h = Math.max(ch * CP, P.hmin * Math.min(1, rhoA));
    const es = esat(ts), qs = (0.622 * es) / (F.p - 0.378 * es), dq = (qs * 6139) / ((ts + 272.6) ** 2);
    const hl = Math.max(ch, h / CP * 0.6) * LS;
    const tk = ts + K0, r3 = 4 * P.eps * SIGMA * tk * tk * tk;
    // flux(ts) = a + b * ts
    const q0 = P.eps * F.lw - P.eps * SIGMA * tk ** 4 + h * (F.ta - ts) + hl * (F.q - qs) + skin;
    const b = -(r3 + h + hl * dq), a = q0 - b * ts;
    const g1 = (2 * kc[0]) / dz[0];
    // row 0 is the surface itself, rows 1..n the layers
    if (fixed) { di[0] = 1; up[0] = 0; rh[0] = 0; } else { di[0] = b - g1; up[0] = g1; rh[0] = -a; }
    for (let i = 0; i < n; i++) {
      const c = (CI * ice[i] + 4180 * liq[i]) / dt;
      const gu = i === 0 ? g1 : 2 / (dz[i - 1] / kc[i - 1] + dz[i] / kc[i]);
      const gd = i === n - 1 ? (2 * kc[i]) / (dz[i] + 0.2) : 2 / (dz[i] / kc[i] + dz[i + 1] / kc[i + 1]);
      lo[i + 1] = -gu; up[i + 1] = i === n - 1 ? 0 : -gd; di[i + 1] = c + gu + gd; rh[i + 1] = c * T[i] + src[i] + (i === n - 1 ? gd * tb : 0);
    }
    // solve
    for (let i = 1; i <= n; i++) { const m = lo[i] / di[i - 1]; di[i] -= m * up[i - 1]; rh[i] -= m * rh[i - 1]; }
    x[n] = rh[n] / di[n];
    for (let i = n - 1; i >= 0; i--) x[i] = (rh[i] - up[i] * x[i + 1]) / di[i];
    if (!fixed && x[0] > 0) { fixed = true; ts = 0; continue; }
    if (fixed) { const q = a + g1 * (x[1] - 0); melt = Math.max(0, q); le = hl * (F.q - qs); sub = le; if (q < 0) { fixed = false; ts = -0.05; continue; } break; }
    const dts = x[0] - ts; ts = x[0]; le = hl * (F.q - qs) - hl * dq * dts; sub = le;
    if (Math.abs(dts) < 0.4) break;
  }
  S.ts = Math.min(0, ts);
  for (let i = 0; i < n; i++) T[i] = x[i + 1];

  // ---- frost and evaporation change the top layer's weight a little
  ice[0] = Math.max(0.2, ice[0] + (sub / LS) * dt);

  // ---- melting, trickling down, refreezing
  if (melt > 0) { const m = Math.min(ice[0] * 0.9, (melt * dt) / LF); ice[0] -= m; liq[0] += m; S.melt += m; dz[0] = Math.max(0.002, dz[0] * (1 - m / (ice[0] + m))); S.mf[0] *= ice[0] / (ice[0] + m); S.mg[0] *= ice[0] / (ice[0] + m); }
  for (let i = 0; i < n; i++) {
    const c = CI * ice[i];
    if (T[i] > 0) {
      const m = Math.min(ice[i] * 0.9, (T[i] * (c + 4180 * liq[i])) / LF); const was = ice[i];
      ice[i] -= m; liq[i] += m; T[i] = 0; S.melt += i < 3 ? m : 0; S.mf[i] *= ice[i] / was; S.mg[i] *= ice[i] / was; dz[i] = Math.max(0.002, dz[i] * (1 - 0.7 * m / was));
    }
    const hold = P.irr * 1000 * Math.max(0.05 * dz[i], dz[i] - ice[i] / RHOI);
    if (liq[i] > hold) { const x0 = liq[i] - hold; liq[i] = hold; if (i < n - 1) liq[i + 1] += x0; }
    if (T[i] < 0 && liq[i] > 0) {
      const f = Math.min(liq[i], (-T[i] * c) / LF); liq[i] -= f; ice[i] += f; S.mf[i] += f; S.refr += i < 3 ? f : 0; T[i] += (f * LF) / (CI * ice[i]); if (T[i] > 0) T[i] = 0;
    }
  }

  // ---- grains grow, snow settles
  const day = dt / 86400;
  for (let i = 0; i < n; i++) {
    S.age[i] += day;
    const th = (100 * liq[i]) / (ice[i] + liq[i]); if (th > 0.6) S.mg[i] += (ice[i] - S.mg[i]) * Math.min(1, th / 2.5);
    const k = th > 0.05 ? 1.91 * 86400 * (1.28e-8 + 4.22e-10 * th * th * th) : 0.0033 * Math.exp(0.07 * (T[i] + 5));
    const d = S.d[i]; S.d[i] = Math.min(2.2, Math.cbrt(d * d * d + k * day));
    const r = ice[i] / dz[i], goal = th > 0.05 ? 480 : 300;
    if (r < goal) { const tau = th > 0.05 ? 1.2 : 5; const r2 = goal - (goal - r) * Math.exp(-day / tau); dz[i] = ice[i] / r2; }
  }
}

/** What the top `z` metres are like: share of water, temperature, density, share of bonded ice, share of coarse once-wet grains, grain size. */
export function top(S, z = 0.025) {
  let left = z, m = 0, l = 0, t = 0, b = 0, d = 0, h = 0, c = 0;
  for (let i = 0; i < S.n && left > 1e-6; i++) { const f = Math.min(1, left / S.dz[i]); m += S.ice[i] * f; l += S.liq[i] * f; t += S.T[i] * S.ice[i] * f; b += S.mf[i] * f; c += S.mg[i] * f; d += S.d[i] * S.ice[i] * f; h += S.dz[i] * f; left -= S.dz[i] * f; }
  return { wet: l / (m + l), t: t / m, rho: m / h, bond: Math.min(1, b / m), coarse: Math.min(1, c / m), d: d / m };
}
