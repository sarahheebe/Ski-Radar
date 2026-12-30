// Moving around: grab the mountain and it follows the hand exactly; let go and it glides to a stop. Double-click and drag tilts and turns it. Zoom keeps whatever is under
// the pointer in place, and the eye rides on softened ground, so it never bobs over bumps.
import { perspective, lookAt, multiply } from './gl.js';
import { hand } from './wheel.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180, turn = (d) => ((((d % 360) + 540) % 360) - 180);
const BOX = [-1500, -100, 6900, 6600], NEAR = 230, STEEP = [1.5, 82]; let FAR = 15000;

export function createCamera({ canvas, W, still, onStart }) {
  const c = { x: 2700, z: 2900, d: 9000, az: 0, pol: 58, y: 2450 }, size = [1, 1], inset = { l: 0, r: 0, t: 0, b: 0 }, now = { l: 0, r: 0, t: 0, b: 0 };
  let fov = 38 * RAD, pitch = 58, fly = null, zoom = 0, anchor = null, vx = 0, vz = 0, spin = 0, lean = 0, moving = false, eye = [0, 0, 0], VP = new Float32Array(16), view = VP, proj = VP, first = true;
  const V = { fwd: [0, 0, 0], right: [0, 0, 0], up: [0, 0, 0] };

  /** Steepest look that still keeps the eye out of the ground, and ridges out of the way. */
  function clear(x, z, y, d, az, pol) {
    const ok = (p) => { const s = Math.sin(p * RAD) * d, h = Math.cos(p * RAD) * d, ex = Math.sin(az * RAD), ez = -Math.cos(az * RAD); for (const f of [1, 0.8, 0.6, 0.42]) if (y + h * f < W.roof(x + ex * s * f, z + ez * s * f) + (f === 1 ? 22 : 6)) return false; return true; };
    if (ok(pol)) return pol; let a = 0, b = pol; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; } return a;
  }
  function build() {
    const p = pitch * RAD, s = Math.sin(p), a = c.az * RAD, w = size[0], h = size[1], fw = Math.max(200, w - now.l - now.r), fh = Math.max(160, h - now.t - now.b);
    eye = [c.x + c.d * s * Math.sin(a), c.y + c.d * Math.cos(p), c.z - c.d * s * Math.cos(a)]; const e2 = pitch < 0.6 ? [eye[0] + Math.sin(a) * 0.01 * c.d, eye[1], eye[2] - Math.cos(a) * 0.01 * c.d] : eye;
    fov = clamp(38 * (fw / fh < 1 ? 1.18 : 1), 30, 50) * RAD; view = lookAt(e2, [c.x, c.y, c.z]); eye = e2; proj = perspective(fov, w / h, clamp(c.d * 0.035, 5, 110), 64000, (now.l - now.r) / w, (now.b - now.t) / h); VP = multiply(proj, view);
    V.right = [view[0], view[4], view[8]]; V.up = [view[1], view[5], view[9]]; V.fwd = [-view[2], -view[6], -view[10]];
  }
  /** The direction from the eye through a spot on the window. */
  const through = (px, py) => { const t = Math.tan(fov / 2), nx = (px / size[0]) * 2 - 1 - (now.l - now.r) / size[0], ny = 1 - (py / size[1]) * 2 - (now.b - now.t) / size[1], a = nx * t * (size[0] / size[1]), b = ny * t, v = [0, 1, 2].map((i) => V.fwd[i] + V.right[i] * a + V.up[i] * b), l = Math.hypot(...v); return v.map((q) => q / l); };
  /** Where that line first meets the ground: [x, z, distance, height]. */
  function hit(px, py) { const v = through(px, py); let d = 20, p = d; for (let k = 0; k < 260; k++) { const x = eye[0] + v[0] * d, y = eye[1] + v[1] * d, z = eye[2] + v[2] * d, g = y - W.at(x, z); if (g < 0) { let a = p, b = d; for (let q = 0; q < 12; q++) { const m = (a + b) / 2; if (eye[1] + v[1] * m < W.at(eye[0] + v[0] * m, eye[2] + v[2] * m)) b = m; else a = m; } const X = eye[0] + v[0] * b, Z = eye[2] + v[2] * b; return [X, Z, b, W.at(X, Z)]; } p = d; d += Math.max(4, g * 0.6); if (d > 42000) return null; } return null; }
  /** Slides the mountain so that spot `g` lies under the window position again. */
  function hold(g, px, py) { const v = through(px, py), drop = eye[1] - g[3], reach = c.d * 3.2; let t = v[1] < -0.02 ? drop / -v[1] : reach; t = clamp(t, 0, reach); const dx = g[0] - (eye[0] + v[0] * t), dz = g[1] - (eye[2] + v[2] * t), l = Math.hypot(dx, dz), m = c.d * 0.8, k = l > m ? m / l : 1; c.x += dx * k; c.z += dz * k; return [dx * k, dz * k]; }
  const settle = () => { c.x = clamp(c.x, BOX[0], BOX[2]); c.z = clamp(c.z, BOX[1], BOX[3]); c.d = clamp(c.d, NEAR, FAR); c.pol = clamp(c.pol, ...STEEP); };

  let lure = null, turnedAt = -1e9; const turned = () => (turnedAt = performance.now());   /* something moving that the view stays with; when a hand last turned the view */
  function go(to, ms = 1000, slow = false) {
    vx = vz = spin = lean = zoom = 0; aim = lure = null; const a = { ...c, pol: pitch }, b = { ...a, ...to }; b.x = clamp(b.x, BOX[0], BOX[2]); b.z = clamp(b.z, BOX[1], BOX[3]); b.d = clamp(b.d, NEAR, FAR); b.az = a.az + turn(b.az - a.az);
    if (still || ms <= 0) { Object.assign(c, b); fly = null; first = true; return; } const far = Math.hypot(b.x - a.x, b.z - a.z); fly = { a, b, t: 0, ms: slow ? ms : clamp(ms * (0.75 + far / 9000), 260, 1500), hop: clamp((far - c.d * 0.5) * 0.25, 0, 1400) };
  }

  // ---- hands
  // a drag moves the mountain; a double click held down and dragged tilts and turns it
  const P = new Map(); let mode = null, grab = null, stamp = 0, two = null, tap = null, stop = 0, at = [0, 0], lastTap = null, aim = null;
  const local = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const touchState = () => { const [a, b] = [...P.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, l: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, g: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD, a: a.slice(), b: b.slice() }; };
  function start(e) {
    canvas.setPointerCapture?.(e.pointerId); P.set(e.pointerId, local(e)); fly = aim = lure = null; vx = vz = spin = lean = zoom = 0; if (pitch < c.pol) c.pol = pitch; onStart?.(); const [x, y] = local(e); stop = 0;
    if (P.size === 1) { const again = lastTap && e.button === 0 && e.timeStamp - lastTap.at < 420 && Math.hypot(x - lastTap.x, y - lastTap.y) < 26; mode = again || (e.pointerType !== 'touch' && (e.button === 2 || e.button === 1 || e.ctrlKey || e.shiftKey || e.metaKey)) ? 'orbit' : 'pan'; grab = hit(x, y); tap = { x, y, t: e.timeStamp, mode, twice: !!again }; stamp = performance.now(); at = [x, y]; lastTap = null; }
    else if (P.size === 2) { mode = 'two'; two = touchState(); two.from = touchState(); two.kind = null; grab = hit(two.x, two.y); tap = null; }
  }
  function move(e) {
    if (!P.has(e.pointerId)) return; const was = P.get(e.pointerId), p = local(e); P.set(e.pointerId, p); if (P.size === 1) at = p; const t = performance.now(), dt = Math.max(1, t - stamp);
    if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > (e.pointerType === 'touch' ? 9 : 5)) tap = null;
    if (mode === 'orbit') { if (!tap) { turned(); c.az += (p[0] - was[0]) * 0.3; c.pol = clamp(c.pol - (p[1] - was[1]) * 0.3, ...STEEP); } }
    else if (mode === 'pan' && !tap) { build(); const d = grab ? hold(grab, ...p) : (() => { const k = c.d / size[1], a = c.az * RAD, dx = -(p[0] - was[0]) * k, dy = -(p[1] - was[1]) * k * 1.6, x = -Math.cos(a) * dx - Math.sin(a) * -dy, z = -Math.sin(a) * dx + Math.cos(a) * -dy; c.x += x; c.z += z; return [x, z]; })(); const f = 1 - Math.exp(-dt / 45); vx += (d[0] / dt - vx) * f; vz += (d[1] / dt - vz) * f; stamp = t; stop = t; }
    else if (mode === 'two' && P.size === 2) {
      const n = touchState(), f = two.from, dg = turn(n.g - two.g), ay = n.a[1] - f.a[1], by = n.b[1] - f.b[1], spread = Math.abs(n.l - f.l), twist = Math.abs(turn(n.g - f.g));
      if (!two.kind) { if (Math.sign(ay) === Math.sign(by) && Math.min(Math.abs(ay), Math.abs(by)) > 9 && spread < 26 && Math.abs(n.x - f.x) < Math.abs(n.y - f.y)) two.kind = 'tilt'; else if (spread > 16 || twist > 9 || Math.abs(n.x - f.x) > 14 || Math.abs(n.y - f.y) > 60) two.kind = 'pinch'; }
      if (two.kind === 'tilt') c.pol = clamp(c.pol - (n.y - two.y) * 0.34, ...STEEP);
      else if (two.kind === 'pinch') { c.d = clamp(c.d * (two.l / n.l), NEAR, FAR); if (two.turning || twist > 11) { two.turning = true; turned(); c.az -= dg; } pitchNow(); build(); if (grab) hold(grab, n.x, n.y); }
      Object.assign(two, { x: n.x, y: n.y, l: n.l, g: n.g, a: n.a, b: n.b });
    }
    settle(); moving = true; api.wake?.();
  }
  function end(e) { if (!P.has(e.pointerId)) return null; P.delete(e.pointerId); const t = tap; tap = null; if (P.size === 1) { mode = 'pan'; at = [...P.values()][0]; grab = hit(...at); vx = vz = 0; } else if (!P.size) { if (mode !== 'pan' || performance.now() - stop > 60 || still) vx = vz = 0; mode = null; } const quick = t && e.timeStamp - t.t < 700; if (quick && !t.twice) lastTap = { x: t.x, y: t.y, at: e.timeStamp }; return quick ? t : null; }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // the computer's own double-click speed counts as well, since some people set it slower
  canvas.addEventListener('mousedown', (e) => { if (e.detail === 2 && !e.button && P.size === 1 && mode === 'pan' && tap && !tap.twice) { mode = tap.mode = 'orbit'; tap.twice = true; lastTap = null; } });
  // two fingers on a trackpad slide the mountain, a pinch zooms, a twist turns it where the browser tells (Safari); with Option or Shift two fingers tilt and turn. A mouse wheel zooms.
  const read = hand(); let twist = null, grip = null, last = -1e9; const begin = () => { fly = aim = lure = null; vx = vz = spin = lean = 0; if (pitch < c.pol) c.pol = pitch; onStart?.(); };
  /** Moves the ground with two fingers. The spot taken hold of stays under them; when it has slid out of reach another one is taken. */
  function slide(px, py, dx, dy, fresh) {
    build(); const free = (q) => q.x > -200 && q.y > -200 && q.x < size[0] + 200 && q.y < size[1] + 200; if (fresh || !grip || grip.px !== px || grip.py !== py || !free(grip)) { const g = hit(px, py); grip = { g: g && g[2] < c.d * 4 ? g : null, x: px, y: py, px, py }; }
    grip.t = performance.now(); grip.x -= dx; grip.y -= dy; if (grip.g) hold(grip.g, grip.x, grip.y); else { const k = c.d / size[1], a = c.az * RAD, u = dx * k, v = dy * k * 1.6; c.x += -Math.cos(a) * u + Math.sin(a) * v; c.z += -Math.sin(a) * u - Math.cos(a) * v; } settle();
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault(); const t = performance.now(), kind = read(e, t), fresh = t - last > 260, [x, y] = local(e), u = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1; last = t; if (twist && kind === 'pinch') return; if (fresh || fly || aim || lure) begin();
    if (kind === 'fingers') { zoom = 0; anchor = null; const m = Math.min(1, 160 / Math.max(Math.abs(e.deltaX), Math.abs(e.deltaY), 1)), dx = e.deltaX * m, dy = e.deltaY * m; if (e.altKey || e.shiftKey) { grip = null; if (Math.abs(dx) > 0.5) turned(); c.az -= dx * 0.3; c.pol = clamp(c.pol + dy * 0.3, ...STEEP); } else slide(x, y, dx, dy, fresh); moving = true; api.wake?.(); return; } grip = null;
    const k = clamp(e.deltaY * u, -260, 260) * (kind === 'pinch' ? 0.0095 : 0.0017); if (!anchor || Math.hypot(anchor.x - x, anchor.y - y) > 14 || performance.now() - anchor.t > 500) anchor = { g: hit(x, y), x, y }; anchor.t = performance.now(); zoom = clamp(zoom + k, -1.6, 1.6); if (e.shiftKey && e.deltaX) { turned(); c.az += e.deltaX * 0.05; } api.wake?.();
  }, { passive: false });
  for (const k of ['gesturestart', 'gesturechange', 'gestureend']) canvas.addEventListener(k, (e) => {
    e.preventDefault(); if (P.size) return; const [x, y] = local(e); if (k === 'gesturestart') { begin(); zoom = 0; anchor = grip = null; build(); twist = { d: c.d, az: c.az, g: hit(x, y), x, y, on: false }; return; } if (!twist) return; if (k === 'gestureend') { twist = null; return; }
    if (Math.abs(e.rotation) > 7) twist.on = true; c.d = clamp(twist.d / Math.max(0.05, e.scale), NEAR, FAR); if (twist.on) { turned(); c.az = twist.az - (e.rotation - 7 * Math.sign(e.rotation)); } pitchNow(); build(); if (twist.g) { hold(twist.g, twist.x, twist.y); grip = { g: twist.g, x: twist.x, y: twist.y, px: -1, py: -1, t: performance.now() }; } settle(); moving = true; api.wake?.();
  }, { passive: false });

  const pitchNow = () => { pitch = clear(c.x, c.z, c.y, c.d, c.az, c.pol); };
  /** Moves everything on by `dt` milliseconds. Returns true while anything is still in motion. */
  function step(dt) {
    let on = (P.size > 0 && !tap) || first; const ease = (tau) => (still ? 1 : 1 - Math.exp(-dt / tau));
    for (const k of ['l', 'r', 't', 'b']) { const d = inset[k] - now[k]; if (Math.abs(d) > 0.4) { now[k] += d * ease(110); on = true; } else now[k] = inset[k]; }
    if (fly) { fly.t += dt; const q = clamp(fly.t / fly.ms, 0, 1), e = q < 0.5 ? 4 * q * q * q : 1 - (-2 * q + 2) ** 3 / 2, { a, b } = fly; c.x = mix(a.x, b.x, e); c.z = mix(a.z, b.z, e); c.d = Math.exp(mix(Math.log(a.d), Math.log(b.d), e)) + Math.sin(e * Math.PI) * fly.hop; c.az = mix(a.az, b.az, e); c.pol = mix(a.pol, b.pol, e); on = true; if (q >= 1) fly = null; }
    if (lure) { const k = ease(330), q = ease(650); c.x += (lure.x - c.x) * k; c.z += (lure.z - c.z) * k; c.d *= Math.exp(Math.log(lure.d / c.d) * q); c.pol += (lure.pol - c.pol) * q; on = true; }
    if (aim) { let left = 0; const k = ease(70); if (aim.d) { const q = Math.log(aim.d / c.d); c.d *= Math.exp(q * k); left = Math.max(left, Math.abs(q) * 40); } if (aim.pol != null) { const q = aim.pol - c.pol; c.pol += q * k; left = Math.max(left, Math.abs(q)); } if (aim.az != null) { const q = turn(aim.az - c.az); if (Math.abs(q) > 0.05) turned(); c.az += q * k; left = Math.max(left, Math.abs(q)); } on = true; if (left < 0.05) aim = null; }
    if (Math.abs(zoom) > 0.0008) { const z = zoom * ease(85); zoom -= z; c.d = clamp(c.d * Math.exp(z), NEAR, FAR); on = true; } else zoom = 0;
    if (!P.size && Math.hypot(vx, vz) > c.d * 0.000012) { c.x += vx * dt; c.z += vz * dt; const k = Math.exp(-dt / 300); vx *= k; vz *= k; settle(); on = true; } else if (!P.size) vx = vz = 0;
    const y = W.ride(c.x, c.z, c.d), dy = y - c.y; if (first) c.y = y; else if (Math.abs(dy) > 0.15) { c.y += dy * ease(P.size ? 190 : 140); on = true; } const want = clear(c.x, c.z, c.y, c.d, c.az, c.pol), dp = want - pitch; if (first) pitch = want; else if (Math.abs(dp) > 0.02) { pitch += dp * ease(P.size || fly ? 45 : 90); on = true; } first = false;
    c.az = ((c.az % 360) + 360) % 360; build();
    const pin = P.size === 1 && mode === 'pan' && !tap && grab ? [grab, ...at] : P.size === 2 && two?.kind === 'pinch' && grab ? [grab, two.x, two.y] : !P.size && !fly && !lure && grip?.g && performance.now() - grip.t < 320 ? [grip.g, grip.x, grip.y] : !P.size && !fly && anchor?.g && (zoom || performance.now() - anchor.t < 420) ? [anchor.g, anchor.x, anchor.y] : null; if (pin) { hold(...pin); settle(); build(); on = true; }
    moving = on; return on;
  }
  const api = {
    c, inset, now, go, step, start, move, end, hit, build, settle, get eye() { return eye; }, get VP() { return VP; }, get fov() { return fov; }, get pitch() { return pitch; }, get moving() { return moving; }, get flying() { return !!fly; }, get turnedAt() { return turnedAt; }, get held() { return P.size > 0; }, V, size, wake: null,
    project(p) { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; if (w < 1) return null; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w + 1) * 0.5 * size[0], (1 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w) * 0.5 * size[1], w]; },
    /** How far back to stand so that a box fits into the free part of the window. */
    chase(p) { if (p) fly = aim = null; lure = p; },
    /** The view that just holds all these spots, given as [x, height, z], in the free part of the window. */
    frame(pts, pol, az = c.az, padX = 60, padY = 46) {
      const keep = { ...c }, kp = pitch, kn = { ...now }, xs = pts.map((p) => p[0]), zs = pts.map((p) => p[2]); Object.assign(now, inset); Object.assign(c, { az, pol, x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, d: clamp(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 1.7, 4500, FAR) }); let out = null;
      const fw = Math.max(120, size[0] - inset.l - inset.r - 2 * padX), fh = Math.max(90, size[1] - inset.t - inset.b - 2 * padY), mx = inset.l + padX + fw / 2, my = inset.t + padY + fh / 2;
      for (let k = 0; k < 14; k++) { c.y = W.ride(c.x, c.z, c.d); pitchNow(); build(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, bad = false; for (const p of pts) { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; if (w < 1) { bad = true; break; } const X = ((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w + 1) * 0.5 * size[0], Y = (1 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w) * 0.5 * size[1]; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } if (bad) { c.d = Math.min(FAR, c.d * 1.6); continue; } const g = hit((x0 + x1) / 2, (y0 + y1) / 2); if (g) hold(g, mx, my); c.d = clamp(c.d * clamp(Math.max((x1 - x0) / fw, (y1 - y0) / fh), 0.35, 2.4), 520, FAR); settle(); }
      out = { x: c.x, z: c.z, d: c.d, az, pol }; Object.assign(c, keep); pitch = kp; Object.assign(now, kn); build(); return out;
    },
    fit(bx, pol, az = 0) { const fw = Math.max(200, size[0] - inset.l - inset.r), fh = Math.max(160, size[1] - inset.t - inset.b), f = clamp(38 * (fw / fh < 1 ? 1.18 : 1), 30, 50) * RAD, k = 1 / (2 * Math.tan(f / 2)), co = Math.abs(Math.cos(az * RAD)), s = Math.abs(Math.sin(az * RAD)), w = (bx[2] - bx[0]) * co + (bx[3] - bx[1]) * s, d = (bx[2] - bx[0]) * s + (bx[3] - bx[1]) * co; return Math.max((w * size[1] * k) / fw, ((d * Math.cos(pol * RAD) + 260 * Math.sin(pol * RAD)) * size[1] * k) / fh); },
/** Heads for a tilt, distance or heading while a slider is being dragged. */
    aim(o) { fly = null; vx = vz = zoom = 0; if (pitch < c.pol && o.pol == null) c.pol = pitch; aim = { ...aim, ...o }; if (aim.pol != null) aim.pol = clamp(aim.pol, ...STEEP); if (aim.d) aim.d = clamp(aim.d, NEAR, FAR); moving = true; api.wake?.(); }, near: NEAR, get far() { return FAR; }, /** How far back anyone can stand: farther in a tall, narrow window, so that all of the resort fits. */ limit(v) { FAR = v; },
  };
  return api;
}
