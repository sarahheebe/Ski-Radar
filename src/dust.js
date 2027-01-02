// The loading picture. Powder from all over the page streams in on the wind and builds a steep, snowy peak from its foot to its summit; then the sun (or the moon)
// reaches the summit and runs down the slopes. When the page is ready the wind takes the mountain away again, and the mist in front of the real one thins like vapor.
// It runs in a helper of its own, so it stays smooth while the page is busy, and it follows the real progress of loading: when everything is there, so is the mountain.
import { heights, COLS, ROWS, CELL, LEFT, BACK } from './peak.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TOP = 1.033, N = COLS * ROWS, WIDE = COLS * CELL, DEEP = ROWS * CELL;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** Where the light comes from: low, from the left, and a little from the viewer's side. */
const SUN = ((a, e) => [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)])(-58 * Math.PI / 180, 27 * Math.PI / 180);

/** The looks by day and by night. `sky` runs from the top of the page to its foot and is also in the page's own style sheet (.wait), so that nothing jumps when this starts. */
export const LOOK = {
  light: { sky: ['#4672bf', '#7aa0dc', '#b1cbef', '#cfdff5'], ambient: [0.47, 0.63, 0.93], sun: [1.0, 0.95, 0.88], first: [1.3, 0.74, 0.44], rock: [0.3, 0.38, 0.58], snow: [0.97, 0.985, 1.0], dust: [1.0, 1.0, 1.0], deep: [0.30, 0.45, 0.78], glow: [1.0, 0.90, 0.74, 0.62], stars: 0, shine: 0 },
  dark: { sky: ['#080e1c', '#0d1830', '#172a4f', '#1d345f'], ambient: [0.17, 0.26, 0.50], sun: [0.70, 0.84, 1.12], first: [0.95, 0.92, 1.05], rock: [0.13, 0.18, 0.32], snow: [0.90, 0.95, 1.0], dust: [0.84, 0.91, 1.0], deep: [0.30, 0.43, 0.76], glow: [0.44, 0.58, 0.98, 0.42], stars: 1, shine: 0.55 },
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** Slopes, and then, a few rows at a time so that no picture waits for it, the shadows and how open the sky is. */
function relief() {
  const z = heights(), n = new Float32Array(N * 4), at = (x, y) => z[clamp(y, 0, ROWS - 1) * COLS + clamp(x, 0, COLS - 1)];
  for (let y = 0, i = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++, i++) { const a = (at(x - 1, y) - at(x + 1, y)) / (2 * CELL), b = (at(x, y - 1) - at(x, y + 1)) / (2 * CELL), l = Math.hypot(a, b, 1); n[4 * i] = a / l; n[4 * i + 1] = b / l; n[4 * i + 2] = 1 / l; n[4 * i + 3] = z[i]; }
  const b = new Uint8Array(N * 4); let row = 0; const flat = Math.hypot(SUN[0], SUN[1]), ux = SUN[0] / flat, uy = SUN[1] / flat, rise = SUN[2] / flat, dirs = Array.from({ length: 10 }, (_, k) => [Math.cos(k * TAU / 10), Math.sin(k * TAU / 10)]), reach = [1.4, 3, 5.5, 9, 14, 21, 31];
  return { z, n, b, more(ms) {
    const t = performance.now(); while (row < ROWS && performance.now() - t < ms) { const y = row++; for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x, h = z[i] + 0.002; if (h < 0.02) { b[4 * i] = b[4 * i + 1] = 255; continue; } let s = 1;
      for (let d = 1.2; d < 190 && s > 0; d += 1 + d * 0.035) { const px = x + ux * d, py = y + uy * d; if (px < 0 || py < 0 || px >= COLS - 1 || py >= ROWS - 1 || h + rise * d * CELL > TOP) break; const q = px | 0, r = py | 0, u = px - q, v = py - r, j = r * COLS + q, g = (z[j] * (1 - u) + z[j + 1] * u) * (1 - v) + (z[j + COLS] * (1 - u) + z[j + COLS + 1] * u) * v; s = Math.min(s, 0.5 + ((h + rise * d * CELL - g) / (d * CELL)) * 8); }
      let o = 0; for (const [cx, cy] of dirs) { let m = 0; for (const d of reach) { const px = (x + cx * d + 0.5) | 0, py = (y + cy * d + 0.5) | 0; if (px < 0 || py < 0 || px >= COLS || py >= ROWS) break; m = Math.max(m, (z[py * COLS + px] - h) / (d * CELL)); } o += 1 - m / Math.sqrt(1 + m * m); }
      b[4 * i] = 255 * clamp(s, 0, 1); b[4 * i + 1] = 255 * o / 10; } } return row >= ROWS; } };
}

/** From the mountain to the page: a long lens from a little above the middle, so that the peak stands tall. On a page that is taller than it is wide the peak is taller, too. */
function lens(w, h, yaw, push) {
  const size = Math.min(h * 0.47, w * 0.27 + 96), tall = clamp(h / w * 0.64, 1, 1.42), D = 4.3, tz = 0.47 * tall, cz = tz + 0.48, ty = 0.1, sy = Math.sin(yaw), cy = Math.cos(yaw), f = 2 * size * push * D, l = Math.hypot(D, cz - tz), ax = [cy, -sy, 0], fw = [-sy * D / l, -cy * D / l, (tz - cz) / l], up = [-sy * (cz - tz) / l, -cy * (cz - tz) / l, D / l];
  const c = [sy * D, cy * D + ty, cz], dot = (a) => -(a[0] * c[0] + a[1] * c[1] + a[2] * c[2]), n0 = 2, n1 = 8, a = (n1 + n0) / (n1 - n0), b = (-2 * n1 * n0) / (n1 - n0), fx = f / w, fy = f / h, oy = h > w ? -0.06 : -0.045, zc = dot(fw), col = (i, q) => [ax[i] * fx * q, (up[i] * fy + oy * fw[i]) * q, a * fw[i] * q, fw[i] * q];
  return new Float32Array([...col(0, 1), ...col(1, 1), ...col(2, tall), dot(ax) * fx, dot(up) * fy + oy * zc, a * zc + b, zc]);
}

/** A tile of soft noise that repeats, four kinds in one. */
function noiseTile(S) {
  const o = new Uint8Array(S * S * 4), v = new Float32Array(S * S);
  for (let c = 0; c < 4; c++) { v.fill(0); let k = 0.5; for (let f = 4; f <= (c === 3 ? 8 : S / 4); f *= 2) { const g = Float32Array.from({ length: f * f }, rnd), c0 = S / f; for (let y = 0; y < S; y++) { const fy = y / c0, j = fy | 0, b = fy - j, w = b * b * (3 - 2 * b), r0 = j * f, r1 = ((j + 1) % f) * f; for (let x = 0; x < S; x++) { const fx = x / c0, i = fx | 0, a = fx - i, u = a * a * (3 - 2 * a), i1 = (i + 1) % f; v[y * S + x] += k * ((g[r0 + i] * (1 - u) + g[r0 + i1] * u) * (1 - w) + (g[r1 + i] * (1 - u) + g[r1 + i1] * u) * w); } } k *= c === 3 ? 0.3 : 0.52; }
    let lo = 9, hi = -9; for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < v.length; i++) o[4 * i + c] = 255 * (v[i] - lo) / (hi - lo); }
  return o;
}

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec4 uR, uC, uG, uW; uniform vec3 uS[4], uSun, uFirst, uAmb, uRock, uSnow, uDust, uDeep, uL; uniform sampler2D uZ, uN, uB; uniform mat4 uM;
float ss(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
vec3 sky(vec2 f) { vec3 c = f.y < .34 ? mix(uS[0], uS[1], f.y / .34) : f.y < .66 ? mix(uS[1], uS[2], (f.y - .34) / .32) : mix(uS[2], uS[3], (f.y - .66) / .34); vec2 d = (f - vec2(.20, .24)) * vec2(uR.x / uR.y, 1.); float l = dot(d, d), g = uG.a * uR.w; c = 1. - (1. - c) * (1. - uG.rgb * g * (.50 * exp(-l * 3.6) + .34 * exp(-l * 22.))); return 1. - (1. - c) * (1. - mix(uG.rgb, vec3(1.), .55) * min(1., g * 1.5 * exp(-l * 260.))); }
/* how much of the sheet of mist is left at the end: it thins from the middle outward */
float sheet(vec2 f) { if (uC.z <= 0.) return 1.; float e = uC.z, t = uC.x; vec2 p = f * vec2(uR.x / uR.y, 1.) * .7, d = (f - .5) * vec2(1., .9); float n = .6 * texture(uZ, p + vec2(-t * .012, t * .008)).r + .4 * texture(uZ, p * 2.3 + vec2(-t * .03, .3)).g; return ss(0., 1., (n + 1.1 * dot(d, d) + .55 - 2.05 * e) / .5); }
/* when a spot of the mountain is built, and when the wind takes it */
float born(float h, float n) { return .42 + .40 * h + .11 * n; }
float gone(vec3 p, float n) { return .34 * (p.x + 1.1) / 2.2 + .30 * n + .22 * (1. - p.z / 1.033) - .04; }
vec2 face(vec3 p) { return vec2(p.x * .9 + p.y * .55, p.z * .9 - p.y * .45); }
vec3 shade(vec3 n, vec2 b, float h, float a, float c, out float snow, out float lit) {
  float P = uC.y, steep = 1. - n.z, held = ss(.55, .98, P); snow = ss(.66, .52, steep + .12 * a + .05 * c - .16 * ss(.45, .95, h) + .16 * (1. - held) * (1.1 - h));
  float at = mix(1.14, -.75, uR.w), q = h + .07 * a; lit = ss(at - .05, at + .09, q); vec3 sun = mix(uFirst, uSun, ss(.05, .62, q - at));
  float l = max(dot(n, uL), 0.) * b.x; vec3 alb = mix(uRock, uSnow, snow), v = alb * (uAmb * (.25 + .75 * (.5 + .5 * n.z) * b.y) + sun * l * lit * 1.15);
  return (1. - exp(-v * 1.45)) / .859; }
`, FULL = `${COMMON}out vec2 vF; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vF = vec2(.5 + .5 * p.x, .5 - .5 * p.y); gl_Position = vec4(p, .9999, 1.); }`,
SKY = `${COMMON}in vec2 vF; out vec4 o; void main() { float a = sheet(vF), g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; vec3 c = sky(vF); if (uW.y > 0. && vF.y < .62) { vec2 u = vF * uR.xy / uR.z / 30., i = floor(u); vec3 r = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5453); vec2 d = (u - i - .15 - .7 * r.xy) * 30.; c += uW.y * step(.80, r.z) * (.35 + .65 * fract(r.z * 37.)) * exp(-dot(d, d) * (1.4 + 2. * r.x)) * (1. - vF.y / .62) * ss(0., 1.2, uC.x) * (.75 + .25 * sin(uC.x * (1. + 2. * r.y) + r.x * 40.)); } o = vec4(c * a + g / 255. * a, a); }`,
LAND = `${COMMON}out vec3 vP; out vec2 vU; void main() { ivec2 q = ivec2(gl_VertexID % ${COLS}, gl_VertexID / ${COLS}); vU = (vec2(q) + .5) / vec2(${COLS}., ${ROWS}.); float h = texelFetch(uN, q, 0).a; vP = vec3(${LEFT.toFixed(6)} + vU.x * ${WIDE.toFixed(6)}, ${BACK.toFixed(6)} + vU.y * ${DEEP.toFixed(6)}, h); gl_Position = uM * vec4(vP, 1.); }`,
ROCK = `${COMMON}in vec3 vP; in vec2 vU; out vec4 o;
void main() {
  vec4 N = texture(uN, vU); vec3 n = normalize(N.xyz); vec2 b = texture(uB, vU).rg, q = face(vP), f = vec2(gl_FragCoord.x / uR.x, 1. - gl_FragCoord.y / uR.y); float h = vP.z / 1.033, T = uC.x;
  vec4 z1 = texture(uZ, q * 1.7), z2 = texture(uZ, q * 5.3 + .37); float a = (z1.r + z2.r - 1.) * 1.2, c = (texture(uZ, q * 13. + .11).g - .5) * 2.4, snow, lit;
  vec2 d1 = vec2(texture(uZ, q * 9. + vec2(.006, 0.)).r - texture(uZ, q * 9. - vec2(.006, 0.)).r, texture(uZ, q * 9. + vec2(0., .006)).r - texture(uZ, q * 9. - vec2(0., .006)).r); n = normalize(n + vec3(-d1.x, 0., -d1.y) * .55);
  vec3 v = shade(n, b, h, a, c, snow, lit);
  float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy / max(1., uR.z * .75)), vec2(.06711056, .00583715))));
  float s = ss(0., .09, uC.y - born(h, z1.b) - .05 * grain); if (uC.z > 0.) { float g = gone(vP, z1.b) + .07 * grain; s *= 1. - ss(g, g + .11, uC.z * 1.12); }
  float fog = texture(uZ, vec2(vP.x * .33 - T * .010, vP.z * .8 + vP.y * .22 + T * .004)).b - .5, m = ss(-.02, .36, vP.z + .30 * fog) * ss(.02, .15, vP.z) * s; if (m < .004) discard;
  float left = sheet(f); vec3 bg = sky(f) * left; o = vec4(min(v, 1.) * m + bg * (1. - m), m + left * (1. - m)); }`,
GRAIN = `${COMMON}layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aB; uniform int uKind; uniform vec4 uO; out vec2 vQ; flat out vec3 vG; flat out vec4 vC;
vec2 curl(vec2 p) { const float e = .025; return vec2(textureLod(uZ, p + vec2(0., e), 0.).a - textureLod(uZ, p - vec2(0., e), 0.).a, textureLod(uZ, p - vec2(e, 0.), 0.).a - textureLod(uZ, p + vec2(e, 0.), 0.).a) * 3.; }
vec3 world(vec2 u, out vec3 n) { vec4 k = textureLod(uN, u, 0.); n = k.xyz; return vec3(${LEFT.toFixed(6)} + u.x * ${WIDE.toFixed(6)}, ${BACK.toFixed(6)} + u.y * ${DEEP.toFixed(6)}, k.w); }
/* where a grain is at build P and time T: on the page, in front or behind, and how far along it is. The wind carries it from its spot on the page once around the peak and into its place */
vec4 place(float P, float T, float E, out float blown, out float side) {
  blown = 0.; side = 0.; vec3 n, w = world(aA.xy, n); float h = w.z / 1.033, zb = textureLod(uZ, face(w) * 1.7, 0.).b; w += n * .004;
  if (E > 0.) { float g = gone(w, zb) + .07 * aB.x; blown = clamp((E * 1.12 - g) / (.42 + .3 * aB.y), 0., 1.); vec2 c = curl(vec2(w.x * .30 - T * .02, w.z * .30 + aB.z * .05)); w += vec3(1.25, .25, .34) * blown * blown * (.45 + .9 * aB.z) + vec3(c.x, 0., c.y) * .55 * blown; }
  float D = born(h, zb) - .36 + .11 * (aB.x - .5) + .06 * (textureLod(uZ, aA.zw * .8, 0.).a - .5), e = clamp((P - D) / (.33 + .05 * aB.y), 0., 1.), o = 1. - ss(0., 1., e);
  float th = -2.7 * o * (.85 + .3 * aB.y) + .30 * T * o * (1. - o) * 3., co = cos(th), si = sin(th), far = 1. + 1.15 * o; vec2 q = w.xy - vec2(0., .1); w.xy = vec2(0., .1) + vec2(q.x * co + q.y * si, q.y * co - q.x * si) * far; w.z += o * (.10 + .42 * aB.z) * (1.1 - h);
  side = clamp(.5 - .42 * w.x + .25 * (w.y - .1), 0., 1.);
  vec4 k = uM * vec4(w, 1.); vec2 F = (k.xy / k.w * .5 + .5) * uR.xy;
  vec2 S = (aA.zw * 1.16 - .08) * uR.xy; S += uR.y * vec2(.030 * sin(T * .42 + aA.w * 5.), .018 * cos(T * .36 + aA.z * 6.)); S += uR.y * .10 * curl(aA.zw * vec2(uR.x / uR.y, 1.) * .40 + vec2(T * .010, 0.)); S.x += uR.y * .05 * ss(0., .4, 1. - o);
  float m = ss(.30, 1., o); vec2 p = mix(F, S, m); if (o > 0. && o < 1.) p += uR.y * .16 * o * (1. - o) * curl(p / uR.y * .38 + vec2(-T * .02, T * .012));
  return vec4(p, mix(mix(k.z / k.w - .0006, -.7, ss(.35, .6, o)), -.7, ss(0., .15, blown)), e); }
void main() {
  float T = uC.x, P = uC.y, E = uC.z, px = uR.z, r, a, blown, was, side, s0, shine = 0.; vec2 A, B; float z = -.7; vec3 col;
  if (uKind == 0) {
    vec4 p = place(P, T, E, blown, side), q = place(P - uC.w * .010, T - .010, E - uO.z * .010, was, s0); A = p.xy; B = q.xy; z = p.z; float e = p.w, done = ss(.9, 1., e);
    vec3 n, w = world(aA.xy, n); vec2 b = textureLod(uB, aA.xy, 0.).rg; float h = w.z / 1.033, s1, l1; vec4 z1 = textureLod(uZ, face(w) * 1.7, 0.); vec3 v = shade(n, b, h, (z1.r - .5) * 2., aB.y - .5, s1, l1); float solid = ss(.02, .14, P - born(h, z1.b));
    float fly = ss(.0, .25, e); col = mix(mix(uDust, mix(uDeep, uDust, clamp(side * 1.25 + .35 * aB.w - .1, 0., 1.)), fly), v * (.92 + .22 * aB.z), done); float big = aB.y * aB.y * aB.y * aB.y; r = mix(.55 + .9 * big, .95, done); a = mix(.30 + .55 * aB.z, .95, done) * ss(0., .7, T + aB.x * .4); shine = (1. - done) * uW.x;
    float m = ss(-.02, .30, w.z); a *= mix(1., m, done); float glint = pow(max(0., sin(T * (1.2 + 2.6 * aB.x) + aB.w * 40.)), 18.); a *= mix(1., s1 * l1 * b.x * (.10 + .9 * glint * step(.7, aB.z)), solid * (1. - ss(0., .02, blown))); col = mix(col, vec3(1.), solid * glint * s1 * l1);
    if (E > 0.) { a = mix(a, .8 * (1. - ss(.25, 1., blown)), ss(0., .03, blown)); col = mix(col, uDust, ss(0., .25, blown) * .7); r = mix(r, 1. + 1.1 * aB.y, blown); }
  } else if (uKind == 1) { /* snow falls on it */
    float far = step(aB.z, .5), v = (.045 + .035 * aB.y) * (1. - .45 * far), q = fract(aA.y + T * v); vec2 f = vec2(fract(aA.x + T * .012 * (1. + aB.y) + .012 * sin(T * .7 + aB.w * 6.3)) * 1.08 - .04, 1.04 - q * 1.08); A = f * uR.xy; B = A + vec2(-.25, 1.) * uR.y * v * .012; z = far > .5 ? .9990 : -.7; r = mix(1.1 + 1.5 * aB.w * aB.w * aB.w, .75, far); col = uDust; a = mix(.85, .55, far) * ss(1.02, .86, f.y) * ss(.02, .30, f.y) * ss(aB.w * .5 + .35, aB.w * .5 + .55, P + .1) * (1. - ss(.05, .5, E));
  } else if (uKind == 2) { /* the wind blows a banner of powder off the crest */
    vec3 n, w = world(aA.xy, n); float q = fract(aB.x + T * (.16 + .12 * aB.y)), q0 = max(0., q - .006); vec2 c = curl(vec2(w.x * .5 + q * .35 - T * .05, w.z * .5 + aB.z * .25)); vec3 go = vec3(.52, .05, .10 + .12 * aB.z) * (.35 + aA.z), w1 = w + go * q + vec3(c.x, 0., c.y) * .16 * q + vec3(0., 0., .004), w0 = w + go * q0 + vec3(c.x, 0., c.y) * .16 * q0 + vec3(0., 0., .004);
    vec4 k = uM * vec4(w1, 1.), k0 = uM * vec4(w0, 1.); A = (k.xy / k.w * .5 + .5) * uR.xy; B = (k0.xy / k0.w * .5 + .5) * uR.xy; z = k.z / k.w - .0004; r = .7 + 1.5 * q + .6 * aB.w; col = mix(uDust, uSun, .3); a = .42 * ss(0., .08, q) * pow(1. - q, 1.6) * ss(.1, .7, uR.w) * (1. - ss(0., .25, E)) * (.3 + .7 * aA.w);
  } else { /* and a little of it drifts past close to the eye */
    vec2 s = fract(aA.zw + vec2(T * (.010 + .022 * aB.x), T * (.004 + .008 * aB.y))) * 1.16 - .08; A = s * uR.xy; A.y = uR.y - A.y; B = A; r = mix(1.2, 9., aB.z * aB.z * aB.z * aB.z) ; col = uDust; a = mix(.5, .10, ss(1.5, 7., r)) * ss(0., 1., T) * (1. - .45 * ss(.7, 1., P)) * (1. - ss(.1, .7, E)); }
  vec2 d = A - B; float L = length(d), m = min(L, 90. * px); vec2 u = L > .01 ? d / L : vec2(1., 0.), c = A - u * m * .5; r *= px; float w = r * 1.9 + 1., l = m * .5 + w; vec2 k = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vQ = k * vec2(l, w); vG = vec3(m * .5, r, 0.); a *= pow(2. * r / (2. * r + m), .62); vC = vec4(min(col, 1.) * a, a * (1. - shine));
  vec2 g = c + u * vQ.x + vec2(-u.y, u.x) * vQ.y; gl_Position = a < .004 ? vec4(2., 2., 2., 1.) : vec4(g / uR.xy * 2. - 1., z, 1.); }`,
DOT = `${COMMON}in vec2 vQ; flat in vec3 vG; flat in vec4 vC; out vec4 o; void main() { float d = length(vec2(max(abs(vQ.x) - vG.x, 0.), vQ.y)) / vG.y; o = vC * exp(-d * d * 1.5) * step(d, 1.9); }`;

/** `w` and `h` are the whole page in its own pixels, `k` how many real ones each has. */
function scene(canvas, { w, h, k: fine, dark, still, slowly }) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !slowly }); if (!gl) return null;
  let k, W, H, part = 1, sharp = 1; const size = (a, b) => { w = a; h = b; k = Math.min(fine, Math.sqrt(2.8e6 / (w * h))) * sharp; canvas.width = W = Math.round(w * k); canvas.height = H = Math.round(h * k); gl.viewport(0, 0, W, H); }; size(w, h);
  const look = LOOK[dark ? 'dark' : 'light'], small = w < 700, R = relief();
  const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); } gl.linkProgram(p); return p; }, P0 = [make(FULL, SKY), make(LAND, ROCK), make(GRAIN, DOT)];
  for (const p of P0) if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' '));
  const U = P0.map((p) => new Proxy({}, { get: (o, n) => (n in o ? o[n] : (o[n] = gl.getUniformLocation(p, n))) }));
  const tex = (unit, iw, ih, inner, fmt, type, data, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, iw, ih, 0, fmt, type, data); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, wrap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); if (wrap) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  tex(0, 128, 128, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, noiseTile(128), true); tex(1, COLS, ROWS, gl.RGBA16F, gl.RGBA, gl.FLOAT, R.n); const soft = tex(2, COLS, ROWS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, R.b.fill(255));
  // the land: one grid, without the cells that lie under the mist
  const ix = new Uint16Array((COLS - 1) * (ROWS - 1) * 6); let ni = 0; for (let y = 0; y < ROWS - 1; y++) for (let x = 0; x < COLS - 1; x++) { const i = y * COLS + x; if (Math.max(R.z[i], R.z[i + 1], R.z[i + COLS], R.z[i + COLS + 1]) < 0.02) continue; ix[ni++] = i; ix[ni++] = i + COLS; ix[ni++] = i + 1; ix[ni++] = i + 1; ix[ni++] = i + COLS; ix[ni++] = i + COLS + 1; }
  const land = gl.createVertexArray(); gl.bindVertexArray(land); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix.subarray(0, ni), gl.STATIC_DRAW);
  // the grains: a place on the side of the mountain that is seen, and a place on the page to come from. Both are put in order around the middle, so that the streams do not cross
  const many = still ? 0 : Math.round((small ? 34e3 : 74e3) * clamp((w * h) / (small ? 330e3 : 1.3e6), 0.7, 1.5)), to = new Float32Array(many * 2), from = new Float32Array(many * 2), A1 = new Float32Array(many), A2 = new Float32Array(many), mid = [0.5, 0.53];
  for (let i = 0; i < many;) { const x = rnd() * COLS, y = rnd() * ROWS, j = (y | 0) * COLS + (x | 0), z = R.z[j], nx = R.n[4 * j], ny = R.n[4 * j + 1], nz = R.n[4 * j + 2]; if (z < 0.05 || ny * 0.96 + nz * 0.22 < 0.05 || rnd() > clamp((ny * 0.96 + nz * 0.22) / nz * 0.55, 0.12, 1)) continue; to[2 * i] = x / COLS; to[2 * i + 1] = y / ROWS; A1[i] = Math.atan2(z - 0.42, LEFT + x * CELL); i++; }
  for (let i = 0; i < many; i++) { from[2 * i] = rnd(); from[2 * i + 1] = rnd(); A2[i] = Math.atan2((from[2 * i + 1] - 0.5) * h, (from[2 * i] - 0.5) * w); }
  const o1 = Uint32Array.from({ length: many }, (_, i) => i).sort((a, b) => A1[a] - A1[b]), o2 = Uint32Array.from({ length: many }, (_, i) => i).sort((a, b) => A2[a] - A2[b]);
  const crest = []; for (let x = 4; x < COLS - 4; x++) { let b = 0; for (let y = 1; y < ROWS; y++) if (R.z[y * COLS + x] > R.z[b * COLS + x]) b = y; const z = R.z[b * COLS + x]; if (z > 0.5) crest.push([x, b, z]); }
  const flakes = still ? 0 : small ? 260 : 520, banner = still ? 0 : small ? 1600 : 3200, motes = still ? 0 : small ? 90 : 190, all = many + flakes + banner + motes, buf = new ArrayBuffer(all * 12), u16 = new Uint16Array(buf), u8 = new Uint8Array(buf), put = (i, a, b, c, d) => { u16[6 * i] = clamp(a, 0, 1) * 65535; u16[6 * i + 1] = clamp(b, 0, 1) * 65535; u16[6 * i + 2] = clamp(c, 0, 1) * 65535; u16[6 * i + 3] = clamp(d, 0, 1) * 65535; for (let q = 8; q < 12; q++) u8[12 * i + q] = rnd() * 256; };
  const mixed = Uint32Array.from({ length: many }, (_, i) => i); for (let i = many - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = mixed[i]; mixed[i] = mixed[j]; mixed[j] = t; }
  for (let m = 0; m < many; m++) { const i = mixed[m]; put(m, to[2 * o1[i]], to[2 * o1[i] + 1], from[2 * o2[i]], from[2 * o2[i] + 1]); } for (let i = many; i < many + flakes; i++) put(i, rnd(), rnd(), 0, 0);
  for (let i = many + flakes; i < many + flakes + banner; i++) { let c; do c = crest[(rnd() * crest.length) | 0]; while (rnd() > ((c[2] - 0.45) / 0.58) ** 1.5 + 0.04); put(i, (c[0] + rnd()) / COLS, (c[1] + 0.5 + (rnd() - 0.5) * 1.5) / ROWS, rnd(), smooth(0.5, 1, c[2])); } for (let i = all - motes; i < all; i++) put(i, 0, 0, rnd(), rnd());
  const grains = gl.createVertexArray(), gb = gl.createBuffer(); gl.bindVertexArray(grains); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribDivisor(0, 1); gl.vertexAttribDivisor(1, 1);
  const draw = (kind, first, n) => { if (!n) return; gl.uniform1i(U[2].uKind, kind); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 12, first * 12); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 12, first * 12 + 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); };
  const S = look.sky.flatMap(rgb); P0.forEach((p, i) => { gl.useProgram(p); const u = U[i]; gl.uniform1i(u.uZ, 0); gl.uniform1i(u.uN, 1); gl.uniform1i(u.uB, 2); gl.uniform4f(u.uW, look.shine, look.stars, 0, 0); gl.uniform3fv(gl.getUniformLocation(p, 'uS[0]'), S); gl.uniform4fv(u.uG, look.glow); gl.uniform3fv(u.uSun, look.sun); gl.uniform3fv(u.uFirst, look.first); gl.uniform3fv(u.uAmb, look.ambient); gl.uniform3fv(u.uRock, look.rock); gl.uniform3fv(u.uSnow, look.snow); gl.uniform3fv(u.uDust, look.dust); gl.uniform3fv(u.uDeep, look.deep); gl.uniform3fv(u.uL, SUN); });
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); let baked = false;
  const queue = [];
  return { /** Whether the device has finished the pictures it was given; no more than two are ever on their way. */ ready() { while (queue.length && gl.getSyncParameter(queue[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(queue.shift()); return queue.length < 2; }, draw({ P, T, E, L, dP, dE }) {
    if (!baked) { baked = R.more(still ? 1e4 : 5); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, soft); if (baked) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, R.b); }
    const M = lens(w, h, 0.20 * Math.sin(T * 0.21 - 0.75), 1 + 0.035 * smooth(0, 9, T) + 0.10 * E * E); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    P0.forEach((p, i) => { gl.useProgram(p); gl.uniform4f(U[i].uC, T, P, E, dP); gl.uniform4f(U[i].uR, W, H, k, L); gl.uniformMatrix4fv(U[i].uM, false, M); });
    gl.disable(gl.BLEND); gl.depthMask(false); gl.useProgram(P0[0]); gl.bindVertexArray(land); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); if (P > 0.4) { gl.useProgram(P0[1]); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, 0); }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.useProgram(P0[2]); gl.bindVertexArray(grains); { const q = [0, 0.1, 0.45, 1], x = M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], y = M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], v = M[3] * q[0] + M[7] * q[1] + M[11] * q[2] + M[15]; gl.uniform4f(U[2].uO, (x / v * 0.5 + 0.5) * W, (y / v * 0.5 + 0.5) * H, dE, 0); }
    draw(0, 0, Math.round(many * part)); if (P > 0.5) draw(1, many, flakes); if (L > 0) draw(2, many + flakes, banner); draw(3, all - motes, motes); queue.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)); gl.flush(); if (queue.length > 4) gl.deleteSync(queue.shift());
  }, size, lighter(much) { if (much && sharp > 0.5) { part = 0.35; sharp = 0.5; size(w, h); } else if (part > 0.5) part *= 0.7; else if (sharp > 0.6) { sharp *= 0.8; size(w, h); } }, drop() { gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}

/** The same picture without 3D graphics: the mountain is worked out once, dot by dot, and then shown as the powder arrives. */
function plain(canvas, { w, h, dark, still }) {
  const g = canvas.getContext('2d'), look = LOOK[dark ? 'dark' : 'light'], R = relief(), noise = noiseTile(128), at = (x, y, c) => noise[(((y * 128) & 127) * 128 + ((x * 128) & 127)) * 4 + c] / 255; R.more(1e9); let k, W, H, x0, y0, bw, bh, pic, px, img, M, sky, moon;
  const spot = (x, y, z) => { const v = M[3] * x + M[7] * y + M[11] * z + M[15]; return [((M[0] * x + M[4] * y + M[8] * z + M[12]) / v * 0.5 + 0.5) * W, (0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / v * 0.5) * H]; };
  function size(a, b) {
    w = a; h = b; k = Math.min(1, Math.sqrt(7e5 / (w * h))); canvas.width = W = Math.round(w * k); canvas.height = H = Math.round(h * k); M = lens(w, h, 0, 1.03); x0 = Math.max(0, spot(-1.3, 0.3, 0)[0] | 0); const x1 = Math.min(W, spot(1.3, 0.3, 0)[0] | 0); y0 = Math.max(0, (spot(0, 0, TOP)[1] | 0) - 12); bw = x1 - x0; bh = Math.min(H - y0, (spot(0, 1, 0)[1] | 0) - y0); const n = bw * bh, cell = new Float32Array(n).fill(-1);
    for (let j = 0; j < ROWS - 1; j++) { const y = BACK + (j + 0.5) * CELL, [p, q] = [spot(-1, y, 0.35)[0], spot(1, y, 0.35)[0]]; for (let X = 0; X < bw; X++) { const u = ((X + x0 - p) / (q - p) * 2 - 1 - LEFT) / CELL - 0.5, i = u | 0; if (u < 0 || i >= COLS - 1) continue; const t = u - i, z = (o) => R.z[o + i] * (1 - t) + R.z[o + i + 1] * t, a = z(j * COLS), c = z((j + 1) * COLS); if (a < 0.02 && c < 0.02) continue; const A = spot(0, y, a)[1] - y0, B = spot(0, y + CELL, c)[1] - y0; for (let Y = Math.max(0, Math.ceil(A)); Y <= B && Y < bh; Y++) cell[Y * bw + X] = (j + (Y - A) / Math.max(1e-3, B - A)) * COLS + i + t - ((j + (Y - A) / Math.max(1e-3, B - A)) % 1) * COLS + 1e-3; } }
    px = new Float32Array(n * 10); for (let o = 0; o < n; o++) { if (cell[o] < 0) continue; const i = Math.min(N - COLS - 2, cell[o] | 0), j = (i / COLS) | 0, x = LEFT + (i % COLS + 0.5) * CELL, y = BACK + (j + 0.5) * CELL, z = R.z[i], r = z / TOP, qx = x * 0.9 + y * 0.55 + 4, qy = z * 0.9 - y * 0.45 + 4, f1 = at(qx * 1.7, qy * 1.7, 0), f2 = at(qx * 5.3, qy * 5.3, 0), fb = at(qx * 1.7, qy * 1.7, 2), nz = R.n[4 * i + 2], steep = 1 - nz, sn = smooth(0.66, 0.52, steep + 0.1 * (f1 + f2 - 1) - 0.16 * smooth(0.45, 0.95, r)), d = Math.max(0, R.n[4 * i] * SUN[0] + R.n[4 * i + 1] * SUN[1] + nz * SUN[2]) * R.b[4 * i] / 255 * 1.15, up = 0.25 + 0.75 * (0.5 + 0.5 * nz) * R.b[4 * i + 1] / 255;
      for (let c = 0; c < 3; c++) { const al = look.rock[c] + (look.snow[c] - look.rock[c]) * sn, f = (v) => Math.min(1, (1 - Math.exp(-1.45 * v)) / 0.859) * 255; px[10 * o + c] = f(al * look.ambient[c] * up); px[10 * o + 3 + c] = f(al * (look.ambient[c] * up + look.sun[c] * d)); } px[10 * o + 6] = smooth(-0.02, 0.36, z + 0.25 * (fb - 0.5)) * smooth(0.02, 0.15, z); px[10 * o + 7] = 0.42 + 0.40 * r + 0.11 * fb; px[10 * o + 8] = 0.34 * (x + 1.1) / 2.2 + 0.30 * fb + 0.22 * (1 - r) - 0.04; px[10 * o + 9] = r + 0.07 * (f1 + f2 - 1); }
    img = new OffscreenCanvas(bw, bh); pic = new ImageData(bw, bh); sky = g.createLinearGradient(0, 0, 0, H); look.sky.forEach((c, i) => sky.addColorStop([0, 0.34, 0.66, 1][i], c)); moon = g.createRadialGradient(W * 0.2, H * 0.24, 0, W * 0.2, H * 0.24, H * 0.62); const q = look.glow.slice(0, 3).map((v) => Math.round(v * 255)); [[0, 0.95], [0.06, 0.5], [0.3, 0.26], [1, 0]].forEach(([a, b]) => moon.addColorStop(a, `rgba(${q},${b * look.glow[3]})`)); drawn = '';
  }
  let drawn = ''; size(w, h); const many = still ? 0 : w < 700 ? 3600 : 7000, grain = new Float32Array(many * 8); for (let i = 0; i < many;) { const x = rnd() * COLS, y = rnd() * ROWS, j = (y | 0) * COLS + (x | 0), nx = R.n[4 * j + 1] * 0.96 + R.n[4 * j + 2] * 0.22; if (R.z[j] < 0.05 || nx < 0.05) continue; grain.set([LEFT + x * CELL, BACK + y * CELL, R.z[j], rnd(), rnd(), rnd(), rnd(), rnd()], 8 * i); i++; }
  return { ready: () => true, size, lighter() {}, drop() {}, draw({ P, T, E, L }) {
    g.clearRect(0, 0, W, H); g.globalAlpha = 1 - smooth(0.25, 0.95, E); g.fillStyle = sky; g.fillRect(0, 0, W, H); g.globalAlpha *= L; g.globalCompositeOperation = 'lighter'; g.fillStyle = moon; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const key = `${P.toFixed(4)} ${L.toFixed(3)} ${E.toFixed(4)}`; if (key !== drawn) { drawn = key; const d = pic.data, sun = 1.14 - 1.89 * L; for (let o = 0, a = 0, b = 0; o < px.length; o += 10, a += 4) { if (!px[o + 6]) continue; let m = px[o + 6] * smooth(0, 0.09, P - px[o + 7]); if (E > 0) m *= 1 - smooth(px[o + 8], px[o + 8] + 0.11, E * 1.12); d[a + 3] = m * 255; if (m < 0.004) continue; b = smooth(sun - 0.05, sun + 0.09, px[o + 9]); const warm = b * (1 - smooth(0.05, 0.62, px[o + 9] - sun)) * clamp((px[o + 3] - px[o]) / 110, 0, 1); d[a] = px[o] + (px[o + 3] - px[o]) * b + 14 * warm; d[a + 1] = px[o + 1] + (px[o + 4] - px[o + 1]) * b - 26 * warm; d[a + 2] = px[o + 2] + (px[o + 5] - px[o + 2]) * b - 52 * warm; } img.getContext('2d').putImageData(pic, 0, 0); }
    g.drawImage(img, x0, y0); const s = Math.max(1, 1.9 * k), c = look.dust.map((v) => Math.round(v * 255)), fade = smooth(0, 0.7, T);
    for (let i = 0; i < many; i++) { const q = 8 * i, r = grain[q + 2] / TOP, a = grain[q + 3], b = grain[q + 4], e = clamp((P - (0.11 + 0.40 * r + 0.11 * a)) / (0.33 + 0.05 * b), 0, 1); let o = 1 - smooth(0, 1, e), blown = 0, x = grain[q], y = grain[q + 1], z = grain[q + 2]; if (E > 0) { blown = clamp((E * 1.12 - (0.34 * (x + 1.1) / 2.2 + 0.30 * a + 0.22 * (1 - r) - 0.04)) / (0.42 + 0.3 * b), 0, 1); if (!blown) continue; x += 1.25 * blown * blown * (0.45 + 0.9 * grain[q + 5]); z += 0.34 * blown * blown; o = 0; } else if (e >= 1) continue;
      const th = -2.7 * o * (0.85 + 0.3 * b) + 0.9 * T * o * (1 - o), far = 1 + 1.15 * o, qx = x, qy = y - 0.1, F = spot((qx * Math.cos(th) + qy * Math.sin(th)) * far, 0.1 + (qy * Math.cos(th) - qx * Math.sin(th)) * far, z + o * (0.10 + 0.42 * grain[q + 5]) * (1.1 - r)), m = smooth(0.3, 1, o), u = (grain[q + 6] * 1.16 - 0.08) * W + H * 0.03 * Math.sin(T * 0.42 + b * 5), v = (grain[q + 7] * 1.16 - 0.08) * H + H * 0.018 * Math.cos(T * 0.36 + a * 6);
      g.fillStyle = `rgba(${c},${((0.35 + 0.6 * grain[q + 5]) * (blown ? 1 - smooth(0.25, 1, blown) : fade)).toFixed(2)})`; g.fillRect(F[0] + (u - F[0]) * m, F[1] + (v - F[1]) * m, s, s); }
  } };
}

export function dust(canvas, o) {
  const S = (o.flat ? null : scene(canvas, o)) ?? plain(canvas, o), still = o.still; let P = still ? 1 : 0, goal = 0.16, L = P, T = 0, last = 0, done = false, over = null, E = 0, gone = false, rest = false, pace = 16, count = 0;
  function frame(t) {
    if ((rest && t - last < (o.w < 700 ? 180 : 42)) || !S.ready()) return false; const gap = t - last, dt = last ? Math.min(140, gap) / 1000 : 0.016, p0 = P, e0 = E; last = t; T += dt;
    /* a device that cannot keep up gets less powder, then a coarser picture */ if (!rest && ++count > 8) { pace += (Math.min(gap, 90) - pace) * 0.12; if (count > 22 && pace > 27 || (count > 11 && pace > 34)) { S.lighter(pace > 45); count = 8; pace = 16; } }
    P = Math.min(goal, P + Math.min(dt / 2.2, (goal - P) * (1 - Math.exp(-dt / 0.3)) + (done ? dt / 9 : 0))); if (P > 0.9 && done) L = Math.min(1, L + dt / 1.3); if (gone) E = Math.min(1, E + dt / 3.8);
    S.draw({ P, T, E, L: smooth(0, 1, L), dP: (P - p0) / dt, dE: (E - e0) / dt }); if (L > 0.86 && over) { const f = over; over = null; f(); } return E >= 1;
  }
  return { frame, fade() { gone = true; rest = false; count = 0; }, rest() { rest = true; }, size(w, h) { S.size(w, h); if (still) frame(last + 50); }, to(v) { goal = Math.max(goal, v); if (v >= 1) done = true; }, set(p, t, l = 0, e = 0) { P = goal = p; T = t; L = l; E = e; last = 0; }, show(p, t, l = 0, e = 0, dP = 0.4, dE = 0.26) { S.draw({ P: p, T: t, L: l, E: e, dP, dE }); }, end: (f) => (over = f), drop: () => S.drop() };
}

if (typeof document === 'undefined') { let d = null, stop = false, calm = false; onmessage = ({ data }) => {
  if (data.canvas) { d = dust(data.canvas, data); if (data.still) { calm = true; d.set(1, 3, 1); d.frame(0); return; } d.end(() => postMessage('built')); const loop = (t) => { if (stop) return; if (d.frame(t)) { d.drop(); postMessage('gone'); close(); } else requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  else if (data.stop) { stop = true; d?.drop(); close(); } else if (data.fade) d?.fade(); else if (data.rest) d?.rest(); else if (data.w) d?.size(data.w, data.h); else if (data.p != null) { d?.to(data.p); if (calm && data.p >= 1) postMessage('built'); } }; }
