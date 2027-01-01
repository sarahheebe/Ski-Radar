// Choosing a mountain: the whole resort at once, with every mountain's name to click.
import { mainLine } from './world.js';

export function createMounts({ box, runs, W, onPick, onHover }) {
  const A = new Map(); for (const r of runs) { const a = A.get(r.area) ?? { name: r.area, n: 0, top: 0, p: null }, L = mainLine(r), p = L ? L.p[0] : r.axis[0]; a.n++; if (r.top > a.top) { a.top = r.top; a.p = [p[0], W.at(p[0], p[1]) + 25, p[1]]; } A.set(r.area, a); }
  const all = [...A.values()].map((a, i) => { const b = document.createElement('button'); b.className = 'mount'; b.style.setProperty('--i', i); b.textContent = a.name; b.onclick = () => onPick(a.name); b.onpointerenter = b.onfocus = () => onHover(a.name); b.onpointerleave = b.onblur = () => onHover(null); box.append(b); return { ...a, b, w: 0, h: 0 }; }); let on = false;
  return {
    get on() { return on; }, names: all.map((a) => a.name),
    show(v) { on = v; box.hidden = !v; if (v) for (const a of all) { a.w = a.b.offsetWidth; a.h = a.b.offsetHeight; } },
    /** Moves the names with the mountain. Names that would cover one another step aside upward. */
    place(cam) {
      if (!on) return; const [w, h] = cam.size, n = cam.now, put = []; for (const a of all) { const p = cam.project(a.p); a.s = p && p[0] > n.l && p[0] < w - n.r && p[1] > n.t && p[1] < h - n.b ? p : null; }
      for (const a of all.slice().sort((q, r) => (r.s?.[1] ?? 0) - (q.s?.[1] ?? 0))) { a.b.style.visibility = a.s ? '' : 'hidden'; if (!a.s) continue; const x = Math.max(n.l + a.w / 2 + 8, Math.min(w - n.r - a.w / 2 - 8, a.s[0])); let y = a.s[1] - 10; for (let k = 0; k < 8; k++) { const o = put.find((q) => Math.abs(q[0] - x) < (q[2] + a.w) / 2 + 6 && Math.abs(q[1] - y) < (q[3] + a.h) / 2 + 5); if (!o) break; y = o[1] - (o[3] + a.h) / 2 - 6; } put.push([x, y, a.w, a.h]); a.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
    },
  };
}
