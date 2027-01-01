// The scene at the top of the Weather section: Deer Valley from above the Jordanelle, drawn from the real ground and trees, in the light and weather of any moment.
import { program, texture } from './gl.js';
import { VS, FS } from './skyshade.js';
import { sunAt, moonAt } from '../lib/model/sun.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Colours of a clear sky by the height of the sun (degrees): overhead, halfway down, at the horizon, the glow around the sun, what the sky sheds on the snow, and the sunlight itself. */
const SKY = [
  [-18, [0.0055, 0.0115, 0.034], [0.010, 0.021, 0.058], [0.019, 0.036, 0.084], [0, 0, 0], [0.033, 0.055, 0.114], [0, 0, 0]],
  [-11, [0.0065, 0.0150, 0.049], [0.014, 0.030, 0.090], [0.044, 0.058, 0.136], [0.060, 0.030, 0.026], [0.042, 0.068, 0.144], [0, 0, 0]],
  [-6, [0.0095, 0.023, 0.080], [0.027, 0.046, 0.150], [0.170, 0.105, 0.165], [0.560, 0.190, 0.075], [0.080, 0.100, 0.200], [0, 0, 0]],
  [-2.5, [0.0135, 0.036, 0.122], [0.052, 0.082, 0.230], [0.400, 0.220, 0.225], [1.050, 0.370, 0.115], [0.150, 0.170, 0.300], [0.10, 0.018, 0.004]],
  [0.5, [0.019, 0.053, 0.170], [0.082, 0.128, 0.310], [0.560, 0.360, 0.310], [1.150, 0.480, 0.150], [0.200, 0.240, 0.380], [1.25, 0.34, 0.085]],
  [4, [0.024, 0.074, 0.225], [0.100, 0.190, 0.405], [0.600, 0.520, 0.490], [0.950, 0.500, 0.200], [0.240, 0.315, 0.480], [1.75, 0.86, 0.34]],
  [10, [0.027, 0.090, 0.272], [0.105, 0.232, 0.475], [0.500, 0.600, 0.720], [0.340, 0.245, 0.150], [0.255, 0.362, 0.540], [1.72, 1.20, 0.71]],
  [20, [0.029, 0.098, 0.290], [0.105, 0.250, 0.505], [0.440, 0.610, 0.800], [0.130, 0.120, 0.100], [0.262, 0.380, 0.566], [1.70, 1.38, 1.00]],
  [45, [0.028, 0.096, 0.290], [0.100, 0.245, 0.505], [0.430, 0.610, 0.810], [0.140, 0.140, 0.120], [0.270, 0.388, 0.572], [1.70, 1.48, 1.17]],
];
const GREY = [[-14, [0.030, 0.043, 0.078]], [-7, [0.050, 0.068, 0.116]], [-3, [0.115, 0.130, 0.190]], [2, [0.184, 0.206, 0.270]], [10, [0.246, 0.286, 0.352]], [30, [0.284, 0.330, 0.400]]];
const among = (T, el) => { let k = 1; while (k < T.length - 1 && T[k][0] < el) k++; const a = T[k - 1], b = T[k], t = clamp((el - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((v, i) => blend(v, b[i + 1], t)); };

/** Soft noise that repeats without a seam, for clouds. */
function noise(n = 256) {
  const a = new Float32Array(n * n); let seed = 20270101; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [cells, w] of [[6, 0.5], [13, 0.27], [27, 0.145], [55, 0.085]]) { const g = Float32Array.from({ length: cells * cells }, rnd); for (let y = 0; y < n; y++) { const v = (y / n) * cells, j = v | 0, e = v - j, t = e * e * e * (e * (6 * e - 15) + 10), j1 = (j + 1) % cells; for (let x = 0; x < n; x++) { const u = (x / n) * cells, i = u | 0, f = u - i, s = f * f * f * (f * (6 * f - 15) + 10), i1 = (i + 1) % cells; a[y * n + x] += w * ((g[j * cells + i] * (1 - s) + g[j * cells + i1] * s) * (1 - t) + (g[j1 * cells + i] * (1 - s) + g[j1 * cells + i1] * s) * t); } } }
  let lo = 9, hi = -9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } return Uint8Array.from(a, (v) => Math.round((255 * (v - lo)) / (hi - lo)));
}
const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error(src)); i.src = src; });

/** Real snowfall comes out of a closed sky, whatever share of clouds the forecast gives for the hour. */
const closed = (cloud, wet) => clamp(Math.max(cloud, 0.99 * smooth(0.12, 0.7, wet)), 0, 1);
/** What the moment `ms` with the weather `w` {cloud 0..1, snow, rain (mm/h), wind (mph), dir, rh, top (F)} looks like, as numbers for the shader. */
export function scene(ms, w, { fresh = 0, cover = 1 } = {}) {
  const s = sunAt(ms), m = moonAt(ms), wet = w.snow + w.rain, c = closed(w.cloud, wet), [top, mid, hor, glow, amb, sun] = among(SKY, s.el), [grey] = among(GREY, s.el);
  const night = smooth(-1.5, -8, s.el), moon = m.lit * smooth(-4, -9, s.el) * smooth(0, 9, m.el) * (1 - 0.9 * smooth(0.5, 1, c)), snow = clamp(w.snow / 2.6, 0, 1), rain = clamp(w.rain / 2.2, 0, 1);
  // air is full of ice sooner than it is full of water: what the humidity means at this temperature
  const ice = w.rh == null ? 0 : w.rh * Math.exp(0.0098 * Math.max(0, (32 - w.top) / 1.8)), cap = smooth(97.5, 102, ice) * smooth(0.6, 0.9, c);
  const toward = ((w.dir + 180 - 340) * Math.PI) / 180;   // the picture looks west, so north is to the right
  return {
    uSun: [s.az, s.el], uSunC: sun, uTop: blend(top, top.map((v, i) => v + [0.004, 0.0075, 0.016][i]), moon), uMid: blend(mid, mid.map((v, i) => v + [0.006, 0.011, 0.022][i]), moon), uHor: hor, uGlow: glow, uAmb: amb, uGray: grey,
    uMoon: [m.az, m.el, m.lit, moon], uAir: [c, wet > 0.03 ? 2.0e-5 + 3.3e-4 * Math.min(1.1, wet / 3) ** 1.1 : 0, cap, 0], uFall: [w.snow > 0.04 ? 0.16 + 0.84 * snow : 0, w.rain > 0.08 ? 0.25 + 0.75 * rain : 0, clamp((Math.cos(toward) * w.wind) / 42, -1, 1), 0],
    uLand: [fresh, cover, 0, night],
  };
}

/** One scene on its way to another: every number glides, the sun and the moon by the shortest way round. */
export function between(a, b, k) { const o = {}; for (const q in a) { o[q] = a[q].map ? a[q].map((v, i) => mix(v, b[q][i], k)) : mix(a[q], b[q], k); } for (const q of ['uSun', 'uMoon']) o[q][0] = (a[q][0] + (((b[q][0] - a[q][0] + 540) % 360) - 180) * k + 360) % 360; return o; }
const shown = (c) => { const v = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0, 1); return Math.round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
/** The colour of the sky at a moment, as [r, g, b] overhead, halfway down, and at the horizon. `c` is the share of clouds, `mm` how much snow and rain falls in an hour. */
export function tint(ms, c = 0, mm = 0) {
  const el = sunAt(ms).el, [top, mid, hor, glow] = among(SKY, el), [grey] = among(GREY, el), wet = mm > 0.12, k = closed(c, mm) ** 1.35 * 0.94;
  return [blend(top, grey.map((v) => v * 0.52), k), blend(mid, grey.map((v) => v * (wet ? 0.92 : 0.78)), k), blend(hor.map((v, i) => v * 0.8 + glow[i] * 0.3), grey.map((v) => v * (wet ? 1.28 : 1.04)), k)].map((q) => q.map(shown));
}

/** Starts the picture on a canvas. `looks(w, h)` says for a size in css pixels where to look: {az, per (pixels a degree), down (pixels from the top to the horizon), words: [x, y, half width, half height]}. */
export async function openSky(canvas, { view, light, looks, ready = null, still = false }) {
  const [a, b] = await Promise.all([picture(view), picture(light)]), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) throw new Error('no WebGL 2');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const grey = (img) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); while (gl.getError()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img); if (gl.getError()) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const P = program(gl, VS, FS, 'sky'), U = { uA: grey(a), uB: grey(b), uN: texture(gl, 'r8', 256, 256, noise(), { repeat: true, mips: true }) }, buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  let w = 0, h = 0, sharp = 1, ease = 1, L = null, now = null, raf = 0, last = 0, drew = 0, clock = 40, drift = 0, slow = 0, seen = true, on = true, stale = false, quick = true;
  function size() { const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch || !(ready?.() ?? true)) return false; w = cw; h = ch; sharp = Math.min(2, devicePixelRatio || 1) * ease; const pw = Math.round(w * sharp), ph = Math.round(h * sharp); if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; } L = looks(w, h); return true; }
  function draw() { if (!now || (!w && !size()) || gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); now.uAir[3] = drift; now.uFall[3] = clock; P.set({ uRes: [w, h, canvas.width / w], uLook: [L.az, L.per, L.down], uWords: L.words }, now, U); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const lively = () => !still && now && (now.uFall[0] > 0 || now.uFall[1] > 0 || (now.uAir[0] > 0.05 && now.uAir[0] < 0.995));
  /** One beat: snow and rain fall at full speed where the machine keeps up, clouds drift at half of it, and a clear sky is painted once. A slow machine first gets fewer pictures, then smaller ones. */
  function beat(t) {
    raf = 0; if (!on || !seen || document.hidden) { last = 0; return; } const dt = last ? Math.min(100, t - last) : 16; last = t; clock += dt / 1000; drift += (dt / 1000) * 0.00042 * (0.5 + Math.abs(now?.uFall[2] ?? 0) * 2.4) * (now?.uFall[2] < 0 ? 1 : -1);
    if (stale || t - drew > (quick && (now.uFall[0] > 0 || now.uFall[1] > 0) ? 12 : 30)) { draw(); drew = t; stale = false; slow = slow * 0.94 + dt * 0.06; if (quick && slow > 23) { quick = false; slow = 16; } else if (slow > 42 && ease > 0.62) { ease *= 0.82; slow = 20; if (size()) draw(); /* a new size wipes the sheet */ } }
    if (lively()) raf = requestAnimationFrame(beat); else last = 0;
  }
  const wake = () => { if (!raf && on) raf = requestAnimationFrame(beat); };
  const eye = new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) wake(); }), ro = new ResizeObserver(() => { if (size()) { draw(); wake(); } }); eye.observe(canvas); ro.observe(canvas); const back = () => { if (!document.hidden) wake(); }; document.addEventListener('visibilitychange', back);
  return {
    gl, set(s) { now = s; stale = true; wake(); }, at: (t, d) => { clock = t; drift = d; draw(); }, look: () => L,
    /** Puts the brush down while nobody is looking, and takes it up again. */
    rest(v) { on = !v; if (on) { w = 0; if (size()) draw(); wake(); } else { cancelAnimationFrame(raf); raf = 0; } },
    close() { on = false; cancelAnimationFrame(raf); eye.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', back); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
