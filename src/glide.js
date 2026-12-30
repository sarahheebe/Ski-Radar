// How buttons move, the same as in Lectern and Cloakroom. Buttons that sit together share one highlight: pointing at one, it glides along to it. Picking another tab, level
// or setting, the marker slides over from the old choice, stretching like a drop of water on the way with a glint of light, and what lies below comes in from that side.
// A switch catches the glint when it goes on, and pictures give a small bounce. Whoever asks their device for less motion gets none of this.
const CHOICE = '.tabs,.level,.seg', GROUP = `${CHOICE},.kinds,.chips,.acts,.dos,.card header`, still = matchMedia('(prefers-reduced-motion: reduce)'), EASE = 'cubic-bezier(.2,.75,.25,1)', SPRING = 'cubic-bezier(.3,1.3,.5,1)';
const isOn = (b) => b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-checked') === 'true', items = (g) => [...g.children].filter((b) => b.tagName === 'BUTTON');
/** Where a button is, measured from the inside edge of its group. */
function spot(b, g) { const r = b.getBoundingClientRect(), o = g.getBoundingClientRect(); return { left: r.left - o.left - g.clientLeft + g.scrollLeft, top: r.top - o.top - g.clientTop + g.scrollTop, width: r.width, height: r.height }; }
const px = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, `${v}px`]));
function layer(cls, g, b) { const e = document.createElement('i'); e.className = cls; e.setAttribute('aria-hidden', 'true'); e.style.borderRadius = getComputedStyle(b).borderRadius; Object.assign(e.style, px(spot(b, g))); g.prepend(e); return e; }

// ---- pointing
let hover = null; function leave() { if (!hover) return; const { g, e } = hover; hover = null; e.style.opacity = '0'; setTimeout(() => { e.remove(); if (!g.querySelector(':scope > .gl-hover')) g.classList.remove('gl-on'); }, 170); }
document.addEventListener('pointerover', (v) => {
  if (v.pointerType !== 'mouse' || !v.target.closest) return; const b = v.target.closest('button'), g = b?.closest(GROUP); if (!g) { if (hover && !hover.g.contains(v.target)) leave(); return; }
  if (b.disabled || (isOn(b) && !g.matches('.card header')) || b.matches('.do:not(.two)')) return leave(); if (hover && (hover.g !== g || !hover.e.isConnected)) leave(); if (hover) { Object.assign(hover.e.style, px(spot(b, g))); return; }
  const e = layer('gl-hover', g, b); g.classList.add('gl-on'); e.getBoundingClientRect(); /* start from here, so that only the fade is animated */ e.style.opacity = '1'; hover = { g, e, b };
});
document.documentElement.addEventListener('pointerleave', leave); addEventListener('resize', leave); document.addEventListener('scroll', () => { if (hover && !hover.b.isConnected) leave(); }, { capture: true, passive: true });

// ---- picking
/** Every group with a chosen button: which one it is, and where. Groups can be redrawn on a pick, so they go by their words. */
function choices() { const out = new Map(), seen = {}; for (const g of document.querySelectorAll(CHOICE)) { const l = items(g), i = l.findIndex(isOn); if (i < 0 || l.length < 2 || !g.offsetWidth) continue; const n = l.map((b) => b.textContent.trim()).join('|'); seen[n] = (seen[n] ?? 0) + 1; out.set(`${n}#${seen[n]}`, { g, l, i, at: spot(g.querySelector(':scope > .gl-thumb') ?? l[i], g) }); } return out; }
function slide({ g, l, i }, was) {
  const b = l[i], to = spot(b, g), from = was.at, dir = i > was.i ? 1 : -1, look = getComputedStyle(b), on = look.color, off = l[was.i] ? getComputedStyle(l[was.i]).color : on; leave(); g.querySelectorAll(':scope > .gl-thumb').forEach((x) => x.remove());
  const e = layer('gl-thumb', g, b); e.style.background = look.backgroundColor; e.style.boxShadow = look.boxShadow; g.classList.add('gl-go');
  const a = Math.min(from.left, to.left), z = Math.max(from.left + from.width, to.left + to.width), far = Math.min(1, Math.abs(to.left - from.left) / 500), ms = 300 + 110 * far, mid = { left: a + (dir > 0 ? (z - a) * 0.16 : 0), top: to.top + to.height * 0.06, width: (z - a) * 0.84, height: to.height * 0.88 };
  const run = e.animate([{ ...px(from), easing: 'cubic-bezier(.5,0,.7,.6)' }, { ...px(mid), offset: 0.4, easing: 'cubic-bezier(.15,.7,.3,1)' }, { ...px({ ...to, left: to.left + dir * (3 + 3 * far) }), offset: 0.78, easing: 'ease-in-out' }, px(to)], { duration: ms }); run.onfinish = run.oncancel = () => { e.remove(); if (!g.querySelector(':scope > .gl-thumb')) g.classList.remove('gl-go'); };
  // the words change colour as the marker passes under them
  b.animate([{ color: off }, { color: off, offset: 0.22 }, { color: on, offset: 0.55 }, { color: on }], { duration: ms }); l[was.i]?.animate([{ color: on }, { color: on, offset: 0.12 }, { color: off, offset: 0.5 }, { color: off }], { duration: ms });
  const lo = Math.min(i, was.i), hi = Math.max(i, was.i); for (let k = lo + 1; k < hi; k++) { const q = Math.abs(k - was.i) / (hi - lo); l[k].animate([{ color: off }, { color: off, offset: 0.12 * q + 0.04 }, { color: on, offset: 0.2 * q + 0.14 }, { color: on, offset: 0.36 + 0.1 * q }, { color: off, offset: 0.5 + 0.12 * q }, { color: off }], { duration: ms }); }
  b.querySelector('svg')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.72)', offset: 0.35 }, { transform: 'scale(1.16)', offset: 0.72 }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' }); return dir;
}
/** What a pick changes comes in from the side the marker moved toward. */
function flow(g, dir) {
  const L = []; if (g.matches('.tabs')) for (let n = (g.closest('.tabbar') ?? g).nextElementSibling; n; n = n.nextElementSibling) { if (n.offsetHeight) L.push(n); } else if (g.matches('.level')) { const t = document.getElementById('trip'); if (t && !t.hidden) L.push(...[...t.children].filter((x) => x.offsetHeight)); }
  L.slice(0, 8).forEach((n, k) => n.animate([{ opacity: 0.25, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: 'none' }], { duration: 280, delay: Math.min(k, 4) * 20, easing: EASE, fill: 'backwards' }));
}
let turn = 0; function watch() { const was = choices(); if (!was.size) return; const mine = ++turn; let n = 0; const look = () => { if (mine !== turn) return; let hit = false; for (const [k, now] of choices()) { const o = was.get(k); if (!o || o.i === now.i) continue; hit = true; flow(now.g, slide(now, o)); } if (!hit && ++n < 24) requestAnimationFrame(look); }; requestAnimationFrame(look); }

// ---- pressing
const move = (e, frames, ms, easing = 'ease-out') => e?.animate(frames, { duration: ms, easing });
/** The glint that runs over a button when it is switched on. */
export function glint(b) { if (still.matches || !b.isConnected) return; const e = document.createElement('i'); e.className = 'gl-shine'; e.setAttribute('aria-hidden', 'true'); b.append(e); setTimeout(() => e.remove(), 620); }
function press(b, was) {
  const s = b.querySelector('svg'), on = isOn(b); if (b.id === 'swap') return move(s, [{ transform: 'none' }, { transform: 'rotate(180deg)' }], 460, SPRING); if (b.id === 'more') return;   /* the settings turn their own wheel */
  if (b.dataset.a === 'fav' && on) move(s, [{ transform: 'scale(1)' }, { transform: 'scale(.6) rotate(-18deg)', offset: 0.28 }, { transform: 'scale(1.34) rotate(8deg)', offset: 0.62 }, { transform: 'scale(1)' }], 460); else if (s && !s.closest('.fold')) move(s, [{ transform: 'scale(1)' }, { transform: 'scale(.78)', offset: 0.35 }, { transform: 'scale(1.14)', offset: 0.7 }, { transform: 'scale(1)' }], 300);
  if (on && !was) glint(b);
}
document.addEventListener('click', (v) => { const b = v.target.closest?.('button'); if (!b || still.matches) return; if (b.closest(CHOICE)) return watch(); const was = isOn(b); requestAnimationFrame(() => b.isConnected && press(b, was)); }, true);
document.addEventListener('keydown', (v) => { if (/^(Arrow(Left|Right)|Home|End)$/.test(v.key) && v.target.closest?.('.tabs') && !still.matches) watch(); }, true);

// ---- a panel opens out of its button, its parts coming up from the top down, and closes back into it
const WHOLE = 'inset(-40px -40px -40px -40px round 34px)', atButton = (p, b) => { const q = b.getBoundingClientRect(), r = p.getBoundingClientRect(); return `inset(${q.top - r.top}px ${r.right - q.right}px ${r.bottom - q.bottom}px ${q.left - r.left}px round 12px)`; }; let leaving = null;
export function openFrom(p, b) {
  leaving?.(); if (still.matches) return; move(b.querySelector('svg'), [{ transform: 'none' }, { transform: 'rotate(90deg)' }], 520, SPRING); p.animate([{ clipPath: atButton(p, b) }, { clipPath: WHOLE }], { duration: 440, easing: 'cubic-bezier(.3,.75,.2,1)' }); p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90 });
  [...p.children].forEach((x, k) => x.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 70 + k * 32, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }));
}
export function closeInto(p, b, done) {
  if (still.matches || p.hidden) return done(); if (leaving) return; const a = [p.animate([{ clipPath: WHOLE }, { clipPath: atButton(p, b) }], { duration: 280, easing: 'cubic-bezier(.5,0,.5,1)', fill: 'forwards' }), p.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 280, fill: 'forwards' })]; move(b.querySelector('svg'), [{ transform: 'rotate(90deg)' }, { transform: 'none' }], 460, SPRING);
  leaving = () => { leaving = null; a.forEach((x) => { x.onfinish = null; x.cancel(); }); }; a[0].onfinish = () => { const end = leaving; done(); end?.(); };
}
