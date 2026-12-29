// Names on the mountain. Each word is drawn once into a shared picture; a frame only moves it around. Names fade in and out, keep
// their place while the view moves, and never cover one another.
import { texture, shape } from './gl.js';
import { BADGE } from './spots.js';

const STYLE = {   // font, light ink, light halo, dark ink, dark halo
  run: ['600 {} "Public Sans"', 11.5, '#0a1f4d', '#fffffff2', '#f1f6ff', '#0a1428ee'], shut: ['600 {} "Public Sans"', 10.5, '#5d6c8a', '#ffffffd9', '#9aa9c6', '#0a1428d9'],
  // a run you point at or choose wears the colour of its difficulty: green, blue or black
  pick0: ['700 {} "Public Sans"', 15.5, '#0c7a43', '#ffffff', '#6ee7a6', '#0a1428'], pick1: ['700 {} "Public Sans"', 15.5, '#1a5fd0', '#ffffff', '#8fbfff', '#0a1428'], pick3: ['700 {} "Public Sans"', 15.5, '#0a0f1c', '#ffffff', '#ffffff', '#000000'],
  hover0: ['700 {} "Public Sans"', 13, '#0c7a43', '#ffffff', '#6ee7a6', '#0a1428'], hover1: ['700 {} "Public Sans"', 13, '#1a5fd0', '#ffffff', '#8fbfff', '#0a1428'], hover3: ['700 {} "Public Sans"', 13, '#0a0f1c', '#ffffff', '#ffffff', '#000000'],
  spot: ['650 {} "Public Sans"', 11.5, '#5b3208', '#ffffff', '#ffe0b0', '#0a1428'], spotPick: ['700 {} "Public Sans"', 14, '#5b3208', '#ffffff', '#ffe0b0', '#0a1428'],
  liftWay: ['650 {} "Public Sans"', 12.5, '#0b4a37', '#ffffff', '#a5e0ca', '#0a1428'], liftPick: ['700 {} "Public Sans"', 14.5, '#0b4a37', '#ffffff', '#a5e0ca', '#0a1428'],
  peak: ['500 {} Newsreader', 13.5, '#12244a', '#ffffffe6', '#eaf2ff', '#0a1428e6'], lodge: ['700 {} "Public Sans"', 12, '#7a3f06', '#ffffffee', '#ffd9a0', '#0a1428e6'], lift: ['600 {} "Public Sans"', 11, '#11553f', '#ffffffe6', '#a5e0ca', '#0a1428d9'],
};

export function createNames({ gl, prog, runs, places, lifts, W, cam, spots = [] }) {
  const SIZE = 2048, MAX = 420, live = new Float32Array(MAX * 13), quad = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]); let tex = null, slots = new Map(), sx = 0, sy = 0, sh = 0, dpr = 1, dark = false; const box = document.createElement('canvas'), g = box.getContext('2d');
  const vao = (() => { const s = shape(gl, [[0, 2, quad]]), b = gl.createBuffer(); gl.bindVertexArray(s.v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, live.byteLength, gl.DYNAMIC_DRAW); let o = 0; for (const [at, n] of [[1, 4], [2, 4], [3, 4], [4, 1]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 52, o); gl.vertexAttribDivisor(at, 1); o += n * 4; } gl.bindVertexArray(null); return { v: s.v, b }; })();
  function reset(k, d) { dpr = k; dark = d; slots = new Map(); sx = sy = sh = 0; if (tex) gl.deleteTexture(tex); tex = texture(gl, 'rgba8', SIZE, SIZE, null); }
  /** The picture of one name: where it is in the shared picture, and its size on screen. */
  function word(text, kind, badge = null) {
    const key = kind + '|' + (badge ?? '') + '|' + text; let s = slots.get(key); if (s) return s; if (badge) return marker(text, kind, badge, key); const [font, px, li, lh, di, dh] = STYLE[kind], p = px * dpr, f = font.replace('{}', p + 'px') + ', system-ui, sans-serif'; g.font = f; const w = Math.ceil(g.measureText(text).width + p * 0.7), h = Math.ceil(p * 1.55);
    const q = room(w, h); box.width = w; box.height = h; g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p * 0.34; g.strokeStyle = dark ? dh : lh; g.fillStyle = dark ? di : li; g.strokeText(text, w / 2, p * 0.79); g.fillText(text, w / 2, p * 0.79);
    return put(key, q, w, h, { tw: (w - p * 0.5) / dpr });
  }

  /** A round badge with a little picture, and the name of the place beside it when there is room. */
  function marker(text, kind, badge, key) {
    const [font, px, li, lh, di, dh] = STYLE[kind], big = kind === 'spotPick' || badge === 'a' || badge === 'b', p = px * dpr, r = (big ? 13 : 10) * dpr, f = font.replace('{}', p + 'px') + ', system-ui, sans-serif', pad = 3 * dpr; g.font = f; const tw = text ? g.measureText(text).width + p * 0.55 : 0, w = Math.ceil(2 * (r + pad) + tw), h = Math.ceil(2 * (r + pad)); let q = room(w, h); box.width = w; box.height = h; const [col, path] = BADGE[badge], c = r + pad;
    if (text) { g.font = f; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p * 0.34; g.strokeStyle = dark ? dh : lh; g.fillStyle = dark ? di : li; g.strokeText(text, 2 * c + p * 0.05, c + p * 0.05); g.fillText(text, 2 * c + p * 0.05, c + p * 0.05); }
    g.beginPath(); g.arc(c, c, r + 1.5 * dpr, 0, 7); g.fillStyle = dark ? '#0a1428' : '#fff'; g.fill(); g.beginPath(); g.arc(c, c, r, 0, 7); g.fillStyle = col; g.fill(); g.save(); g.translate(c, c); g.scale((r * 1.18) / 12, (r * 1.18) / 12); g.translate(-12, -12); g.lineWidth = big ? 2.1 : 2.3; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(new Path2D(path)); g.restore();
    return put(key, q, w, h, { cx: (c - w / 2) / dpr, tw: w / dpr });
  }
  /** Finds space for a picture in the shared one. */
  function room(w, h) { if (sx + w > SIZE) { sx = 0; sy += sh + 1; sh = 0; } if (sy + h > SIZE) { slots = new Map(); sx = sy = sh = 0; } const q = [sx, sy]; sx += w + 1; sh = Math.max(sh, h); return q; }
  function put(key, [x, y], w, h, more) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, box); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); const s = { uv: [x / SIZE, y / SIZE, (x + w) / SIZE, (y + h) / SIZE], w: w / dpr, h: h / dpr, cx: 0, ...more }; slots.set(key, s); return s; }

  // every run can carry its name at one of five places along its way
  const lift3 = (x, y, k = 7) => [x, W.at(x, y) + k, y], seats = runs.map((r) => { if (r.poly) return [{ m: lift3(...r.axis[1]), a: lift3(...r.axis[0]), b: lift3(...r.axis[2]) }]; const L = r.lines.slice().sort((a, b) => b.len - a.len)[0], at = (s) => { let k = 1; while (k < L.s.length - 1 && L.s[k] < s) k++; const f = (s - L.s[k - 1]) / (L.s[k] - L.s[k - 1] || 1), a = L.p[k - 1], b = L.p[k]; return lift3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); }; return [0.5, 0.34, 0.66, 0.2, 0.82].map((q) => { const h = Math.min(L.len * 0.16, 130); return { m: at(q * L.len), a: at(Math.max(0, q * L.len - h)), b: at(Math.min(L.len, q * L.len + h)) }; }); });
  const items = []; places.peaks.forEach(([n, x, y]) => items.push({ kind: 'peak', text: n, p: lift3(x, y, 30), dy: 5, flat: true })); places.lodges.forEach(([n, x, y]) => items.push({ kind: 'lodge', text: n, p: lift3(x, y, 22), dy: 0, flat: true })); spots.forEach((s) => items.push({ kind: 'spot', text: s.n, spot: s.i, badge: s.t, p: lift3(s.x, s.y, 14), dy: 0, flat: true })); const pins = ['a', 'b'].map((k) => { const i = { kind: 'spot', text: '', pin: true, badge: k, p: [0, 0, 0], dy: 13, flat: true, off: true }; items.push(i); return i; }); lifts.forEach((l) => items.push({ kind: 'lift', text: l.n, p: l.mid, dy: 10, flat: true, lift: l }));
  runs.forEach((r) => items.push({ kind: 'run', text: r.name, run: r.idx, spots: seats[r.idx], at: 0, len: r.len })); for (const i of items) Object.assign(i, { on: false, a: 0, turn: 0 });

  const hidden = (q) => { const [ex, ey, ez] = cam.eye; for (let k = 1; k < 18; k++) { const f = (k / 18) ** 0.8, x = ex + (q[0] - ex) * f, z = ez + (q[2] - ez) * f; if (f < 0.982 && W.at(x, z) > ey + (q[1] - ey) * f + 10) return true; } return false; };
  const slope = (s) => { const a = cam.project(s.a), b = cam.project(s.b); return a && b ? Math.atan2(-(b[1] - a[1]), b[0] - a[0]) : 0; };
  /** Keeps text the right way up, without flickering between two ways when a run points straight up. */
  const upright = (ang, was) => { let k = ang; while (k > Math.PI / 2) k -= Math.PI; while (k < -Math.PI / 2) k += Math.PI; if (Math.abs(k - was) > 2 && Math.abs(k) > 1.36) k += k > 0 ? -Math.PI : Math.PI; return k; };
  const CELL = 5; let grid = new Uint8Array(0), gw = 0, gh = 0;
  function free(x, y, w, h, ang, put) { const c = Math.cos(ang), s = -Math.sin(ang), nx = Math.max(2, Math.ceil(w / 5)), ny = Math.max(2, Math.ceil(h / 5)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = (i / nx - 0.5) * w, v = (j / ny - 0.5) * h, X = Math.floor((x + u * c - v * s) / CELL), Y = Math.floor((y + u * s + v * c) / CELL); if (X < 0 || Y < 0 || X >= gw || Y >= gh) { if (!put) return false; continue; } const k = Y * gw + X; if (put) grid[k] = 1; else if (grid[k]) return false; } return true; }
  /** Decides which names show. Runs a few times a second while moving; what is already there keeps its place if it can. */
  function choose({ sel, hov, shown, open, all, lift = -1, hovLift = -1, area = null, quiet = false, kinds = null, spot = null, hovSpot = null, way = null }) {
    const [w, h] = cam.size, n = cam.now, d = cam.c.d; gw = Math.ceil(w / CELL); gh = Math.ceil(h / CELL); if (grid.length !== gw * gh) grid = new Uint8Array(gw * gh); else grid.fill(0); let again = false;
    const inside = (p) => p[0] > n.l + 8 && p[0] < w - n.r - 8 && p[1] > n.t + 8 && p[1] < h - n.b - 8, L = [], reach = all ? 1e9 : d < 6400 ? 4600 : 0;
    for (const i of items) {
      i.want = false; if (i.run !== undefined) {
        const on = way?.runs.has(i.run); if (way && !on && i.run !== sel && i.run !== hov) continue;
        const r = runs[i.run], up = !open || open[i.run]; i.kind = i.run === sel ? 'pick' + [0, 1, 1, 3, 3][r.diff] : i.run === hov || on ? 'hover' + [0, 1, 1, 3, 3][r.diff] : up ? 'run' : 'shut'; if (on && i.run !== sel && i.run !== hov) { L.push([-1e8 - r.len, i]); continue; } if (quiet || (area && r.area !== area && i.run !== sel && i.run !== hov)) continue; if (i.run !== sel && i.run !== hov && !all && ((shown && !shown[i.run]) || !reach)) continue; const m = i.spots[0].m, e = cam.eye, far = Math.hypot(e[0] - m[0], e[1] - m[1], e[2] - m[2]); if (i.run !== sel && i.run !== hov && far > (up ? reach : all ? reach : 1900)) continue;
        L.push([i.run === sel ? -3e9 : i.run === hov ? -2e9 : (all ? 1 : far / 1000) / Math.sqrt(300 + r.len) * (up ? 1 : 2.2) * (i.on ? 0.55 : 1), i]);
      } else if (i.pin) { if (!i.off) L.push([-9e9, i]); } else if (i.spot) { const p = i.spot === spot || i.spot === hovSpot; i.kind = p ? 'spotPick' : 'spot'; if (!p && (quiet || all || way || !kinds?.has(i.badge))) continue; const e = cam.eye; L.push([p ? -5e9 : (i.badge === 'lodge' ? -2e5 : 2 + Math.hypot(e[0] - i.p[0], e[1] - i.p[1], e[2] - i.p[2]) / 9000) * (i.on ? 1.1 : 1), i]); } else { if (i.lift) { const p = i.lift.row === lift || i.lift.row === hovLift, on = way?.lifts.has(i.lift.row); i.kind = p ? 'liftPick' : on ? 'liftWay' : 'lift'; if (!p && !on && (d > 3800 || all || quiet || way)) continue; L.push([p ? -4e9 : on ? -2e8 : 5, i]); continue; } if (quiet || (i.kind === 'peak' && d < 1200) || (i.kind === 'lodge' && (way || kinds?.has('lodge')))) continue; L.push([i.kind === 'lodge' ? -1e6 : all ? 1e6 : -1e5, i]); }
    }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, i] of L) {
      if (i.badge) { const p = cam.project(i.p); if (!p || !inside(p) || (!i.pin && hidden(i.p))) continue; for (const short of i.pin ? (i.text ? [false, true] : [true]) : i.kind === 'spotPick' ? [false] : d > 3600 ? [true] : i.on && i.short === false ? [false, true] : [false, true]) { const s = word(short ? '' : i.text, i.kind, i.badge), x = p[0] - s.cx, y = p[1] - i.dy; if (i.kind !== 'spotPick' && !(i.pin && short) && (!inside([x - s.w / 2, y]) || !inside([x + s.w / 2, y]) || !free(x, y, s.w, s.h * 0.92, 0, false))) continue; free(x, y, s.w, s.h * 0.92, 0, true); i.short = short; i.want = true; break; } i.on = i.want; continue; }
      const s = word(i.text, i.kind); if (i.run !== undefined) {
        const force = i.run === sel || i.run === hov, order = i.on ? [i.at, ...i.spots.keys()] : [...i.spots.keys()]; let done = false; for (const k of order) { const q = i.spots[k], p = cam.project(q.m); if (!p || !inside(p) || hidden(q.m)) continue; const flat = force, ang = flat ? 0 : upright(slope(q), i.turn), y = flat ? p[1] - 17 : p[1], ex = Math.cos(ang) * s.tw * 0.5, ey = Math.sin(ang) * s.tw * 0.5; if (!force && !(inside([p[0] - ex, y + ey]) && inside([p[0] + ex, y - ey]))) continue; if (!force && !free(p[0], y, s.tw + 5, s.h * 0.86, ang, false)) continue; free(p[0], y, s.tw + 3, s.h * 0.8, ang, true); if (k !== i.at && i.a > 0.05 && !force) { i.want = false; again = done = true; break; } i.at = k; i.want = true; i.flat = flat; i.dy = flat ? 17 : 0; if (!i.on) i.turn = ang; done = true; break; } void done;
      } else { const p = cam.project(i.p); if (!p || !inside([p[0] - s.tw / 2, p[1]]) || !inside([p[0] + s.tw / 2, p[1]]) || hidden(i.p) || !free(p[0], p[1] - i.dy, s.tw, s.h * 0.85, 0, false)) continue; free(p[0], p[1] - i.dy, s.tw, s.h * 0.85, 0, true); i.want = true; }
      i.on = i.want;
    }
    for (const i of items) i.on = i.want; return again;
  }
  /** Moves and fades the names. Returns true while any is still fading. */
  function draw(dt, U, still) {
    let n = 0, fading = false; const f = still ? 1 : 1 - Math.exp(-dt / 75); for (const i of items) {
      const goal = i.on ? 1 : 0; if (i.a !== goal) { i.a += (goal - i.a) * f; if (Math.abs(goal - i.a) < 0.02) i.a = goal; else fading = true; } if (i.a <= 0.01 || n >= MAX) continue; const s = i.badge ? word(i.short ? '' : i.text, i.kind, i.badge) : word(i.text, i.kind), p = i.run === undefined ? i.p : i.spots[i.at].m; if (i.run !== undefined) { if (i.flat) i.turn = 0; else i.turn = upright(slope(i.spots[i.at]), i.turn); }
      live.set([p[0], p[1], p[2], i.a, -(s.cx ?? 0) * dpr, i.dy * dpr, s.w * dpr, s.h * dpr, ...s.uv, i.flat ? 0 : i.turn], n * 13); n++;
    }
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, vao.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, live, 0, n * 13); prog.set({ tNames: tex }, U); gl.bindVertexArray(vao.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); } return fading;
  }
  /** What the name under the pointer belongs to: a run, a lift, or nothing. */
  function under(x, y) { for (const i of items) { if (i.a < 0.5 || i.pin) continue; if (i.badge) { const p = cam.project(i.p); if (!p) continue; const s = word(i.short ? '' : i.text, i.kind, i.badge); if (Math.abs(x - (p[0] - s.cx)) < s.w / 2 && Math.abs(y - (p[1] - i.dy)) < s.h / 2) return { spot: i.spot }; continue; } if (i.run === undefined && !i.lift) continue; const p = cam.project(i.lift ? i.p : i.spots[i.at].m); if (!p) continue; const s = word(i.text, i.kind), dx = x - p[0], dy = y - (p[1] - i.dy), c = Math.cos(i.turn), k = -Math.sin(i.turn); if (Math.abs(dx * c + dy * k) < s.tw / 2 + 2 && Math.abs(-dx * k + dy * c) < s.h * 0.42) return i.lift ? { lift: i.lift.row } : { run: i.run }; } return null; }
  /** The two ends of a way, marked A and B. */
  function ends(a, b, names = ['', '']) { [a, b].forEach((q, k) => { pins[k].off = !q; pins[k].text = names[k]; pins[k].on = false; if (q) pins[k].p = [q[0], q[1] + 6, q[2]]; }); }
  return { reset, choose, draw, under, ends, count: () => items.filter((i) => i.on && i.run !== undefined).length };
}
