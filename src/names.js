// Names and places on the mountain. Names find their seats as if nothing were pointed at and no places were shown, so neither ever pushes them around. A run's name lies along
// the run and a lift's along its ropes; when one is pointed at, its letters swing level one after another, grow and take their colour, and swing back afterwards.
// Every place always has a badge: its own, or one it shares with its neighbours until the view comes closer.
import { shape } from './gl.js';
import { createWords, ROUND } from './words.js';
import { ladder, groups, face } from './groups.js';
import { peakId } from './spots.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEVEL = [0, 1, 1, 3, 3], CELL = 4, GHOST = 0.66;

export function createNames({ gl, prog, runs, places, lifts, W, cam, spots = [], rope = () => [1, 0, 3.2, 1], touch = false }) {
  const MAX = 1600, live = new Float32Array(MAX * 13), words = createWords(gl, touch ? 2048 : 4096, 2048), { word } = words; let dpr = 1, n = 0, frame = 1;
  const vao = (() => { const s = shape(gl, [[0, 2, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])]]), b = gl.createBuffer(); gl.bindVertexArray(s.v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, live.byteLength, gl.DYNAMIC_DRAW); let o = 0; for (const [at, k] of [[1, 4], [2, 4], [3, 4], [4, 1]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, k, gl.FLOAT, false, 52, o); gl.vertexAttribDivisor(at, 1); o += k * 4; } gl.bindVertexArray(null); return { v: s.v, b }; })();

  // ---- what can be named. Every run and lift has a few seats for its name along its way
  const up3 = (x, y, k = 7) => [x, W.at(x, y) + k, y], runSeats = (r) => { if (r.poly) return [{ m: up3(...r.axis[1]), a: up3(...r.axis[0]), b: up3(...r.axis[2]) }]; const L = r.lines.slice().sort((a, b) => b.len - a.len)[0], at = (s) => { let k = 1; while (k < L.s.length - 1 && L.s[k] < s) k++; const f = (s - L.s[k - 1]) / (L.s[k] - L.s[k - 1] || 1), a = L.p[k - 1], b = L.p[k]; return up3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }; return [0.5, 0.34, 0.66, 0.2, 0.82].map((q) => { const h = Math.min(L.len * 0.16, 130); return { m: at(q * L.len), a: at(Math.max(0, q * L.len - h)), b: at(Math.min(L.len, q * L.len + h)) }; }); };
  const flat = [...places.peaks.map(([text, x, y]) => ({ kind: 'peak', id: peakId(text), text, p: up3(x, y, 30), dy: 5 })), ...places.lodges.map(([text, x, y]) => ({ kind: 'lodge', text, p: up3(x, y, 22), dy: 0 }))];
  const line = [...runs.map((r) => ({ kind: 'run', run: r.idx, text: r.name, seats: runSeats(r), loud: `hot${LEVEL[r.diff]}` })), ...lifts.map((l) => ({ kind: 'lift', lift: l, text: l.n, seats: l.seats, loud: 'liftHot' }))]; for (const i of [...flat, ...line]) Object.assign(i, { on: false, want: false, hot: false, dim: false, a: 0, f: 0, turn: 0, at: 0, seen: 0, push: 0, pushed: 0, up: 0, clear: 0, g: null });
  const dots = spots.map((s) => ({ id: s.i, text: s.n, badge: s.t, x: s.x, y: s.y, p: up3(s.x, s.y, 14), live: false, main: false, from: null, size: 1, bump: 0, out: 0, a: 0, h: 0, v: 0, hot: false, over: false, kept: false, say: false, side: 1, ta: 0, seen: 0, roll: 1, A: 0 }));
  const pins = ['a', 'b'].map((k) => ({ badge: k, text: '', p: [0, 0, 0], off: true, long: false, a: 0 }));

  // ---- looking: where things are in the window, and whether a mountain is in the way
  let top = 0; for (let k = 0; k < W.h.length; k += 7) if (W.h[k] > top) top = W.h[k]; top += 15;
  /** How many metres of ground rise above the line of sight to a spot; below zero when it is in the open. */
  function behind(q) { const [ex, ey, ez] = cam.eye, f0 = ey > top ? Math.min(0.9, (ey - top) / Math.max(1, ey - q[1])) : 0; let m = -1e9; for (let k = 0; k < 22; k++) { const f = f0 + (0.965 - f0) * ((k + 0.5) / 22); m = Math.max(m, W.at(ex + (q[0] - ex) * f, ez + (q[2] - ez) * f) - ey - (q[1] - ey) * f); } return m; }
  const scale = (w) => cam.size[1] / (2 * Math.tan(cam.fov / 2) * Math.max(1, w));   /* pixels to the metre at that depth */
  /** Keeps text the right way up, without flickering between two ways when a run points straight up. */
  const upright = (ang, was) => { let k = ang; while (k > Math.PI / 2) k -= Math.PI; while (k < -Math.PI / 2) k += Math.PI; if (Math.abs(k - was) > 2 && Math.abs(k) > 1.3) k += k > 0 ? -Math.PI : Math.PI; return k; };
  const hung = (i, q) => (i.lift ? [q[0], q[1] + rope()[1], q[2]] : q);
  /** One seat as it lies in the window now: its spot, the angle of the name, how far beside its line the name runs, and the middle of the name. */
  function look(i, k, held) { const q = i.seats[k], m = hung(i, q.m), p = cam.project(m), a = p && cam.project(hung(i, q.a)), b = a && cam.project(hung(i, q.b)); if (!b) return null; const turn = upright(Math.atan2(a[1] - b[1], b[0] - a[0]), held ? i.turn : 0), o = i.lift ? 9 + rope()[2] * scale(p[2]) * 0.8 : 0; return { p, m, turn, o, x: p[0] - Math.sin(turn) * o, y: p[1] - Math.cos(turn) * o }; }
  const rest = (i, o) => (i.lift ? 13 + o * 0.7 : 17), rise = (i, o) => rest(i, o) + i.pushed;   /* how high above its spot a level name floats */

  // ---- finding seats. The window is divided into small cells; a name takes the ones it covers
  let grid = new Uint8Array(0), gw = 0, gh = 0;
  let rests = true;   /* while the view moves, a name that is there may slide out of the window or under a panel, so that none blinks; once it rests, such a name finds another seat or goes */
  function free(x, y, w, h, ang, put, held) { const c = Math.cos(ang), s = -Math.sin(ang), nx = Math.max(2, Math.ceil(w / CELL)), ny = Math.max(2, Math.ceil(h / CELL)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx - 0.5) * w, v = (j / ny - 0.5) * h, X = Math.floor((x + u * c - v * s) / CELL), Y = Math.floor((y + u * s + v * c) / CELL); if (X < 0 || Y < 0 || X >= gw || Y >= gh) { if (!put && !(held && !rests)) return false; continue; } const k = Y * gw + X; if (put) grid[k] = +put; else if (grid[k] && !(grid[k] === 2 && held && !rests)) return false; } return true; }
  /** A new name must fit into the free part of the window with room to spare. */
  const lies = (x, y, ex, ey, held) => { const [w, h] = cam.size, q = cam.now; return held ? x + ex > q.l && x - ex < w - q.r && y + ey > q.t && y - ey < h - q.b : x - ex > q.l + 8 && x + ex < w - q.r - 8 && y - ey > q.t + 8 && y + ey < h - q.b - 8; };

  /** The name of a peak or a lodge moves in from the edge of the window, or of a panel, while its spot is in view, so that it is never cut off: by how much. */
  const inward = (i, p, k = 1) => { const e = (words.size(i.text, i.kind).tw / 2) * k + 9, a = cam.now.l + e, b = cam.size[0] - cam.now.r - e; return a < b ? clamp(p[0], a, b) - p[0] : 0; };

  /** Which badges there are at this distance. Only the distance and the chosen kinds matter, not where the view points. */
  const G = { key: '', steps: [], gap: 0, n: -1 }; function gather(kinds, few) {
    const key = kinds ? [...kinds].sort().join() + (few ? `|${[...few].join()}` : '') : ''; if (key !== G.key) { G.key = key; G.n = -1; for (const i of dots) i.live = !!kinds?.has(i.badge) && (!few || few.has(i.id)); G.steps = ladder(dots.filter((i) => i.live), (i) => face(i.badge)); } if (!G.steps.length) return;
    const need = ((touch ? 40 : 34) * (1 + 1.3 * smooth(60, 82, cam.pitch))) / scale(cam.c.d);   /* seen from the side the ground is squeezed, so neighbours share sooner */
    if (need > G.gap * 1.06 || need < G.gap / 1.06) G.gap = need; else if (G.n >= 0) return; const { n: k, by } = groups(G.steps, G.gap); if (k === G.n) return; G.n = k; const size = new Map(); for (const l of by.values()) size.set(l, (size.get(l) ?? 0) + 1);
    for (const { s: i } of G.steps) { const l = by.get(i); i.main = l === i; if (!i.main) { i.from = l.p; i.lead = l; } if (i.a < 0.03) i.out = i.main ? 1 : 0; const z = size.get(i) ?? 1; if (z !== i.size && i.main && i.a > 0.5) i.bump = 1; i.size = z; }
  }

  const SEATS = [0, 1, 2, 3, 4]; let again = false;
  /** Decides which names show, and where. Runs a few times a second while the view moves; what is there already keeps its seat while it can. */
  function choose({ sel, hov, shown, open, all, lift = -1, hovLift = -1, area = null, quiet = false, kinds = null, few = null, spot = null, hovSpot = null, way = null, liftsFirst = false, him = null, holes = [], resting = true }) {
    const [w, h] = cam.size, d = cam.c.d, e = cam.eye, L = []; gw = Math.ceil(w / CELL); gh = Math.ceil(h / CELL); if (grid.length !== gw * gh) grid = new Uint8Array(gw * gh); else grid.fill(0); again = false; rests = resting; for (const [a, b, c, z] of holes) free((a + c) / 2, (b + z) / 2, c - a - 2, z - b - 2, 0, 2);   /* buttons and panels on the map keep their space */
    for (const i of pins) if (!i.off) { const p = cam.project(i.p), t = p && words.pin(i.badge, i.long ? i.text : ''); if (t) free(p[0] + t.cx, p[1] - 13, t.w - 4, t.h - 4, 0, true); }   /* so do the two ends of a way */
    for (const i of flat) { i.want = false; i.hot = !quiet && !!i.id && (i.id === hovSpot || i.id === spot); if (!quiet && !(i.id && way?.ends?.has(i.id)) && !(i.kind === 'peak' && d < 1200 && !i.hot) && !(i.kind === 'lodge' && (way || kinds?.has('lodge')))) L.push([i.kind === 'lodge' ? -1e6 : all ? 1e6 : -1e5, i]); }
    for (const i of line) {
      i.want = false; if (i.lift) { const on = way?.lifts.has(i.lift.row); i.kind = on ? 'liftWay' : i.lift.open === false ? 'shut' : 'lift'; if (on || !(quiet || way || all || d > (liftsFirst ? 5600 : 3800) * (i.on ? 1.06 : 1))) L.push([on ? -2e8 : liftsFirst ? -10 - i.lift.len / 1e4 : 5, i]); continue; }
      const r = runs[i.run], up = !open || open[i.run], on = way?.runs.has(i.run); i.kind = on ? `way${LEVEL[r.diff]}` : up ? 'run' : 'shut'; if (on) { L.push([-1e8 - r.len, i]); continue; } if (way || quiet || (area && r.area !== area) || (!all && shown && !shown[i.run])) continue;
      const m = i.seats[0].m, far = Math.hypot(e[0] - m[0], e[1] - m[1], e[2] - m[2]), reach = (all ? 1e9 : d < 6400 * (i.on ? 1.05 : 1) ? (up ? 4600 : 1900) : 0) * (i.on ? 1.08 : 1); if (far < reach) L.push([((all ? 1 : far / 1000) / Math.sqrt(300 + r.len)) * (up ? 1 : 2.2) * (i.on ? 0.5 : 1), i]);
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, i] of L) {
      const s = words.size(i.text, i.kind); if (!i.seats) { const p = cam.project(i.p), held = i.on; if (!p || p[0] < cam.now.l - 2 || p[0] > w - cam.now.r + 2) continue; const x = p[0] + inward(i, p), y = p[1] - i.dy; if (!lies(x, y, s.tw / 2, 8, held) || behind(i.p) > (held ? 26 : 9) || !free(x, y, s.tw + (held ? -6 : 8), s.h * (held ? 0.5 : 0.95), 0, false, held)) continue; free(x, y, s.tw, s.h * 0.85, 0, true); i.want = true; continue; }
      for (const k of i.on ? [i.at, ...SEATS] : SEATS) {
        if (k >= i.seats.length) continue; const held = i.on && k === i.at, q = look(i, k, held); if (!q) continue; const c = Math.abs(Math.cos(q.turn)), v = Math.abs(Math.sin(q.turn)); if (!lies(q.x, q.y, (c * s.tw) / 2 + v * 7, (v * s.tw) / 2 + c * 7, held) || behind(q.m) > (held ? 26 : 9) || !free(q.x, q.y, s.tw + (held ? -6 : 9), s.h * (held ? 0.5 : 0.95), q.turn, false, held)) continue;
        free(q.x, q.y, s.tw + 3, s.h * 0.8, q.turn, true); if (k !== i.at && (i.a > 0.05 || i.g)) { again = true; break; } /* first let it fade where it was */ if (!i.on) i.turn = q.turn; i.at = k; i.want = true; break;
      }
    }
    // what is pointed at or chosen floats level above everything; a name under it steps back until it is gone
    const over = him ? [him] : [], covers = (x0, y0, x1, y1, m) => him && x0 < him[2] + m && x1 > him[0] - m && y0 < him[3] + m && y1 > him[1] - m; for (const i of line) {
      const was = i.hot, held = i.lift ? i.lift.row === lift : i.run === sel, near = i.lift ? i.lift.row === hovLift : i.run === hov; i.hot = !quiet && (held || near); if (!i.hot) { i.met = 0; continue; } if (!was && !held) { i.met ||= performance.now(); if (performance.now() - i.met < 85) { i.hot = false; again = true; continue; } } /* a pointer passing by wakes nothing */ const s = words.size(i.text, i.loud), fine = (k, alone = true) => { if (k >= i.seats.length) return null; const q = look(i, k, k === i.at), n1 = cam.now; if (q && alone) { const y = q.p[1] - rest(i, q.o); if (covers(q.p[0] - s.tw / 2, y - 9, q.p[0] + s.tw / 2, y + 9, k === i.at ? -5 : 6)) return null; } /* not where the skier stands */ return q && q.p[0] > n1.l + 14 && q.p[0] < w - n1.r - 14 && q.p[1] > n1.t + 32 && q.p[1] < h - n1.b - 14 && behind(q.m) < 26 ? q : null; };
      let q = was || i.want || i.g ? fine(i.at) : null; if (!q) { const k = SEATS.find((k) => fine(k)) ?? SEATS.find((k) => fine(k, false)); i.lost = k === undefined; if (i.lost) continue; if (k !== i.at || !i.g) { i.at = k; i.f = 0; } q = look(i, k, false); i.turn = q.turn; } i.lost = false; let y = q.p[1] - rest(i, q.o); i.push = 0; if (covers(q.p[0] - s.tw / 2, y - 9, q.p[0] + s.tw / 2, y + 9, -5)) { const up = y - (him[1] - 12), down = him[3] + 12 - y; i.push = him[3] + 24 < h - cam.now.b && down < up ? -down : up; y -= i.push; } /* nowhere else to go: just above his hat or below his skis */ over.push([q.p[0] - s.tw / 2, y - 9, q.p[0] + s.tw / 2, y + 9]);
    }
    for (const i of flat) i.dim = i.want && over.some((r) => under1(i, r, i.dim ? 5 : 0)); for (const i of line) i.dim = i.want && !i.hot && over.some((r) => under1(i, r, i.dim ? 5 : 0)); for (const i of flat) i.on = i.want; for (const i of line) i.on = i.want;
    // places: the badges stay where they are; a name goes beside one only where it covers nothing
    gather(quiet || all || way ? null : kinds, few); const B = [], T = []; for (const i of dots) { const was = i.hot; i.over = i.id === hovSpot; i.kept = i.id === spot; i.hot = !quiet && (i.over || i.kept); if (i.hot && !was) i.roll = 0; }
    for (const { s: i } of G.steps) if (i.main) { const p = cam.project(i.p); if (p) B.push([p[0], p[1], i]); }
    for (const i of flat) { const p = i.on && cam.project(i.p); if (!p) { i.clear = 0; continue; } const t = words.size(i.text, i.kind), x = p[0] + inward(i, p), x0 = x - t.tw / 2 - 15, x1 = x + t.tw / 2 + 15, near = B.filter((q) => q[0] > x0 && q[0] < x1); let up = 0; for (let k = 0; k < 4; k++) for (const q of near) { const y = p[1] - i.dy - up; if (Math.abs(q[1] - 2 - y) < (up || i.clear ? 23 : 18)) up += y - (q[1] - 2) + 22; } i.clear = up > 0 && up < 46 ? up : 0; }
    for (const i of line) if (i.on && !i.dim && !i.hot && B.length) i.dim = B.some((q) => under1(i, [q[0] - 10, q[1] - 10, q[0] + 10, q[1] + 10], i.a < 0.5 ? 4 : -3));
    const near = d < 3600;
    { const near1 = new Set(B.map((q) => q[2])); for (const i of dots) if (!near1.has(i)) i.say = false; } for (const [x, y, i] of B) {
      const s = words.size(i.text, 'spot'), half = ROUND.rest + 1, room = i.size > 1 ? 7 : 2, fits = (side, m, held) => { const a = side > 0 ? x + half + room : x - half - 2 - s.tw, r = [a - m, y - 7 - m * 0.6, a + s.tw + m, y + 7 + m * 0.6]; if (!lies((r[0] + r[2]) / 2, y, (r[2] - r[0]) / 2, 8, held)) return false; for (const q of B) if (q[2] !== i && q[0] + half > r[0] && q[0] - half < r[2] && q[1] + half > r[1] && q[1] - half < r[3]) return false; for (const q of T) if (q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1]) return false; return free((r[0] + r[2]) / 2, y, r[2] - r[0], r[3] - r[1], 0, false, held) ? r : false; };
      const open1 = (d < 3400 || (i.say && near)) && behind(i.p) < 12; let r = open1 && i.say ? fits(i.side, -3, true) : null; if (!r && open1) { const side = fits(1, 4) ? 1 : fits(-1, 4) ? -1 : 0; if (side && i.ta < 0.06) { i.side = side; r = fits(side, 4); } else if (side) again = true; } i.say = !!r; if (r) T.push(r);
    }
    // a name that rolls out goes to the side where there is room, and stays on it
    for (const i of dots) if (i.hot && !i.roll) { const p = cam.project(i.p), t = words.tagWidth(i.text) + 34; i.roll = i.ta > 0.4 ? i.side : p && p[0] + t > w - cam.now.r - 8 && p[0] - t > cam.now.l + 8 ? -1 : 1; }
    // a name half under a rolled-out one steps back too
    const R = dots.filter((i) => i.hot).map((i) => { const p = cam.project(i.p), t = words.tagWidth(i.text) + 34; return p && [i, i.roll > 0 ? p[0] - 15 : p[0] + 15 - t, p[1] - 15, i.roll > 0 ? p[0] - 15 + t : p[0] + 15, p[1] + 15]; }).filter(Boolean); if (him) R.push([null, ...him]); for (const i of dots) { i.under = false; if (!i.say || !R.length) continue; const p = cam.project(i.p), t = words.size(i.text, 'spot').tw + 20, a = i.side > 0 ? p[0] : p[0] - t, b = i.side > 0 ? p[0] + t : p[0]; i.under = R.some(([o, x0, y0, x1, y1]) => o !== i && a < x1 && b > x0 && p[1] + 7 > y0 && p[1] - 7 < y1); }
    for (const i of pins) if (!i.off) { const p = cam.project(i.p), s = words.pin(i.badge, i.text); i.long = !!i.text && !!p && lies(p[0] + s.cx, p[1] - 13, s.w / 2, 14, i.long) && !covers(p[0] + 14, p[1] - 25, p[0] + s.cx + s.w / 2, p[1] - 1, i.long ? -4 : 6); }
    return again;
  }
  /** Does a name reach into this part of the window? */
  function under1(i, r, m) { const s = words.size(i.text, i.kind); let q = null; if (i.seats) q = look(i, i.at, true); else { const p = cam.project(i.p); q = p && { x: p[0] + inward(i, p), y: p[1] - i.dy, turn: 0 }; } if (!q) return false; const c = Math.cos(q.turn), v = -Math.sin(q.turn); for (let k = -5; k <= 5; k++) { const x = q.x + (k / 10) * s.tw * c, y = q.y + (k / 10) * s.tw * v; if (x > r[0] - m - 3 && x < r[2] + m + 3 && y > r[1] - m - 5 && y < r[3] + m + 5) return true; } return false; }

  // ---- motion
  /** The letters of a name, each on its own spring, each starting a little after the one before it. */
  function wave(i, dt, still) {
    const to = i.hot && !i.lost ? 1 : 0; if (!i.g) { if (!to) return false; const k = [...i.text].length; i.g = { k, h: new Float32Array(k), v: new Float32Array(k), aim: new Float32Array(k), to: 0, t: 0, still: false }; } const g = i.g; if (g.to !== to) { g.to = to; g.t = 0; g.still = false; } if (g.still) return false;
    g.t += dt; const lag = Math.min(to ? 130 : 90, g.k * (to ? 9 : 7)), K = to ? 105 : 150, C = to ? 20 : 24;   /* no letter ever swings past its place */ let busy = false; for (let j = 0; j < g.k; j++) {
      if (still) { g.h[j] = g.aim[j] = to; g.v[j] = 0; continue; } if (g.t >= (j / g.k) * lag) g.aim[j] = to; else busy = true; for (let left = dt; left > 0; left -= 8) { const s = Math.min(8, left) / 1000; g.v[j] += ((g.aim[j] - g.h[j]) * K - g.v[j] * C) * s; g.h[j] += g.v[j] * s; } if (Math.abs(g.aim[j] - g.h[j]) > 0.004 || Math.abs(g.v[j]) > 0.05) busy = true;
    }
    if (!busy) { if (to) { g.h.fill(1); g.v.fill(0); g.still = true; } else i.g = null; } return busy;
  }
  function move(dt, still) {
    let busy = false; const set = (o, k, to, tau) => { if (o[k] === to) return; const v = still ? to : o[k] + (to - o[k]) * (1 - Math.exp(-dt / tau)); o[k] = Math.abs(to - v) < (k === 'up' || k === 'pushed' ? 0.4 : 0.012) ? to : v; if (o[k] !== to) busy = true; };
    for (const i of flat) { set(i, 'a', i.on && !i.dim ? 1 : 0, 80); set(i, 'up', i.clear, 90); if (i.id) set(i, 'f', i.hot && i.on ? 1 : 0, 130); } for (const i of line) { set(i, 'a', i.on && !i.dim ? 1 : 0, 80); if (i.hot || i.g) { set(i, 'f', i.lost ? 0 : 1, 120); set(i, 'pushed', i.hot ? i.push : 0, 90); if (wave(i, dt, still)) busy = true; } } for (const i of pins) set(i, 'a', i.off ? 0 : 1, 75);
    for (const i of dots) { set(i, 'a', i.live ? 1 : 0, 90); set(i, 'out', i.main ? 1 : 0, 105); set(i, 'ta', i.say && !i.hot && !i.under ? 1 : 0, 80); set(i, 'bump', 0, 130); const to = i.hot ? 1 : 0; if (i.h !== to || i.v) { if (still) { i.h = to; i.v = 0; } else { for (let left = dt; left > 0; left -= 8) { const s = Math.min(8, left) / 1000; i.v += ((to - i.h) * (to ? 135 : 170) - i.v * (to ? 22.5 : 26)) * s; i.h += i.v * s; } if (Math.abs(to - i.h) < 0.003 && Math.abs(i.v) < 0.04) { i.h = to; i.v = 0; } else busy = true; } } }
    return busy;
  }

  // ---- drawing: each piece is a small picture at a spot on the mountain, moved from there by so many pixels
  let here = null; const quad = (p, a, x, y, w, h, u, r = 0) => { if (n >= MAX || a < 0.01) return; live.set([p[0], p[1], p[2], Math.min(1, a), x * dpr, y * dpr, w * dpr, h * dpr, u[0], u[1], u[2], u[3], r], n * 13); n++; }, part = (u, a, b) => [mix(u[0], u[2], a), u[1], mix(u[0], u[2], b), u[3]];
  function name(i) {
    const q = look(i, i.at, true); if (!q) return; i.turn = q.turn; const g = i.g; if (!g) { const s = word(i.text, i.kind, i.seen >= frame - 1); if (!s) { i.a = 0.02; return; } i.seen = frame; quad(q.m, i.a, -Math.sin(q.turn) * q.o, Math.cos(q.turn) * q.o, s.w, s.h, s.uv, q.turn); return; } const B = word(i.text, i.loud), high = rise(i, q.o); if (g.still) { quad(q.m, i.f, 0, high, B.w, B.h, B.uv); return; }
    // in motion the name is a ribbon: each letter leans its own way and the next one starts where it ends, so they never bunch up
    const A = word(i.text, i.kind), ca = words.letters(A), cb = words.letters(B), lap = 0.55, L = []; let x = 0, y = 0, ox = 0, oy = 0, all = 0; for (let j = 0; j < g.k; j++) { const t = g.h[j], size = mix(A.px, B.px, t), ka = size / A.px, kb = size / B.px, th = q.turn * (1 - t), wide = mix((ca[j + 1] - ca[j]) * A.w * ka, (cb[j + 1] - cb[j]) * B.w * kb, clamp(t, 0, 1)), c = Math.cos(th), v = Math.sin(th), off = mix(q.o, high, t); L.push({ t, ka, kb, th, x: x + (c * wide) / 2, y: y + (v * wide) / 2, from: all, x0: x, y0: y, c, v, wide }); x += c * wide; y += v * wide; all += wide; ox -= (v * off) / g.k; oy += (c * off) / g.k; }
    const m = L.find((l) => l.from + l.wide >= all / 2) ?? L[0], r = all / 2 - m.from; ox -= m.x0 + m.c * r; oy -= m.y0 + m.v * r;   /* the middle of the ribbon stays above its spot */
    for (const loud of [false, true]) L.forEach((l, j) => { const S = loud ? B : A, k = loud ? l.kb : l.ka, cut = loud ? cb : ca, e = lap / S.w, f = Math.max(0, cut[j] - e), z = Math.min(1, cut[j + 1] + e); quad(q.m, loud ? i.f * smooth(0.06, 0.5, l.t) : i.a * (1 - smooth(0.35, 0.85, l.t)), l.x + ox, l.y + oy, (z - f) * S.w * k, S.h * k, part(S.uv, f, z), l.th); });
  }
  function number(i, k) { if (i.size < 2) return; const s = words.number(i.size, i.badge), z = k * (1 + 0.28 * i.bump); quad(i.P, i.A, 11 * k, 10.5 * k, s.w * z, s.h * z, s.uv); }
  /** A badge whose name has rolled out beside it. */
  function rolled(i) {
    const k = mix(ROUND.rest / ROUND.tag, 1, i.h), t = words.tag(i.text), st = words.strip(), dc = words.disc(i.badge), r = (ROUND.tag + st.m) * k, u = st.uv, m = (u[0] + u[2]) / 2, x = (i.roll || 1) * Math.max(0, i.h * 1.12 - 0.12) * (t.w + 14) * k, l = Math.min(0, x), e = Math.max(0, x), P = i.P, a = i.A;
    quad(P, a, l - r / 2, 0, r, 2 * r, [u[0], u[1], m, u[3]]); if (e - l > 0.4) quad(P, a, (l + e) / 2, 0, e - l + 0.5, 2 * r, [m, u[1], m, u[3]]); quad(P, a, e + r / 2, 0, r, 2 * r, [m, u[1], u[2], u[3]]);
    const from = (ROUND.tag + 3) * k, wide = t.w * k, f = clamp((Math.abs(x) + ROUND.tag * k * 0.5 - from) / wide, 0, 1); if (f > 0.02) quad(P, a, Math.sign(x) * (from + (wide * f) / 2), 0, wide * f, t.h * k, x > 0 ? part(t.uv, 0, f) : part(t.uv, 1 - f, 1)); quad(P, a, 0, 0, dc.w * k, dc.h * k, dc.uv); number(i, k);
  }
  function fill() {
    n = 0; for (const i of flat) if (i.a > 0.01) { const s = word(i.text, i.kind, i.seen >= frame - 1); if (!s) { i.a = 0.02; continue; } i.seen = frame; const e = 1 + 0.16 * i.f, q = cam.project(i.p), x = q ? inward(i, q, e) : 0; if (i.f < 1) quad(i.p, i.a * (1 - i.f), x, i.dy + i.up, s.w * e, s.h * e, s.uv); if (i.f > 0) { const b = word(i.text, 'peakHot'), z = e / 1.16; quad(i.p, i.a * i.f, x, i.dy + i.up, b.w * z, b.h * z, b.uv); } } for (const i of line) if (!i.g && i.a > 0.01) name(i);
    // badges, the far ones first; one behind a mountain shows through it faintly
    const D = []; for (const i of dots) { const h = clamp(i.h, 0, 1), o = Math.max(i.out, smooth(0, 0.3, h)), a = Math.max(i.a * smooth(0, 0.7, i.out), smooth(0, 0.35, h)); i.A = 0; if (a < 0.02) continue; i.P = o >= 1 || !i.from ? i.p : i.p.map((v, k) => mix(i.from[k], v, o)); const q = cam.project(i.P); if (!q) continue; i.q = q; i.A = a * mix(1 - GHOST * smooth(5, 18, behind(i.P) * scale(q[2])), 1, h); D.push(i); } D.sort((a, b) => b.q[2] - a.q[2]);
    for (const i of D) if (i.h < 0.01) { const s = words.badge(i.badge), k = 0.55 + 0.45 * smooth(0, 1, i.a); quad(i.P, i.A, 0, 0, s.w * k, s.h * k, s.uv); number(i, k); }
    for (const i of D) if (i.ta > 0.01) { const s = word(i.text, 'spot', i.seen >= frame - 1); if (!s) { i.ta = 0.02; continue; } i.seen = frame; quad(i.P, i.ta * i.A, i.side * (ROUND.rest + 1 + s.tw / 2 + (i.side > 0 && i.size > 1 ? 7 : 2)), 0, s.w, s.h, s.uv); }
    for (const i of pins) if (i.a > 0.01) { const s = words.pin(i.badge, i.long ? i.text : ''); quad(i.p, i.a, s.cx, 13, s.w, s.h, s.uv); }
    for (const i of D) if (i.h >= 0.01 && !i.over) rolled(i); for (const i of line) if (i.g) name(i); for (const i of D) if (i.h >= 0.01 && i.over) rolled(i); if (here) { const s = words.here(); quad(here, 1, 0, 0, s.w, s.h, s.uv); }
  }
  /** Moves everything on and draws it. Returns true while anything is still in motion. */
  function draw(dt, U, still) {
    const busy = move(dt, still); frame++; words.begin(still ? 1e9 : 5);   /* a name that is new waits its turn to be painted; one that was there a moment ago never does */
    for (let k = 0, t = -1; k < 3 && t !== words.turn; k++) { t = words.turn; fill(); } /* once more when the shared picture had to start over */
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vao.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, live, 0, n * 13); prog.set({ tNames: words.tex }, U); gl.bindVertexArray(vao.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } return busy || words.owed;
  }

  // ---- pointing
  const crew = (i) => [i.id, ...dots.filter((q) => q !== i && q.live && !q.main && q.lead === i).map((q) => q.id)];
  /** What the pointer is on: a place (`more` lists all that share its badge; its name stands for itself), a run, a lift, or nothing. `px` is how far beside a badge still counts. */
  function under(x, y, px = 8) {
    let best = null, reach = 12.5 + Math.max(0, px - 8) * 0.7; const real = (i) => i.A > 0.2 && i.q && ((i.main && i.live) || i.kept); /* a place inside a group that only the list points at does not catch the pointer */ for (const i of dots) { if (!real(i)) continue; const d = Math.hypot(x - i.q[0], y - i.q[1]) - (i.h > 0.5 ? 2.5 : 0); if (d < reach) { reach = d; best = i; } } if (best) return best.main && best.live && best.size > 1 ? { spot: best.id, more: crew(best) } : { spot: best.id };
    for (const i of dots) if (i.hot && i.h > 0.6 && real(i)) { const u = (x - i.q[0]) * i.roll; if (u > 0 && u < words.tagWidth(i.text) + 28 && Math.abs(y - i.q[1]) < ROUND.tag) return { spot: i.id }; } for (const i of dots) if (i.say && i.ta > 0.5 && real(i)) { const u = (x - i.q[0]) * i.side; if (u > 0 && u < ROUND.rest + 8 + words.size(i.text, 'spot').tw && Math.abs(y - i.q[1]) < 9) return { spot: i.id }; }
    for (const i of flat) { if (!i.id || !i.on || i.a < 0.5) continue; const p = cam.project(i.p); if (p && Math.abs(x - p[0] - inward(i, p)) < words.size(i.text, 'peak').tw / 2 + 5 && Math.abs(y - p[1] + i.dy + i.up) < 11) return { spot: i.id }; }
    // a name counts where it lies along its line and, once level, there too; so it never swings away from under the pointer and back
    for (const i of line) { const rest = i.on && i.a > 0.5, loud = i.hot && i.g && !i.lost; if (!rest && !loud) continue; const q = look(i, i.at, true); if (!q) continue; const w = i.lift ? { lift: i.lift.row } : { run: i.run }; if (loud) { const s = words.size(i.text, i.loud); if (Math.abs(x - q.p[0]) < s.tw / 2 + 3 && Math.abs(y - q.p[1] + rise(i, q.o)) < 11) return w; } if (rest) { const s = words.size(i.text, i.kind), c = Math.cos(q.turn), k = -Math.sin(q.turn), dx = x - q.x, dy = y - q.y; if (Math.abs(dx * c + dy * k) < s.tw / 2 + 2 && Math.abs(-dx * k + dy * c) < s.h * 0.42) return w; } }
    return null;
  }
  /** The two ends of a way, marked A and B. */
  function ends(a, b, names = ['', '']) { [a, b].forEach((q, k) => { const i = pins[k]; i.off = !q; i.text = names[k]; if (q) i.p = [q[0], q[1] + 6, q[2]]; else i.a = 0; }); }
  /** The nearest other place, in metres. */
  const apart = (id) => { const s = dots.find((i) => i.id === id); return s ? Math.min(...dots.filter((i) => i !== s).map((i) => Math.hypot(i.x - s.x, i.y - s.y))) : 1e9; };
  /** What is in the window now, for tests. */
  const seen = () => [...flat, ...line].filter((i) => i.on || i.hot).map((i) => { const q = i.seats ? look(i, i.at, true) : null, p = q ? q.p : i.p && cam.project(i.p); return { k: i.lift ? 'lift' : i.kind === 'peak' || i.kind === 'lodge' ? i.kind : 'run', id: i.run ?? i.text, t: i.text, at: i.at, hot: i.hot, dim: i.dim, turn: q?.turn ?? 0, wave: i.g ? [...i.g.h] : null, x: q?.x ?? (p && p[0] + inward(i, p)), y: q?.y ?? p?.[1], w: words.size(i.text, i.kind).tw }; }).concat(dots.filter((i) => i.live && i.main).map((i) => { const p = cam.project(i.p); return { k: 'spot', id: i.id, t: i.text, short: !i.say, size: i.size, a: i.A, hot: i.hot, x: p?.[0], y: p?.[1] }; }));
  return { /** Where the reader stands, or null. */ me(p) { here = p; }, reset(k, dark) { dpr = k; words.reset(Math.min(4, k * 2), dark); /* letters are kept at twice the sharpness of the screen, so that they stay crisp when they lie at an angle */ }, choose, draw, under, ends, apart, seen, place: (id) => dots.find((i) => i.id === id)?.p, count: () => line.filter((i) => i.on && i.run !== undefined).length };
}
