// From weather and snow to what a skier meets: how likely ice is on every stretch of every run, hour by hour.
import { newState, step, regrid, top, PARAMS } from './snow.js';
import { clearSky } from './sun.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, R = Math.PI / 180;
const KEYS = ['dz', 'ice', 'liq', 'T', 'mf', 'mg', 'd', 'age'];
// The ice scale runs from 0 (nothing but grip) to 1 (solid ice), and means the same thing on every run, every day: it is how hard the
// surface has frozen together, not a chance. The page shows it as 0 to 10. The very top takes repeated soaking and hard freezing, so it
// should be rare. No resort measures this, so where the steps lie is judgment, set so that a list of reference days (test/days.mjs)
// comes out the way an experienced skier would describe them.
export const P0 = { bond: 0.54, bondAt: 0.0625, thick: 0.19, deep: 0.08, coarse: 0.117, polish: 0.284, dense: 0.064, keep: 0.37, wear: 0.82, made: 0.055, madeWarm: 0.055, worn: 0.133, wornFlat: 0.002, push: 0.06, pushSteep: 0.4, cover: 0.3, firm: 0.105, setIn: 7 };
export const CLASS = ['powder', 'soft', 'firm', 'icy', 'slush'];

/** A groomer's tiller mixes the top 10 cm, breaks its crusts and packs it. The coarse grains a thaw left behind stay coarse. */
export function groom(S, depth = 0.1) {
  let z = 0, m = 0, l = 0, t = 0, b = 0, c = 0, d = 0, a = 0, k = 0;
  while (k < S.n && z < depth) { z += S.dz[k]; m += S.ice[k]; l += S.liq[k]; t += S.T[k] * S.ice[k]; b += S.mf[k]; c += S.mg[k]; d += S.d[k] * S.ice[k]; a += S.age[k] * S.ice[k]; k++; }
  if (!k) return;
  const w = l / (m + l), rho = Math.max(m / z, w > 0.01 ? 500 : 440), keep = P0.keep + 0.35 * smooth(0.004, 0.03, w);
  for (let i = 0; i < k; i++) { const f = S.ice[i] / m; S.liq[i] = l * f; S.T[i] = t / m; S.mf[i] = b * f * keep; S.mg[i] = c * f * P0.wear; S.d[i] = Math.min(d / m, 0.9); S.age[i] = a / m; S.dz[i] = S.ice[i] / rho; }
}

/** Skis push a little snow downhill, more where it is steep; bonded snow gives way far more slowly. */
export function scrape(S, kg) {
  while (kg > 0 && S.n > 3) {
    const hard = Math.min(1, S.mf[0] / S.ice[0]), ease = 1 - 0.93 * smooth(0.03, 0.2, hard), take = Math.min(S.ice[0], kg * ease);
    if (take < S.ice[0] - 0.4) { const f = 1 - take / S.ice[0]; for (const q of ['ice', 'liq', 'mf', 'mg', 'dz']) S[q][0] *= f; return; }
    kg -= S.ice[0] / Math.max(0.05, ease); const s = S.T[0]; S.n--; for (const q of KEYS) S[q].copyWithin(0, 1, S.n + 1); S.T[0] = Math.min(S.T[0], (S.T[0] + s) / 2);
  }
}

/** Machine-made snow: small frozen droplets that pack hard, harder still when it is barely cold enough to make it. */
export function makeSnow(S, kg, t) {
  const m = S.ice[0] + kg; S.mf[0] += kg * (P0.made + P0.madeWarm * smooth(-8, -2, t)); S.mg[0] += kg * 0.35; S.T[0] = (S.T[0] * S.ice[0] + Math.min(-1, t) * kg) / m; S.d[0] = (S.d[0] * S.ice[0] + 0.35 * kg) / m; S.age[0] *= S.ice[0] / m; S.dz[0] += kg / 460; S.ice[0] = m;
}

const F = {};
/** How deep the snow is soaked, in centimetres. Every layer counts for as much of itself as the water it could hold; real snow holds about half
 *  as much again as these layers do (Coleou and Lesaffre 1998), so the same water reaches less deep. */
function soaked(S) { let z = 0, d = 0; for (let k = 0; k < S.n && z < 0.45; k++) { const h = Math.min(S.dz[k], 0.45 - z); d += h * Math.min(1, S.liq[k] / (S.ice[k] + S.liq[k]) / 0.042); z += h; } return 65 * d; }
/** How deep the snow has gone to mush, in centimetres. Old snow deep down can stay wet for weeks and still hold a skier up; what gives way is the snow that has
 *  melted since it last froze. An hour of weak sun makes half an inch, a warm afternoon two to four, and only days of heat without a night's frost make a foot. */
const mushy = (S, water) => Math.min(soaked(S), 1.95 * water ** 0.655);
/** Slush from 0 to 1 by the depth of the mush: half an inch is 0.15, an inch and a half 0.35, four inches 0.6. The top is for snow nobody wants to ski: 0.8 takes eight
 *  inches, which came up in fewer than one in a hundred open hours of last winter, a very warm one, and nearly all of those in its March heat wave. */
export const slushOf = (cm) => 1 - Math.exp(-((cm / 11.2) ** 0.82));

/**
 * Runs one stretch through the weather. `care(i)` says what people do to it at hour i: {groom, make, ski} .
 * `start` picks up from a saved state and `saveAt` hands one back, so a refresh only has to redo the last days.
 */
export function simulate(Z, wx, care, { from = 0, to = wx.n, keep = 0, start = null, saveAt = -1 } = {}) {
  const P = PARAMS, east = clamp((Z.x - 3300) / 1800, 0, 1), open = smooth(4, 45, Z.o) * smooth(0.8, 0.97, Z.v), S = start?.S ?? newState({ t: -4 });
  const cs = Math.cos(Z.s * R), ss = Math.sin(Z.s * R), n = to - keep, out = { ice: new Float32Array(n), cls: new Uint8Array(n), ts: new Float32Array(n), wet: new Float32Array(n), slush: new Float32Array(n), fresh: new Float32Array(n), bond: new Float32Array(n), thaw: new Uint8Array(n), made: new Uint8Array(n), sun: new Float32Array(n), saved: null };
  S.dust = 0.115 * smooth(2600, 2230, Z.z);   /* seen by satellite: below about 8,400 ft the runs are darker than clean snow of the same age */
  const near = wx.reach?.(Z.x, Z.y ?? 2700, Z.z); let { fresh = 0, since = 999, thaw = 255, made = 255, worn = 0, mush = 0, set = 40 } = start ?? {};   // new snow still on top (kg/m2); hours since snowfall, thaw, snowmaking; how polished skis have left it; water melted or rained into it since it last froze (kg/m2); hours the packed snow has rested, counted at -5 C
  for (let i = from; i < to; i++) {
    wx.spot(Z.z, east, open, F, i, near);
    // ---- sunshine on this slope, behind this skyline and these trees
    const s = wx.sun[i]; let sw = 0, sunny = 0;
    if (s.el > 0) {
      const g0 = clearSky(s, Z.z) * wx.k[i], fd = 1 - 0.87 * smooth(0.2, 1.02, wx.k[i]), se = Math.sin(s.el * R), dn = Math.min(1080, (g0 * (1 - fd)) / Math.max(0.05, se));
      const inc = se * cs + Math.cos(s.el * R) * ss * Math.cos((s.az - Z.a) * R), b = s.az / 10, j = Math.floor(b) % 36, f = b - Math.floor(b), tg = Z.g[j] * (1 - f) + Z.g[(j + 1) % 36] * f, tt = Z.t[j] * (1 - f) + Z.t[(j + 1) % 36] * f;
      const lit = smooth(tg - 0.4, tg + 0.6, s.el) * (tt > tg + 0.7 ? 0.13 + 0.87 * smooth(tt - 1, tt + 1, s.el) : 1);
      sunny = lit * smooth(0.02, 0.14, inc) * smooth(0.3, 0.75, wx.k[i]);
      sw = Math.max(0, dn * inc) * lit + g0 * fd * (0.8 * Z.v + 0.2 * lit) + 0.6 * g0 * (1 - Z.v);
    }
    F.sw = sw; F.lw = Z.v * F.sky + (1 - Z.v) * F.trees;
    const sn = F.snow, rn = F.rain, m0 = S.melt; F.snow = sn / 2; F.rain = rn / 2;
    step(S, F, P, 1800); step(S, F, P, 1800);
    // ---- people
    const c = care(i); fresh += sn; if (sn > 0.3) since = 0; else since++;
    if (c.make && F.ta < -1) { makeSnow(S, c.make, F.ta); made = 0; } else made = Math.min(255, made + 1);
    worn *= Math.exp(-sn / 5); if (c.groom) { groom(S); fresh *= 0.15; worn *= 0.15; }
    if (c.ski) { const w = c.ski * (P0.push + P0.pushSteep * clamp(Z.st - 0.18, 0, 0.45)); scrape(S, w); fresh *= Math.exp(-0.16 * c.ski); worn += (1 - worn) * c.ski * (P0.wornFlat + P0.worn * Math.min(0.55, Z.st) ** 2); if (c.pack) for (let q = 0; q < S.n && q < 4; q++) { const r = S.ice[q] / S.dz[q]; if (r < 430) S.dz[q] = S.ice[q] / (430 - (430 - r) * Math.exp(-0.18 * c.ski)); } }
    const t0 = top(S, 0.025);
    // packed snow sets as it rests: its grains bond without any thaw, about twice as fast for every eight degrees warmer. A groomer breaks the bonds, and new snow buries them
    set = (c.groom ? 0 : set * Math.exp(-sn / 5 - (c.make && F.ta < -1 ? c.make / 6 : 0))) + Math.exp(6014 * (1 / 268.15 - 1 / (273.15 + Math.min(0, t0.t)))); if (set > 200) set = 200;
    // wind strips new snow off open ground once it can lift it: 8 m/s when it is cold, more the nearer to freezing (Li and Pomeroy 1997), and wet snow stays put
    if (open > 0.2 && fresh > 1) { const c0 = Math.min(0, F.ta), w = 0.5 * open * (F.u - 9.43 - 0.18 * c0 - 0.0033 * c0 * c0 - 5 * smooth(0.001, 0.01, t0.wet)); if (w > 0) { scrape(S, w); fresh = Math.max(0, fresh - w); } }
    fresh *= 1 - 0.14 * smooth(0.004, 0.05, t0.wet); mush = (mush + S.melt - m0 + rn) * (t0.wet < 0.005 ? 0.72 : 0.985) * (c.groom ? 0.4 : 1); S.melt *= 0.8;   /* once its top has frozen, or a groomer has packed it, snow carries a skier again */
    thaw = t0.wet > 0.008 ? 0 : Math.min(255, thaw + 1);
    regrid(S, P.depth, P.tBottom);
    if (i === saveAt) out.saved = pack(S, fresh, since, thaw, made, worn, mush, set);
    if (i < keep) continue;
    // ---- what it is like under the skis
    const o = i - keep, a = top(S, 0.03), under = top(S, 0.09), soft = smooth(0.006, 0.022, a.wet), cold = 1 - smooth(-1.6, -0.25, a.t), cover = fresh / 14;
    // a few percent of refrozen water already weld loose grains into a crust; much more of it, freeze after freeze, makes boilerplate
    const glue = 1 - Math.exp(-(0.85 * a.bond + 0.15 * under.bond) / P0.bondAt), rest = (1 - glue) ** 3 * (1 - Math.exp(-set / P0.setIn)) * smooth(340, 470, a.rho);   /* a refrozen crust is far harder than anything rest can do, so the two do not add up */
    const hard = P0.bond * glue + P0.firm * rest + P0.thick * smooth(0.02, 0.1, under.bond) + P0.deep * smooth(0.12, 0.45, a.bond) + P0.coarse * a.coarse + P0.dense * smooth(430, 620, a.rho) + P0.polish * worn;
    const cure = 0.94 + 0.12 * smooth(-2, -15, a.t);   /* frozen snow gets harder as it gets colder: ice roughly doubles in hardness from just below freezing to the cold of a January night. On a scale that runs in steps, that is half a step either way */
    const raw = Math.max(0, hard * (0.35 + 0.65 * cold) * cure - P0.cover * Math.min(1, cover)), p = (raw < 0.78 ? raw : 0.78 + 0.22 * (1 - Math.exp(-(raw - 0.78) / 0.42))) * (1 - 0.95 * soft);   /* the last steps are the hardest to reach */
    const slush = slushOf(mushy(S, mush)) * smooth(0.004, 0.016, a.wet);   /* once the top has frozen over it is a crust, not slush */
    out.ice[o] = p; out.slush[o] = slush; out.ts[o] = S.ts; out.wet[o] = a.wet; out.fresh[o] = fresh; out.bond[o] = a.bond; out.thaw[o] = thaw; out.made[o] = made; out.sun[o] = sunny;
    out.cls[o] = p >= 0.55 ? 3 : slush >= 0.25 ? 4 : soft > 0.5 ? 1 : fresh > 8 ? 0 : p > 0.17 ? 2 : 1;
  }
  return out;
}

// ---- saved states: every number of every layer, as one flat list
const LAYERS = 16;
const HEAD = 10;
export const STATE = HEAD + KEYS.length * LAYERS;
function pack(S, ...now) { const o = new Float32Array(STATE); o.set([S.n, S.ts, S.melt, ...now]); KEYS.forEach((k, j) => o.set(S[k].subarray(0, LAYERS), HEAD + j * LAYERS)); return o; }
export function unpack(o) { const S = newState(); S.n = o[0]; S.ts = o[1]; S.melt = o[2]; KEYS.forEach((k, j) => S[k].set(o.subarray(HEAD + j * LAYERS, HEAD + (j + 1) * LAYERS))); return { S, fresh: o[3], since: o[4], thaw: o[5], made: o[6], worn: o[7], mush: o[8], set: o[9] }; }
