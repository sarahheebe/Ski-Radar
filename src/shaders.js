// Light, snow, runs, trees and sky, written for WebGL 2.
export const common = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 uSun, uSunCol, uSky, uHaze, uHazeSun, uEye; uniform float uNight, uFogD; uniform vec4 uMap;
vec3 haze(vec3 c, vec3 p) { vec3 v = p - uEye; float d = length(v), a = 1. - exp(-pow(d * uFogD, 1.35)); float s = pow(max(dot(v / d, uSun), 0.), 6.); return mix(c, mix(uHaze, uHazeSun, s), a); }
`;
export const heights = /* glsl */`
uniform sampler2D tH; uniform vec2 uHN;
float hAt(ivec2 c) { return texelFetch(tH, clamp(c, ivec2(0), ivec2(uHN) - 1), 0).r; }
float ground(vec2 p) { vec2 q = (p - uMap.xy) / uMap.zw * (uHN - 1.); ivec2 i = ivec2(floor(q)); vec2 f = q - vec2(i); return mix(mix(hAt(i), hAt(i + ivec2(1, 0)), f.x), mix(hAt(i + ivec2(0, 1)), hAt(i + ivec2(1, 1)), f.x), f.y); }
`;

export const terrainV = common + heights + /* glsl */`
in vec3 position; in vec2 tile; uniform mat4 projectionMatrix, viewMatrix; uniform float uStep; out vec3 vP;
void main() { ivec2 c = min(ivec2(tile + position.xy * uStep), ivec2(uHN) - 1); vec2 p = uMap.xy + vec2(c) / (uHN - 1.) * uMap.zw; vP = vec3(p.x, hAt(c) - position.z * (12. + 10. * uStep), p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;

export const terrainF = common + /* glsl */`
in vec3 vP; out vec4 o; uniform sampler2D tN, tShade, tEdge, tZone, tState, tGround; uniform vec2 uPN, uSel, uHov; uniform float uFocus, uT, uRunsOn;
vec4 st(float z) { int i = int(z + .5); return texelFetch(tState, ivec2(i & 255, i >> 8), 0); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main() {
  vec2 uv = (vP.xz - uMap.xy) / uMap.zw; vec4 n4 = texture(tN, uv); vec2 nn = n4.rg * 2. - 1.; vec3 N = normalize(vec3(nn.x, sqrt(max(.04, 1. - dot(nn, nn))), nn.y));
  float dist = distance(uEye, vP), mpp = max(fwidth(vP.x), fwidth(vP.z)); 
  float near = 1. - smoothstep(300., 1600., dist); if (near > 0.) { float a = noise(vP.xz * .22), b = noise(vP.xz * .22 + vec2(.35, 0.)), c = noise(vP.xz * .22 + vec2(0., .35)); N = normalize(N + vec3(a - b, 0., a - c) * .22 * near); }
  float shade = texture(tShade, uv).r, lam = max(dot(N, uSun), 0.) * shade, open = n4.b, tree = n4.a;
  vec3 gr = texture(tGround, uv).rgb;
  vec3 alb = vec3(.915, .945, .985) * (.97 + .05 * noise(vP.xz * .012)); alb = mix(alb, vec3(.115, .185, .19), tree * mix(.80, .52, near)); alb = mix(alb, vec3(.60, .63, .68), gr.g * .55 * (1. - uNight * .4)); 
  vec3 lig = uSunCol * lam + uSky * (.42 + .58 * open) * (.8 + .2 * N.y); vec3 col = alb * lig;
  if (gr.r > .02) { vec3 V = normalize(uEye - vP), h = normalize(V + uSun); vec3 w = mix(vec3(.16, .30, .46), vec3(.62, .75, .88), .55) * lig + uSunCol * pow(max(h.y, 0.), 260.) * .5; col = mix(col, w, gr.r); }
  // fine height lines, only when close enough to help
  float hc = vP.y / 25., hw = fwidth(hc); col *= 1. - .055 * (1. - smoothstep(0., 1.4, abs(fract(hc - .5) - .5) / max(hw, 1e-4))) * (1. - smoothstep(.06, .22, hw)) * (1. - tree);
  if (uRunsOn > .5 && uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) {
    float e = (texture(tEdge, uv).r * 255. - 128.) / 8.; ivec2 rc = ivec2(uv * (uPN - 1.) + .5); vec4 zf = texelFetch(tZone, rc, 0) * 255.; float zi = floor(zf.r + .5) + floor(zf.g + .5) * 256.;
    if (zi < 65000. && e < 15.) {
      vec4 a = st(zi), b = st(zi + 1.), c = mix(a, b, zf.b / 255.); float on = step(.2, a.a), aa = clamp(mpp * .8, .12, 9.), wide = clamp(mpp * 1.1, .7, 12.);
      float sel = step(uSel.x - .5, zi) * step(zi, uSel.y + .5), hov = step(uHov.x - .5, zi) * step(zi, uHov.y + .5), dim = uFocus * (1. - sel) * (1. - hov * .6);
      float fill = 1. - smoothstep(-aa, aa, e), rim = 1. - smoothstep(wide - aa, wide + aa, abs(e + wide * .5));
      float pass = a.a > .8 ? .045 * sin(e * 1.25) * (1. - smoothstep(.25, .9, mpp)) : 0.;
      float thin = smoothstep(1.2, 5., mpp); vec3 lit = c.rgb * (mix(mix(.80, .96, thin), .95, uNight) + mix(.26, .1, thin) * lam * (1. - uNight) + pass); 
      vec3 body = mix(col, mix(lit, col * vec3(.86, .9, .97), (1. - on) * .82), fill * mix(.97, .5, dim));
      vec3 ink = mix(c.rgb * .42, vec3(.86, .93, 1.), uNight * .55); ink = mix(ink, vec3(.52, .60, .70), 1. - on);
      col = mix(body, ink, rim * mix(.6, .2, dim) * mix(.6, 1., on) * (1. - .92 * smoothstep(1.6, 4.5, mpp)));
      col += c.rgb * uNight * on * exp(-max(e, 0.) * .22) * (1. - fill) * .42 * (1. - dim);
      float w = max(wide * 2.4, .9), pick = max(sel, hov * .8), band = smoothstep(-w - aa, -w + aa, e) * fill, line = smoothstep(-w * 1.5 - aa, -w * 1.5 + aa, e) * (1. - smoothstep(-w - aa, -w + aa, e));
      col = mix(col, mix(vec3(.04, .17, .60), vec3(1.), uNight), band * pick); col = mix(col, mix(vec3(1.), vec3(.05, .10, .24), uNight), line * pick * .85);
    }
  }
  o = vec4(haze(col, vP), 1.);
}`;

export const farV = common + /* glsl */`in vec3 position; in vec3 normal; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const farF = common + /* glsl */`in vec3 vP, vN; out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
uniform float uLake;
void main() { vec3 N = normalize(vN); float q = noise(vP.xz * .0021) * .42 + noise(vP.xz * .0074) * .30 + noise(vP.xz * .023) * .28; float w = smoothstep(.44, .60, q - N.z * .55 + (1. - N.y) * .35 - .02) * (1. - smoothstep(2900., 3200., vP.y)) * smoothstep(1950., 2150., vP.y);
  vec3 a = mix(vec3(.915, .945, .985), vec3(.115, .185, .19), w * .74); a = mix(a, vec3(.5, .52, .56), smoothstep(.30, .5, 1. - N.y) * .5); vec3 c = a * (uSunCol * max(dot(N, uSun), 0.) + uSky * .92); float lake = (1. - smoothstep(3., 6., abs(vP.y - uLake))) * smoothstep(.9975, .9995, N.y); c = mix(c, vec3(.45, .58, .72) * (uSunCol * max(uSun.y, 0.) + uSky), lake); o = vec4(haze(c, vP), 1.); }`;

export const treeV = common + heights + /* glsl */`
in vec3 position; in vec3 normal; in vec4 inst; uniform mat4 projectionMatrix, viewMatrix; uniform sampler2D tShade; uniform float uGrow; out vec3 vP, vN; out float vS, vK, vY;
void main() {
  float hgt = floor(inst.z), seed = fract(inst.z) * 1.6, asp = inst.w; vec2 p = inst.xy; float g = ground(p); hgt *= .5 * (.86 + .28 * seed); float r = mix(.17 * hgt + .75, .15 * hgt + .55, asp) * uGrow; float a = seed * 40.; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec3 q = position; q.xz = R * q.xz; vN = vec3(R * normal.xz, normal.y).xyz; vN = vec3(vN.x, normal.y, vN.y); q.xz *= r * mix(1., mix(.55, 1.15, smoothstep(0., .45, position.y)), asp); vY = position.y; q.y = q.y * hgt * mix(1., .92, asp) - .4; vP = vec3(p.x + q.x, g + q.y, p.y + q.z);
  vS = texture(tShade, (p - uMap.xy) / uMap.zw).r; vS = max(vS, texture(tShade, (p + uSun.xz * hgt * 1.2 - uMap.xy) / uMap.zw).r * smoothstep(.3, 1., position.y)); vK = asp + seed * .5; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
}`;
export const treeF = common + /* glsl */`in vec3 vP, vN; in float vS, vK, vY; out vec4 o;
void main() { vec3 N = normalize(vN); float asp = step(1., vK), s = fract(vK) * 2.; vec3 c = mix(mix(vec3(.045, .105, .095), vec3(.085, .16, .125), s), mix(vec3(.40, .375, .35), vec3(.50, .47, .44), s), asp); float snow = smoothstep(.35, 1.05, vY + N.y * .35 - .1) * mix(.42, .28, asp) + max(N.y, 0.) * .12; c = mix(c, vec3(.88, .92, .97), snow);
  float l = max(dot(N, uSun) * .75 + .25, 0.) * vS; vec3 col = c * (uSunCol * l + uSky * (.5 + .5 * vY)); o = vec4(haze(col, vP), 1.); }`;

export const solidV = common + /* glsl */`in vec3 position; in vec3 normal; in vec3 color; uniform mat4 projectionMatrix, viewMatrix; uniform sampler2D tShade; out vec3 vP, vN, vC; out float vS; void main() { vP = position; vN = normal; vC = color; vS = texture(tShade, (position.xz - uMap.xy) / uMap.zw).r; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
export const solidF = common + /* glsl */`in vec3 vP, vN, vC; in float vS; out vec4 o; void main() { vec3 N = normalize(vN); vec3 c = vC * (uSunCol * max(dot(N, uSun), 0.) * vS + uSky); float w = step(abs(N.y), .5) * step(.45, fract(vP.y * .31)) * step(.4, fract((vP.x + vP.z) * .19)); c += vec3(1., .72, .38) * w * uNight * .75; o = vec4(haze(c, vP), 1.); }`;

export const lineV = common + /* glsl */`in vec3 position; in vec3 a, b; in vec2 k; uniform mat4 projectionMatrix, viewMatrix; uniform vec2 uRes; uniform float uW; out vec2 vK; out vec3 vP;
void main() { vec4 A = projectionMatrix * viewMatrix * vec4(a, 1.), B = projectionMatrix * viewMatrix * vec4(b, 1.); if (A.w < 1. && B.w < 1.) { gl_Position = vec4(2., 2., 2., 1.); return; } A.w = max(A.w, 1.); B.w = max(B.w, 1.); vec2 d = B.xy / B.w - A.xy / A.w; d *= uRes; d = normalize(d + 1e-5); vec4 p = mix(A, B, position.x); vP = mix(a, b, position.x); p.xy += vec2(-d.y, d.x) * position.y * uW * k.y / uRes * p.w; p.z -= .0006 * p.w; vK = k; gl_Position = p; }`;
export const lineF = common + /* glsl */`in vec2 vK; in vec3 vP; out vec4 o; uniform vec3 uInk; void main() { vec3 c = mix(uInk, vec3(.62, .67, .74), step(.5, vK.x)); o = vec4(haze(c, vP), mix(.92, .5, step(.5, vK.x))); }`;
export const chairV = common + /* glsl */`in vec3 position; uniform mat4 projectionMatrix, viewMatrix; uniform float uPt; out vec3 vP; void main() { vP = position; vec4 p = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(uPt * 3.4 / -p.z, 1.6, 15.); gl_Position.z -= .0008 * gl_Position.w; }`;
export const chairF = common + /* glsl */`in vec3 vP; out vec4 o; uniform vec3 uInk; void main() { vec2 q = gl_PointCoord * 2. - 1.; if (max(abs(q.x), abs(q.y)) > .82) discard; o = vec4(haze(uInk, vP), 1.); }`;

export const skyV = /* glsl */`precision highp float; in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
export const skyF = common + /* glsl */`in vec3 vD; out vec4 o; uniform vec3 uTop; uniform float uCloud, uStars;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() { vec3 d = normalize(vD); float h = max(d.y, 0.); float s = max(dot(d, uSun), 0.); vec3 c = mix(mix(uHaze, uHazeSun, pow(s, 6.)), uTop, 1. - exp(-h * 3.4)); c += uSunCol * (pow(s, 900.) * 1.6 + pow(s, 60.) * .10) * (1. - uCloud * .85) * (1. - uNight * .7); 
  if (uStars > .01) { vec3 g = floor(d * 190.); float k = hash(g); c += vec3(.8, .88, 1.) * step(.9965, k) * uStars * smoothstep(.02, .3, h) * (.4 + .6 * hash(g + 3.)) * (1. - uCloud); } o = vec4(c, 1.); }`;

/** Shadows: every spot looks toward the sun and asks whether ground or trees stand in the way. */
export const shadeV = /* glsl */`in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
export const shadeF = /* glsl */`precision highp float; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D tR, tW, tT; uniform vec3 uDir; uniform vec4 uMap, uWide; uniform float uTan; uniform int uSteps;
float gh(vec2 p) { vec2 q = (p - uMap.xy) / uMap.zw; if (q.x > .001 && q.y > .001 && q.x < .999 && q.y < .999) return texture(tR, q).r; return texture(tW, (p - uWide.xy) / uWide.zw).r; }
void main() { vec2 p = uMap.xy + vUv * uMap.zw; float h0 = gh(p) + 1.5, d = 7., lit = 1.; for (int i = 0; i < uSteps; i++) { vec2 q = p + uDir.xz * d; float g = gh(q); vec2 u = (q - uMap.xy) / uMap.zw; float t = d < 260. ? texture(tT, u).r * 102. : 0., need = h0 + d * uTan, soft = .6 + d * .012; lit = min(lit, clamp((need - g) / soft + .5, 0., 1.)); if (t > 2.) lit = min(lit, .16 + .84 * clamp((need - g - t) / (1.5 + soft) + .5, 0., 1.)); if (lit < .01) break; d *= 1.085; d += 2.5; if (need > 900.) break; } o = vec4(lit, 0., 0., 1.); }`;
