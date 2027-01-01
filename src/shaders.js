// Light, snow, trees, runs, lifts, names and sky, written for WebGL 2.
import { FINE, MARKS } from './world.js';
//
// Nearly everything that is the same from one frame to the next is painted once: the ground with its forests, and the light
// lying on it. Drawing a frame then only has to look those pictures up, which is what keeps moving around smooth.
const head = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 uSun, uSunCol, uSky, uHaze, uHazeSun, uEye; uniform vec3 uTint; uniform float uNight, uFogD, uGrey, uGold; uniform vec4 uMap;
/* what the sun touches turns gold when it stands low */
vec3 gild(vec3 c, float lit) { return c * mix(vec3(1.), uTint, smoothstep(.03, .42, lit)); }
/* bright snow keeps its shape instead of burning out */
vec3 film(vec3 c) { vec3 x = max(c - .78, 0.); return min(c, .78) + x / (1. + 2.3 * x); }
/* the calm grey mountain behind the all-runs view */
vec3 calm(vec3 c) { float l = dot(c, vec3(.3, .55, .15)); return mix(c, mix(vec3(.60 + .33 * l), vec3(.075 + .34 * l), uNight), uGrey * .92); }
`;
const haze = /* glsl */`
vec3 haze(vec3 c, vec3 p, float k) { vec3 v = p - uEye; float d = length(v), a = (1. - exp(-pow(d * uFogD, 1.35))) * k, s = max(dot(v / d, uSun), 0.); float w = s * s * uGold; s *= s; s *= s * s; return mix(c, mix(uHaze, uHazeSun, max(s, w * .8)), min(a * (1. + 1.7 * w * k), .94)); }
`;
const noise = /* glsl */`
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 hash3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
`;
// One field of clouds, drifting with the wind. The same field throws the shadows on the snow and fills the sky.
const air = /* glsl */`
uniform sampler2D tCloud; uniform vec4 uCl; uniform vec2 uSunK;
float field(vec2 q) { return textureLod(tCloud, (q + uCl.xy) / 15000., 0.).r; }
/* how much of the sunshine gets past the clouds to a spot */
float gap(vec3 p) { return uCl.w < .01 ? 1. : 1. - uCl.w * smoothstep(.9 - uCl.z, 1.1 - uCl.z, field(p.xz + uSunK * (4700. - p.y))); }
`;
const heights = /* glsl */`
uniform sampler2D tH; uniform vec2 uHN;
float hAt(ivec2 c) { return texelFetch(tH, clamp(c, ivec2(0), ivec2(uHN) - 1), 0).r; }
`;
export const quadV = /* glsl */`layout(location=0) in vec2 aP; out vec2 vUv; void main() { vUv = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;

// ---- painted once: snow, forest, roads and water, seen from straight above
export const paintF = head + noise + /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tN, tT, tGround, tMask; uniform float uCell;
void main() {
  vec2 p = uMap.xy + vUv * uMap.zw; float t = texture(tT, vUv).r * 255., asp = step(.5, texture(tN, vUv).a); vec4 m = texture(tMask, vUv); vec3 g = texture(tGround, vUv).rgb;
  float dens = smoothstep(3., 9., t) * (1. - smoothstep(.2, .7, m.r) * (1. - .45 * m.g));
  vec3 c = mix(vec3(.905, .938, .982), vec3(.955, .975, 1.), noise(p * .009)); c = mix(c, vec3(.62, .71, .80), dens * .70);
  float best = 9., id = 0.; vec2 rb = vec2(0.), q = p / uCell, b = floor(q);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 k = b + vec2(x, y); vec3 h = hash3(k); if (h.z > dens * .96) continue; vec2 r = k + .18 + .64 * h.xy - q; float R = .42 + .24 * fract(h.z * 7.3), d = length(r) / R; if (d < best) { best = d; rb = r / R; id = fract(h.x * 13.7 + h.y * 5.1); } }
  float cov = 1. - smoothstep(.70, 1.04, best), lit = clamp(.5 + .5 * dot(rb, vec2(.62, .72)), 0., 1.);
  vec3 fir = mix(vec3(.315, .435, .495), vec3(.385, .505, .555), id) * (.84 + .28 * lit); fir = mix(fir, vec3(.80, .87, .94), smoothstep(.45, 1., lit) * .20);
  vec3 bare = mix(vec3(.56, .60, .67), vec3(.64, .66, .72), id) * (.86 + .24 * lit);
  c = mix(c, mix(fir, bare, asp), cov); c = mix(c, vec3(.60, .645, .71), g.g * .55 * (1. - cov)); c = mix(c, vec3(.46, .61, .76), g.r); o = vec4(c, dens * (1. - g.g) * (1. - g.r));   /* how thick the woods are, for the floor between the trees close up */
}`;

// ---- painted when the sun moves: every spot looks toward the sun and asks whether ground or trees stand in the way
// red: sunshine on the slope, green: how much sky it sees, blue: how squarely it faces the glow around the sun, alpha: in the sun or not
export const lightF = head + noise + /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tR, tW, tT, tN; uniform vec3 uDir; uniform vec4 uWide; uniform float uTan; uniform int uSteps;
float gh(vec2 p) { vec2 q = (p - uMap.xy) / uMap.zw; if (q.x > .001 && q.y > .001 && q.x < .999 && q.y < .999) return texture(tR, q).r; return texture(tW, (p - uWide.xy) / uWide.zw).r; }
void main() {
  vec2 p = uMap.xy + vUv * uMap.zw; float h0 = gh(p) + 1.5, d = 7., lit = 1.;
  for (int i = 0; i < uSteps; i++) { vec2 q = p + uDir.xz * d; float g = gh(q), need = h0 + d * uTan, soft = .6 + d * .012, t = d < 220. ? texture(tT, (q - uMap.xy) / uMap.zw).r * 102. : 0.; lit = min(lit, clamp((need - g) / soft + .5, 0., 1.)); if (t > 2.) lit = min(lit, .34 + .66 * clamp((need - g - t) / (1.5 + soft) + .5, 0., 1.)); if (lit < .01 || need > 900.) break; d = d * 1.1 + 3.; }
  vec4 n4 = texture(tN, vUv); vec2 nn = n4.rg * 2. - 1.; vec3 N = normalize(vec3(nn.x, sqrt(max(.04, 1. - dot(nn, nn))), nn.y));
  o = vec4(vec3(max(dot(N, uSun), 0.) * lit, (.46 + .54 * n4.b) * (.8 + .2 * N.y), max(dot(N, normalize(vec3(uDir.x, .22, uDir.z))), 0.) * (.35 + .65 * lit) * (.4 + .6 * n4.b)) + (hash(gl_FragCoord.xy) - .5) / 255., lit);
}`;

// ---- the ground. Detail melts into the next coarser grid before it is swapped, so nothing pops
export const groundV = head + heights + /* glsl */`
layout(location=0) in vec3 aG; layout(location=1) in vec2 aTile; uniform mat4 uVP; uniform float uStep, uEnd; out vec3 vP;
void main() {
  ivec2 lim = ivec2(uHN) - 1, c = min(ivec2(aTile + aG.xy * uStep), lim), odd = ivec2(aG.xy) & 1; float h = hAt(c); vec2 p = uMap.xy + vec2(c) / vec2(lim) * uMap.zw;
  if (odd.x + odd.y > 0) { ivec2 s = ivec2(odd.x, odd.x + odd.y == 2 ? -odd.y : odd.y) * int(uStep); h = mix(h, .5 * (hAt(c + s) + hAt(c - s)), smoothstep(.62, .92, distance(uEye, vec3(p.x, h, p.y)) / uEnd)); }
  vP = vec3(p.x, h - aG.z * (10. + 6. * uStep), p.y); gl_Position = uVP * vec4(vP, 1.);
}`;
export const groundF = head + haze + noise + air + /* glsl */`
in vec3 vP; out vec4 o; uniform sampler2D tAlb, tLight; uniform vec3 uWarm; uniform float uFloor;
void main() {
  vec2 uv = (vP.xz - uMap.xy) / uMap.zw; vec4 l = texture(tLight, uv), a = texture(tAlb, uv); float g = l.r * gap(vP), d = distance(uEye, vP), f = uFloor * (1. - smoothstep(520., 1000., d)) * smoothstep(.02, .22, a.a);
  /* close up, where real trees stand, the painted treetops give way to snow in their shade */
  if (f > .004) a.rgb = mix(a.rgb, mix(vec3(.925, .952, .988), vec3(.47, .575, .665), clamp(a.a * (.42 + .62 * (noise(vP.xz * .13) * .6 + noise(vP.xz * .41) * .4)), 0., 1.)), f);
  vec3 c = gild(film(a.rgb * (uSunCol * g + uSky * l.g + uWarm * l.b)), g + l.b * .12); if (d < 800.) c *= 1. + (noise(vP.xz * .3) + noise(vP.xz * 1.1) - 1.) * .10 * (1. - smoothstep(200., 800., d)); o = vec4(calm(haze(c, vP, 1.)), 1.); }`;

export const farV = head + /* glsl */`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; out vec3 vP, vN; void main() { vP = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.); }`;
export const farF = head + haze + noise + air + /* glsl */`in vec3 vP, vN; out vec4 o; uniform float uLake; uniform vec3 uWarm;
void main() { vec3 N = normalize(vN); float q = noise(vP.xz * .0021) * .42 + noise(vP.xz * .0074) * .30 + noise(vP.xz * .023) * .28, w = smoothstep(.44, .60, q - N.z * .55 + (1. - N.y) * .35 - .02) * (1. - smoothstep(2900., 3200., vP.y)) * smoothstep(1950., 2150., vP.y);
  vec3 a = mix(vec3(.915, .945, .985), vec3(.44, .55, .61), w * .82); a = mix(a, vec3(.55, .59, .65), smoothstep(.30, .5, 1. - N.y) * .5); float g = gap(vP); float t = max(dot(N, uSun), 0.) * g; vec3 c = gild(film(a * (uSunCol * t + uSky * .92 + uWarm * max(dot(N, normalize(vec3(uSun.x, .22, uSun.z))), 0.))), t); float lake = (1. - smoothstep(3., 6., abs(vP.y - uLake))) * smoothstep(.9975, .9995, N.y); c = mix(c, film(vec3(.46, .61, .76) * (uSunCol * max(uSun.y, 0.) * g + uSky * .885)), lake); o = vec4(calm(haze(c, vP, 1.)), 1.); }`;

// ---- trees, near the eye only; they grow out of the painted forest as you come closer
export const treeV = head + heights + air + /* glsl */`
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec4 aT; uniform mat4 uVP; uniform sampler2D tMask, tLight; uniform vec2 uTreeR; uniform vec3 uWarm, uShift; out vec3 vP, vC;
float ground(vec2 p) { vec2 q = (p - uMap.xy) / uMap.zw * (uHN - 1.); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); return mix(mix(hAt(i), hAt(i + ivec2(1, 0)), f.x), mix(hAt(i + ivec2(0, 1)), hAt(i + ivec2(1, 1)), f.x), f.y); }
void main() {
  vec2 rel = aT.xy * .2 + uShift.xy, uv = rel / uMap.zw, p = uMap.xy + rel; float asp = step(32768., aT.w), seed = fract((aT.w - asp * 32768.) / 32768. + (1. - uShift.z) * 1.7); vec4 m = texture(tMask, uv);
  float g = ground(p), d = distance(uEye, vec3(p.x, g, p.y)), k = (1. - smoothstep(uTreeR.x, uTreeR.y, d)) * (1. - step(.35, m.r) * (1. - m.g * step(seed, .3)));
  if (k < .02) { gl_Position = vec4(2., 2., 2., 1.); vP = vC = vec3(0.); return; }
  float h = aT.z / 256. * .5 * (.86 + .28 * seed) * uShift.z, r = mix(.17 * h + .75, .15 * h + .55, asp) * 1.2, a = seed * 40.; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); vec3 q = aV, N = aN; q.xz = R * q.xz; N.xz = R * N.xz; q.xz *= r * mix(1., mix(.55, 1.15, smoothstep(0., .45, aV.y)), asp); q.y = q.y * h - .4; q *= k; vP = vec3(p.x + q.x, g + q.y, p.y + q.z);
  float lit = max(texture(tLight, uv).a, texture(tLight, uv + uSun.xz * h * 1.2 / uMap.zw).a * smoothstep(.3, 1., aV.y)) * gap(vP); vec3 c = mix(mix(vec3(.235, .355, .405), vec3(.315, .44, .485), seed), mix(vec3(.54, .58, .65), vec3(.62, .64, .70), seed), asp);
  c = mix(c, vec3(.88, .92, .97), smoothstep(.35, 1.05, aV.y + N.y * .35 - .1) * mix(.42, .28, asp) + max(N.y, 0.) * .12); vC = gild(film(c * (uSunCol * max(dot(N, uSun) * .75 + .25, 0.) * lit + uSky * (.55 + .45 * aV.y) + uWarm * 1.3 * max(dot(N, normalize(vec3(uSun.x, .2, uSun.z))), 0.) * (.4 + .6 * lit))), lit * .5); gl_Position = uVP * vec4(vP, 1.);
}`;
export const plainF = head + haze + /* glsl */`in vec3 vP, vC; out vec4 o; void main() { o = vec4(calm(haze(vC, vP, 1.)), 1.); }`;

// ---- runs: solid ribbons laid over the ground, never thinner than a few pixels, edges first and colour on top, so that runs flow into one another
const state = /* glsl */`uniform sampler2D tState; vec4 st(float z) { int i = int(z); return texelFetch(tState, ivec2(i & 255, i >> 8), 0); } vec4 tint(float z) { z *= ${FINE}.; return mix(st(floor(z)), st(floor(z) + 1.), fract(z)); } float open(float z) { return step(.2, st(floor(z) * ${FINE}.).a); }`;
export const runV = head + state + /* glsl */`
layout(location=0) in vec4 aC4; layout(location=1) in vec4 aS; layout(location=2) in vec4 aI; uniform mat4 uVP; uniform vec2 uRes; uniform float uPass, uOnly, uMin, uSel, uHov, uFocus, uBias, uDpr; out vec4 vC; out vec4 vE; out vec4 vM; out vec3 vP; out float vF;
void main() { vec3 aC = aC4.xyz; vF = aC4.w;
  float on = open(aI.x), sel = 1. - step(.5, abs(aI.y - uSel)), hov = 1. - step(.5, abs(aI.y - uHov)), pick = max(sel, hov * .55); vM = st(${MARKS}. + aI.y); vM.a *= 1. - sel;
  vec3 e = vec3(aC.x + aS.x * aS.z * aI.z, aC.y + aS.w, aC.z + aS.y * aS.z * aI.z); vec4 C = uVP * vec4(aC, 1.), E = uVP * vec4(e, 1.); vec2 sc = C.xy / C.w * uRes * .5, v = E.xy / E.w * uRes * .5 - sc; float len = max(length(v), 1e-3);
  float w = max(len * mix(.8, 1., on), mix(.7, uMin + pick * .9, on) * uDpr), rim = (uPass < .5 ? mix(1.8 * vM.a, 1.5 + pick * 1.3 + 2.1 * vM.a, on) : 0.) * uDpr, soft = (uPass < .5 ? mix(1., 2.6, on) : .8) * uDpr; vec4 q = E;
  if (C.w > 30. && E.w > 30.) q.xy = (sc + v / len * (w + rim + soft)) / (uRes * .5) * E.w;
  float far = distance(uEye, e); vec4 B = uVP * vec4(e + (uEye - e) / far * min(uBias, far * .3), 1.); q.z = B.z / B.w * q.w; gl_Position = uOnly >= 0. && abs(on - uOnly) > .5 ? vec4(2., 2., 2., 1.) : q;
  vP = e; vC = vec4(tint(aI.x).rgb, on); vE = vec4(aI.z * (w + rim + soft), w, rim, max(uFocus * (1. - sel) * (1. - hov * .7), 0.) + 2. * step(.4, pick));
}`;
export const runF = head + haze + /* glsl */`
in vec4 vC, vE, vM; in vec3 vP; in float vF; out vec4 o; uniform float uPass, uDpr;
void main() {
  float a = abs(vE.x), pick = step(1.9, vE.w), dim = vE.w - 2. * pick, on = vC.a; vec3 shut = mix(vec3(.60, .67, .78), vec3(.30, .38, .52), uNight), c = mix(shut, vC.rgb, on);
  if (uPass > .5) { float m = 1. - smoothstep(vE.y - .6 * uDpr, vE.y + .6 * uDpr, a), x = a / vE.y; c *= mix(1., 1. - .05 * x * x * x, on); c = mix(c, mix(vec3(.80, .86, .94), vec3(.13, .19, .31), uNight), dim * .62); o = vec4(haze(c, vP, mix(.45, .12, on)), m * mix(.55, 1., on)); }
  else { float x = a - vE.y, rim = 1. - smoothstep(vE.z - .6 * uDpr, vE.z + .6 * uDpr, x), soft = 1. - smoothstep(vE.z, vE.z + 2.6 * uDpr, x); vec3 edge = mix(mix(vec3(1.), vec3(.02, .05, .13), uNight), mix(vec3(.03, .13, .50), vec3(1.), uNight), pick), under = mix(vec3(.05, .15, .36), c, uNight); float own = vM.a * mix(1., smoothstep(1. * uDpr, 1.6 * uDpr, x), on); edge = mix(edge, vM.rgb, own); under = mix(under, vM.rgb, vM.a * .6); o = vec4(mix(under, edge, rim), max(rim * mix(1., .45, dim), soft * mix(.42, .5, uNight) * (1. - dim * .7)) * max(on, vM.a * .8)); }
  /* where it flows into another run its colour gives way to the other's */ o.a *= uPass > .5 ? mix(smoothstep(.42, .5, vF), smoothstep(0., .46, vF), vC.a) : smoothstep(.38, .5, vF);
}`;
export const areaV = head + state + /* glsl */`layout(location=0) in vec3 aP; layout(location=1) in vec2 aI; uniform mat4 uVP; uniform float uSel, uFocus, uBias; out vec4 vC; out vec3 vP; out float vD;
void main() { float on = open(aI.x), far = distance(uEye, aP); vec4 q = uVP * vec4(aP, 1.), B = uVP * vec4(aP + (uEye - aP) / far * min(uBias * .8, far * .3), 1.); q.z = B.z / B.w * q.w; gl_Position = q; vC = vec4(tint(aI.x).rgb, on); vP = aP; vD = uFocus * step(.5, abs(aI.y - uSel)); }`;
export const areaF = head + haze + /* glsl */`in vec4 vC; in vec3 vP; in float vD; out vec4 o; void main() { vec3 c = mix(mix(vec3(.60, .67, .78), vec3(.30, .38, .52), uNight), vC.rgb, vC.a); c = mix(c, mix(vec3(.80, .86, .94), vec3(.13, .19, .31), uNight), vD * .62); o = vec4(haze(c, vP, mix(.45, .12, vC.a)), mix(.3, .80, vC.a)); }`;
/** Where runs lie, seen from above: keeps the forest off them. */
export const maskV = head + /* glsl */`layout(location=0) in vec3 aC; layout(location=1) in vec4 aS; layout(location=2) in vec4 aI; uniform float uWoods; out float vW; void main() { vec2 p = aC.xz + aS.xy * (aS.z + 3.) * aI.z; vW = aI.w; gl_Position = vec4((p - uMap.xy) / uMap.zw * 2. - 1., 0., 1.); }`;
export const maskF = head + /* glsl */`in float vW; out vec4 o; void main() { o = vec4(1., vW, 0., 1.); }`;

// ---- buildings
export const solidV = head + air + /* glsl */`layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; uniform mat4 uVP; uniform sampler2D tLight; out vec3 vP, vN, vC; out float vS; void main() { vP = aP; vN = aN; vC = aC; vS = texture(tLight, (aP.xz - uMap.xy) / uMap.zw).a * gap(aP); gl_Position = uVP * vec4(aP, 1.); }`;
export const solidF = head + haze + /* glsl */`in vec3 vP, vN, vC; in float vS; out vec4 o; uniform float uGlow; void main() { vec3 N = normalize(vN), c = film(vC * (uSunCol * max(dot(N, uSun), 0.) * vS + uSky)); float w = step(abs(N.y), .5) * step(.45, fract(vP.y * .31)) * step(.4, fract((vP.x + vP.z) * .19)); c += vec3(1., .72, .38) * w * uGlow * .75; o = vec4(calm(haze(c, vP, 1.)), 1.); }`;

// ---- lifts. From far away they are drawn larger than life, or nobody would see them; close up they shrink to their true size.
// uL: size of chairs, how much the cable is raised, distance from the middle to either side, thickness of steel
export const cableV = head + /* glsl */`
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aK; uniform mat4 uVP; uniform vec2 uRes; uniform float uW; uniform vec4 uL; out vec3 vP; out float vO;
void main() { vec2 s = aK.xy * aK.z * uL.z; vec3 a = vec3(aA.x + s.x, aA.z + uL.y, aA.y + s.y), b = vec3(aB.x + s.x, aB.z + uL.y, aB.y + s.y); vec4 A = uVP * vec4(a, 1.), B = uVP * vec4(b, 1.); vO = aK.w; vP = mix(a, b, aQ.x); if (A.w < 1. && B.w < 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } A.w = max(A.w, 1.); B.w = max(B.w, 1.); vec2 d = normalize((B.xy / B.w - A.xy / A.w) * uRes + 1e-5); vec4 p = mix(A, B, aQ.x); p.xy += vec2(-d.y, d.x) * aQ.y * uW / uRes * p.w; gl_Position = p; }`;
export const cableF = head + haze + /* glsl */`in vec3 vP; in float vO; out vec4 o; uniform float uHot, uSoft; void main() { vec3 c = mix(mix(vec3(.42, .47, .55), vec3(.52, .57, .66), uNight), mix(vec3(.08, .17, .16), vec3(.66, .82, .80), uNight), vO); if (uHot > .5) { o = uHot > 1.5 ? vec4(mix(vec3(.05, .42, .30), vec3(.45, .92, .74), uNight), 1.) : vec4(mix(vec3(1.), vec3(.02, .05, .12), uNight), .9); return; } o = vec4(haze(c, vP, .5), mix(.4, .92, vO) * (1. - .28 * uSoft)); }`;
const steel = /* glsl */`uniform float uSoft; vec3 lamp(vec3 c, vec3 N) { return c * (uSunCol * (.25 + .75 * max(dot(N, uSun), 0.)) * .85 + uSky * (.75 + .25 * N.y) + .22 * uNight); }`;
export const towerV = head + steel + /* glsl */`
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec2 aW; layout(location=3) in vec3 aC; layout(location=4) in vec4 aI; layout(location=5) in vec4 aJ; uniform mat4 uVP; uniform vec4 uL; uniform float uK; out vec3 vP, vC;
void main() { vec3 t = vec3(aJ.x, 0., aJ.y), r = vec3(-aJ.y, 0., aJ.x); float k = uK * aJ.w; vP = vec3(aI.x, aI.z, aI.y) + t * aV.x * k + r * (aV.z * k + aW.y * uL.z) + vec3(0., aV.y * k + aW.x * (aI.w + uL.y), 0.); vec3 N = normalize(t * aN.x + r * aN.z + vec3(0., aN.y, 0.)); /* a closed lift is grey */ vC = lamp(mix(mix(vec3(.60, .64, .70), aC, aJ.z), mix(vec3(.66, .70, .76), vec3(.50, .64, .62), aJ.z), uSoft * .30), N); gl_Position = uVP * vec4(vP, 1.); }`;
export const chairV = head + steel + /* glsl */`
const vec3 SHELL[10] = vec3[10](vec3(.80, .16, .14), vec3(.10, .22, .46), vec3(.07, .08, .11), vec3(.13, .50, .56), vec3(.88, .60, .13), vec3(.18, .39, .27), vec3(.42, .64, .86), vec3(.42, .18, .38), vec3(.90, .91, .92), vec3(.91, .42, .18)), LEGS[6] = vec3[6](vec3(.08, .09, .12), vec3(.20, .22, .27), vec3(.12, .18, .32), vec3(.43, .36, .27), vec3(.07, .08, .11), vec3(.25, .33, .28)), HEAD[6] = vec3[6](vec3(.93, .94, .95), vec3(.08, .09, .11), vec3(.30, .33, .39), vec3(.12, .24, .48), vec3(.09, .10, .12), vec3(.72, .15, .15)), PLANK[6] = vec3[6](vec3(.10, .11, .14), vec3(.84, .20, .15), vec3(.12, .36, .76), vec3(.93, .93, .94), vec3(.93, .70, .10), vec3(.16, .55, .50));
float lot(float a, float b) { return fract(sin(a * 3.71 + b * 9.13) * 951.13); }
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; uniform sampler2D tPath; uniform vec4 uL, uLift; uniform float uPhase, uT, uSkiers, uMany, uShut; out vec3 vP, vC;
void main() {
  float k = float(gl_InstanceID), n = uLift.w, at = fract(k / n + uPhase), u = at * uLift.y; int row = int(uLift.x), i = int(u), j = (i + 1) % int(uLift.y); float f = fract(u);
  vec4 A = mix(texelFetch(tPath, ivec2(2 * i, row), 0), texelFetch(tPath, ivec2(2 * j, row), 0), f), O = mix(texelFetch(tPath, ivec2(2 * i + 1, row), 0), texelFetch(tPath, ivec2(2 * j + 1, row), 0), f); vec2 t2 = normalize(O.zw + 1e-5); vec3 t = vec3(t2.x, 0., t2.y), r = vec3(-t2.y, 0., t2.x);
  float odd = mod(k, 2.), four = mod(k, 4.), keep = odd > .5 ? 1. - smoothstep(3.2, 4.2, uMany) : four > 1.5 ? 1. - smoothstep(7., 8.4, uMany) : 1.; float who = aC.a; if (who > .5 && (uSkiers < .5 || at > .5 || fract(sin(k * 12.99 + who * 78.2) * 43758.5) > .74)) keep = 0.;
  vec3 q = aV * uL.x * keep, N = normalize(t * aN.x + r * aN.z + vec3(0., aN.y, 0.)); q.x += q.y * .035 * sin(uT * 1.3 + k * 2.1); vP = vec3(A.x + O.x * uL.z, A.z + uL.y, A.y + O.y * uL.z) + t * q.x + r * q.z + vec3(0., q.y, 0.);
  vec3 c = aC.rgb; if (who > .5 && c.r > .98) c = c.g < .5 ? (c.b < .5 ? SHELL[int(lot(k, who) * 9.99)] : LEGS[int(lot(k + 31., who) * 5.99)]) : (c.b < .5 ? HEAD[int(lot(k + 57., who) * 5.99)] : PLANK[int(lot(k + 83., who) * 5.99)]); c = mix(c, vec3(.60, .64, .70), uShut); vC = lamp(mix(c, mix(vec3(.50, .64, .62), vec3(.66, .70, .76), uShut), uSoft * .30), N); gl_Position = uVP * vec4(vP, 1.);
}`;

// ---- a way over the mountain: one thick line with round joints, and marks that run along it
export const wayV = head + /* glsl */`
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aK; uniform vec4 uL; uniform mat4 uVP; uniform vec2 uRes; uniform float uW, uBias; out vec3 vL; out vec3 vK;
void main() {
  vec3 a = aA.xyz + vec3(0., aK.y * uL.y, 0.), b = aB.xyz + vec3(0., aK.z * uL.y, 0.); vec4 A = uVP * vec4(a, 1.), B = uVP * vec4(b, 1.); if (A.w < 2. && B.w < 2.) { gl_Position = vec4(2., 2., 2., 1.); vL = vK = vec3(0.); return; } A.w = max(A.w, 2.); B.w = max(B.w, 2.);
  vec2 p = A.xy / A.w * uRes * .5, q = B.xy / B.w * uRes * .5, d = q - p; float l = max(length(d), .01), w = uW * .5 + 1.5, e = aQ.x * 2. - 1.; d /= l; vec2 s = mix(p, q, aQ.x) + d * e * w + vec2(-d.y, d.x) * aQ.y * w; vec3 m = mix(a, b, aQ.x); float far = distance(uEye, m); vec4 Z = uVP * vec4(m + (uEye - m) / far * min(uBias * 1.35 + aK.w, far * .35), 1.);
  vL = vec3(aQ.x * l + e * w, aQ.y * w, l); vK = vec3(mix(aA.w, aB.w, aQ.x), aK.x, aK.y); gl_Position = vec4(s / (uRes * .5), Z.z / Z.w, 1.);
}`;
export const wayF = head + /* glsl */`in vec3 vL, vK; out vec4 o; uniform float uW, uPass, uT, uDash, uDpr;
void main() {
  float x = max(max(-vL.x, vL.x - vL.z), 0.), d = length(vec2(x, vL.y)), a = 1. - smoothstep(uW * .5 - .8, uW * .5 + .8, d); if (a < .01) discard; float t = vK.x / uDash; if (vK.y > 1.5) { if (fract(t * 2.4) > .55) discard; }
  if (uPass < .5) { o = vec4(mix(vec3(1.), vec3(.03, .05, .11), uNight), a * .96); return; }
  vec3 c = vK.y > .5 && vK.y < 1.5 ? mix(vec3(.05, .42, .30), vec3(.40, .88, .70), uNight) : vec3(.96, .31, .09); float m = fract(t - uT * .55), k = smoothstep(0., .10, m) * (1. - smoothstep(.10, .42, m)); c = mix(c, vec3(1., .93, .80), k * .85 * (1. - step(1.5, vK.y))); o = vec4(c, a);
}`;

// ---- the skier who shows where on a run you are
export const manV = head + steel + /* glsl */`layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; uniform mat4 uVP; uniform vec4 uMan, uRim; uniform vec3 uAlong, uUpward, uAcross; uniform vec2 uRes; uniform float uBias, uFlex; out vec3 vP, vC;
void main() {   // uFlex: how far he sinks into his knees; uRim: colour of the outline and its width, 0 for the skier himself
  vec3 v = aV; float knee = (v.y - .55) / .2; v.x += uFlex * .7 * exp(-knee * knee); v.y -= uFlex * smoothstep(.22, .86, v.y);
  vP = uMan.xyz + (uAlong * v.x + uUpward * v.y + uAcross * v.z) * uMan.w; vec3 N = normalize(uAlong * aN.x + uUpward * aN.y + uAcross * aN.z); float far = distance(uEye, vP); vec4 q = uVP * vec4(vP, 1.), B = uVP * vec4(vP + (uEye - vP) / far * min(uBias * 1.5 + uMan.w * 2., far * .4), 1.); q.z = B.z / B.w * q.w;
  if (uRim.a > 0.) { vec2 n = (uVP * vec4(N, 0.)).xy * uRes; q.xy += n / max(length(n), 1e-4) * uRim.a / uRes * 2. * q.w; vC = uRim.rgb; } else { vec3 c = lamp(aC, N) + aC * (.1 + .3 * uNight); float edge = 1. - abs(dot(N, (uEye - vP) / far)); vC = c + aC * .22 * edge * edge * edge; } gl_Position = q; }`;
export const manF = /* glsl */`precision highp float; in vec3 vP, vC; out vec4 o; void main() { o = vec4(vC, 1.); }`;
/** A soft shadow on the snow under him. */
export const blobV = head + /* glsl */`layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec4 uMan; uniform vec3 uAlong, uAcross; uniform float uBias; out vec2 vQ;
void main() { vQ = aQ; vec3 s = normalize(vec3(-uSun.x, 0., -uSun.z) + 1e-4) * .3 * smoothstep(.02, .2, uSun.y), p = uMan.xyz + (uAlong * (aQ.x * 1.3 + .08) + uAcross * aQ.y * .9 + s) * uMan.w; float far = distance(uEye, p); vec4 q = uVP * vec4(p, 1.), B = uVP * vec4(p + (uEye - p) / far * min(uBias * 1.5 + uMan.w * 1.5, far * .4), 1.); q.z = B.z / B.w * q.w; gl_Position = q; }`;
export const trackV = head + /* glsl */`layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uBias; out float vA;
void main() { vA = aP.w; float far = distance(uEye, aP.xyz); vec4 q = uVP * vec4(aP.xyz, 1.), B = uVP * vec4(aP.xyz + (uEye - aP.xyz) / far * min(uBias * 1.5 + 10., far * .4), 1.); q.z = B.z / B.w * q.w; gl_Position = q; }`;
export const trackF = /* glsl */`precision highp float; in float vA; out vec4 o; uniform float uFade; void main() { o = vec4(1., 1., 1., vA * vA * uFade); }`;
export const blobF = /* glsl */`precision highp float; in vec2 vQ; out vec4 o; uniform float uDark; void main() { float r = max(0., 1. - dot(vQ, vQ)); o = vec4(.03, .09, .24, uDark * r * r); }`;

// ---- names: little pictures of words, always facing the reader
export const nameV = head + /* glsl */`layout(location=0) in vec2 aQ; layout(location=1) in vec4 aP; layout(location=2) in vec4 aB; layout(location=3) in vec4 aU; layout(location=4) in float aR; uniform mat4 uVP; uniform vec2 uRes; uniform float uSnap; out vec2 vUv; out float vA;
void main() { vec4 c = uVP * vec4(aP.xyz, 1.); vec2 s = c.xy / c.w * uRes * .5 + aB.xy; s = mix(s, floor(s - aB.zw * .5 + .5) + aB.zw * .5, uSnap * step(abs(aR), .001)); vec2 e = (aQ - .5) * aB.zw; float k = cos(aR), n = sin(aR); s += vec2(e.x * k - e.y * n, e.x * n + e.y * k); gl_Position = c.w < 1. ? vec4(2., 2., 2., 1.) : vec4(s / (uRes * .5), 0., 1.); vUv = mix(aU.xy, aU.zw, vec2(aQ.x, 1. - aQ.y)); vA = aP.w; }`;
export const nameF = /* glsl */`precision highp float; precision highp sampler2D; in vec2 vUv; in float vA; out vec4 o; uniform sampler2D tNames; void main() { o = texture(tNames, vUv) * vA; }`;

export const skyV = /* glsl */`layout(location=0) in vec2 aP; uniform vec3 uFwd, uRight, uUp; out vec3 vD; void main() { vD = uFwd + uRight * aP.x + uUp * aP.y; gl_Position = vec4(aP, 1., 1.); }`;
export const skyF = head + /* glsl */`in vec3 vD; out vec4 o; uniform vec3 uTop, uDisc, uSunT, uMoonT, uPuff, uBelly; uniform float uStars, uVeil, uMoon, uPale; uniform vec3 uPaleC; uniform sampler2D tCloud; uniform vec4 uCl;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vD); float h = max(d.y, 0.), s = max(dot(d, uSunT), 0.), clear = 1., thick = 0.; vec3 c = mix(mix(uHaze, uHazeSun, pow(s, 5.)), uTop, 1. - exp(-h * 3.4));
  if (uStars > .01) { vec3 g = floor(d * 190.); float k = hash(g); c += vec3(.8, .88, 1.) * step(.9965, k) * uStars * smoothstep(.02, .3, h) * (.4 + .6 * hash(g + 3.)); }
  /* the moon, lit from where the sun really is */
  float m = dot(d, uMoonT); if (uMoon > .01 && m > .9998) { vec3 q = (d - uMoonT * m) / .00475; float r = dot(q, q); if (r < 1.) { vec3 n = normalize(q - uMoonT * sqrt(1. - r)); c = mix(c, vec3(.96, .96, .92), smoothstep(-.04, .14, dot(n, uSunT)) * uMoon * smoothstep(1., .86, r)); } }
  if (uCl.z > .02 && d.y > .003) { vec2 q = (uEye.xz + d.xz / d.y * max(800., 4700. - uEye.y) + uCl.xy) / 15000.; float n = texture(tCloud, q).r + (texture(tCloud, q * 3.7 + .31).r - .5) * .13, th = 1. - uCl.z * 1.04, w = smoothstep(th - .04, th + .22, n), f = smoothstep(.003, .09, d.y); vec3 k = mix(mix(uPuff, uHazeSun, pow(s, 7.) * .8), uBelly, smoothstep(.15, 1., w)); c = mix(c, mix(uHaze, k, f), w * mix(.55, .96, f)); clear = 1. - w; thick = smoothstep(th + .1, th + .5, n); }
  c += uDisc * (smoothstep(.999984, .999991, s) * 2.6 * clear + (pow(s, 1400.) * .85 + pow(s, 60.) * .15) * (.12 + .88 * clear)) + uHazeSun * uGold * pow(s, 9.) * .30; c = mix(c, uHaze, uVeil);
  /* behind clouds the sun still shows: a pale, soft disc with a glow around it, that thicker clouds dim as they drift by */
  if (uPale > .001 && s > .9) { float r = acos(min(s, 1.)) * 57.3, k = uPale * (1. - clear * (1. - uVeil)) * mix(1., .55, thick); c = mix(c, uPaleC, k * (.62 * (1. - smoothstep(1.2, 2.3, r)) + .30 * exp(-r * r / 14.) + .22 * exp(-r / 7.))); }
  o = vec4(calm(c), 1.);
}`;

// ---- snow and rain in the air: a box of flakes in front of the eye that stays put in the world while you look around
export const fallV = head + /* glsl */`
layout(location=0) in vec2 aQ; layout(location=1) in vec4 aS; uniform mat4 uVP; uniform vec2 uRes; uniform vec3 uMove, uAhead, uDrift; uniform float uBox, uT, uWet, uDpr; out vec2 vQ; out float vA;
void main() {
  vec3 u = fract(aS.xyz + uMove - uAhead) - .5; float edge = 1. - smoothstep(.40, .5, max(abs(u.x), max(abs(u.y), abs(u.z)))); u += uAhead; u.xz += (1. - uWet) * .010 * sin(uT * vec2(1.3, 1.1) + aS.w * vec2(41., 63.)); vec3 p = uEye + u * uBox; vec4 c = uVP * vec4(p, 1.), b = uVP * vec4(p - uDrift * uBox * .05, 1.);
  if (c.w < uBox * .03 || b.w < 1. || edge < .01) { gl_Position = vec4(2., 2., 2., 1.); vQ = vec2(0.); vA = 0.; return; }
  float near = uBox * .30 / c.w, r = clamp((1.7 + 2.3 * aS.w) * near, 1.1, 8.) * uDpr; vec2 s = c.xy / c.w * uRes * .5, t = b.xy / b.w * uRes * .5 - s; float l = max(length(t), .01); vec2 along = t / l, side = vec2(-along.y, along.x);
  vec2 e = uWet > .5 ? along * (aQ.y * .5 + .5) * min(l, 60. * uDpr) + side * aQ.x * .75 * uDpr * clamp(near, .7, 1.6) : aQ * (r + uDpr); gl_Position = vec4((s + e) / (uRes * .5) * c.w, c.z, c.w); vQ = aQ; vA = edge * smoothstep(.03, .10, c.w / uBox) * (uWet > .5 ? .42 : .62 + .38 * aS.w);
}`;
export const fallF = head + /* glsl */`in vec2 vQ; in float vA; out vec4 o; uniform float uWet; uniform vec3 uFlake; void main() { float r = length(vQ); if (uWet > .5) { float a = vA * (1. - abs(vQ.x)) * (.5 - .5 * vQ.y); o = vec4(uFlake * a, a); return; } float a = 1. - smoothstep(.35, .85, r), rim = (1. - smoothstep(.62, 1., r)) * .42; o = vec4((uFlake * a + uHaze * vec3(.52, .60, .74) * rim * (1. - a)) * vA, (a + rim * (1. - a)) * vA); }`;
