// The Weather section: the mountain under the sky of any hour, the week in a row, four graphs to slide through, and the facts of the day.
import * as wk from './week.js'; import * as ice from './ice.js'; import { openSky, scene, between, tint } from './sky.js'; import { riseSet } from '../lib/model/sun.js';
const H = 3600e3, DAYS = 7, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FROM = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'], ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', weekday: 'long' });
/** The picture is kept between visits: it takes a moment to start, and there is only ever one. */
let sky = null; function painter(X) {
  sky ??= (async () => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); const look = { f: null }; const api = await openSky(c, { ...X.pictures, still: X.still, looks: (w, h) => look.f(w, h), ready: () => look.f }); return { c, look, api }; })(); sky.catch(() => { sky = null; }); return sky;
}
/** Fetches the pictures ahead of time. */
export const fetchAhead = (X) => { for (const u of Object.values(X.pictures)) { const i = new Image(); i.fetchPriority = 'low'; i.src = u; } document.fonts?.load?.('300 40px "Newsreader Display"').catch(() => 0); };

/** Round marks for an axis: from `lo` to `hi` in steps people count in, no more than `most` of them. */
export function rounds(lo, hi, steps, most = 4) { const s = steps.find((x) => Math.ceil(hi / x) - Math.floor(lo / x) < most) ?? steps[steps.length - 1], a = Math.floor(lo / s), b = Math.max(a + 1, Math.ceil(hi / s)); return Array.from({ length: b - a + 1 }, (_, i) => +((a + i) * s).toFixed(2)); }
/** Whole degrees make stairs: the curves are drawn through the same numbers, rounded off a little. */
const soft = (l) => l.map((_, i) => { let s = 0, n = 0; for (const [d, w] of [[-2, 1], [-1, 4], [0, 6], [1, 4], [2, 1]]) if (l[i + d] != null) { s += l[i + d] * w; n += w; } return s / n; });
/** A curve through points that never swings past them. */
export function curve(P) {
  const n = P.length; if (n < 2) return ''; const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])); const f = (v) => v.toFixed(1);
  let o = `M${f(P[0][0])} ${f(P[0][1])}`; for (let i = 0; i < n - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 3; o += `C${f(P[i][0] + h)} ${f(P[i][1] + m[i] * h)} ${f(P[i + 1][0] - h)} ${f(P[i + 1][1] - m[i + 1] * h)} ${f(P[i + 1][0])} ${f(P[i + 1][1])}`; } return o;
}

/** Puts the section into `host`. `X` is what the page lends it: the numbers, how to write them, and the pictures. */
export function weatherPage(host, X) {
  host.innerHTML = `<button class="znow zoff" aria-label="Back to the current time"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5.500M11 6.200 5.200 12l5.800 5.800" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>Now</button><div class="zsky"><div class="zwords"><p class="zwhen"></p><h2 id="brieft"></h2><p class="zsay"></p></div><dl class="zalt"></dl></div><div class="zwk" role="group" aria-label="Days"></div>
<div class="ztl"><div class="zcp zct"><b>Temperature</b></div><div class="zcp zcw"><b>Wind<span class="zxl"> at the summit</span></b></div><div class="zcp zcs"><b>Snowfall<span class="zxl"> up high</span></b></div><div class="zcp zcl"><b>Light</b></div><div class="zyax" aria-hidden="true"></div><div class="zroll"><div class="zlong"></div></div><div class="zneedle" aria-hidden="true"><i class="b"></i><i class="t"></i><i class="f"></i><i class="w"></i><i class="l"></i><span></span></div><div class="zknob" role="slider" tabindex="0" aria-label="Time"></div></div><dl class="zfx"></dl><p class="zupd"></p>`;
  const $ = (q) => host.querySelector(q), E = { back: $('.znow'), sky: $('.zsky'), when: $('.zwhen'), word: $('h2'), say: $('.zsay'), alt: $('.zalt'), wk: $('.zwk'), tl: $('.ztl'), cpt: $('.zct'), cpw: $('.zcw'), cps: $('.zcs'), cpl: $('.zcl'), yax: $('.zyax'), roll: $('.zroll'), long: $('.zlong'), needle: $('.zneedle'), knob: $('.zknob'), pill: $('.zneedle span'), dots: host.querySelectorAll('.zneedle i'), fx: $('.zfx'), upd: $('.zupd') };
  let W = null, D = null, L = [], t = 0, live = true, day = -1, g = null, art = null, now0 = null, trip = 0, due = 0, gone = false, rising = false, drawn = '', told = '';
  const put = (e, h) => { if (e.was !== h) { e.was = h; e.innerHTML = h; return true; } return false; }, C = () => X.unit() === 'C', deg = (f) => (C() ? (f - 32) / 1.8 : f), blow = (w) => (C() ? w * 1.609 : w), fall = (i) => (C() ? i * 2.54 : i);
  const write = { temp: X.temp, wind: X.wind, deep: X.deep, range: (a, b) => (C() ? `${Math.round(a * 2.54)}–${Math.round(b * 2.54)} cm` : `${a}–${b}″`), high: (m) => (C() ? `${(Math.round(m / 50) * 50).toLocaleString('en-US')} m` : `${(Math.round((m * 3.28084) / 100) * 100).toLocaleString('en-US')} ft`) };
  const dayOf = (x) => { for (const d of L) if (x < d.b) return d; return L[L.length - 1]; }, end = () => Math.min(W.hours[W.hours.length - 1].t, W.marks[DAYS] - 0.25 * H);
  /** "Now", "Today, 3 PM", "Sunday, 10:30 AM". */
  const called = (x) => { if (Math.abs(x - W.now) < 7.5 * 60e3) return 'Now'; const q = Math.round(x / 9e5) * 9e5, d = dayOf(q); return `${q < W.from ? 'Yesterday' : d.k ? DAY.format(q) : 'Today'}, ${ice.clock(q, true).replace(':00', '')}`; };

  // ---- pulled past the top: the picture stretches from its foot, so there is never a gap above it
  const box = host.closest('.briefp'), lets = new AbortController(); let raw = 0, hand = null, loose = 0, last = 0;
  function pull(v) { raw = Math.max(0, v); const p = 130 * (1 - Math.exp(-raw / 210)), on = p > 0.4; box.classList.toggle('pull', on); if (on) { box.style.setProperty('--pull', `${p.toFixed(1)}px`); box.style.setProperty('--grow', (1 + p / E.sky.clientHeight).toFixed(4)); } }
  /** Springs back, the faster the further it is out. */
  const ease0 = (n) => { const dt = Math.min(40, n - last); last = n; if (hand) { loose = 0; return; } pull(raw * Math.exp(-dt / 115) - dt * 0.02); loose = raw > 0 ? requestAnimationFrame(ease0) : 0; }, free = () => { hand = null; if (raw > 0 && !loose) { last = performance.now(); loose = requestAnimationFrame(ease0); } };
  if (box && !X.still) {
    const o = { passive: true, signal: lets.signal };
    box.addEventListener('wheel', (e) => { if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; if (e.deltaY < 0 && box.scrollTop <= 0) { pull(raw + Math.min(70, -e.deltaY * (e.deltaMode ? 16 : 1)) * 0.55); free(); } }, o);
    box.addEventListener('touchstart', (e) => { hand = e.touches.length === 1 ? { y: e.touches[0].clientY, x: e.touches[0].clientX, top: null, way: 0, was: raw } : null; if (!hand) free(); }, o);
    box.addEventListener('touchmove', (e) => { if (!hand) return; const q = e.touches[0], dx = q.clientX - hand.x, dy = q.clientY - hand.y; if (!hand.way && Math.hypot(dx, dy) > 6) hand.way = Math.abs(dy) > Math.abs(dx) ? 1 : -1; if (hand.way !== 1) return; if (box.scrollTop > 0) { hand.top = null; return; } hand.top ??= q.clientY - hand.was; const d = q.clientY - hand.top; if (d <= 0) { hand.top = q.clientY; hand.was = 0; pull(0); return; } pull(d); if (e.cancelable) e.preventDefault(); }, { passive: false, signal: lets.signal });
    box.addEventListener('touchend', free, o); box.addEventListener('touchcancel', free, o);
  }

  // ---- the picture
  const sight = (v) => ({ uWords: (spot ??= zone()), ...scene(v.t, { cloud: v.cloud / 100, snow: v.flakes, rain: v.drops, wind: v.wind, dir: v.dir, rh: v.rh, top: v.top }, { fresh: clamp(wk.freshAt(W, v.t) / 6, 0, 1), cover: X.snow() }) });
  function paint(s) { now0 = s; if (art) art.api.set(s); }
  const looks = (w, h) => { const tall = w < 560, per = tall ? clamp(h / 47, 8.4, 11) : Math.max(w / 87, 11.5), half = w / 2 / per; return { az: clamp(tall ? 248.6 : 250.5, 206.4 + half, 303.6 - half), per, down: h * (tall ? 0.705 : 0.79), words: zone(w) }; };
  /** Where the words stand: the sky is kept deep enough behind them. */
  const zone = (w = E.sky.clientWidth) => { const a = E.when.parentNode.offsetTop, b = a + E.say.offsetTop + Math.max(E.say.offsetHeight, 20); return [w / 2, (a + b) / 2, Math.min(w * 0.46, 330), (b - a) / 2]; }; let spot = null;
  function backdrop(v) { const [a, b, c] = tint(v.t, v.cloud / 100, v.flakes + v.drops).map((q) => `rgb(${q})`); E.sky.style.background = `linear-gradient(${a},${b} 52%,${c} 78%)`; box?.style.setProperty('--zt', a); }

  // ---- the graphs
  const SIZE = { rib: 24, t: [78, 156], w: [286, 64], s: [402, 52], l: [506, 58], end: 594 }, SMALL = { rib: 24, t: [78, 148], w: [276, 60], s: [386, 48], l: [486, 54], end: 570 };
  function build() {
    const k = X.size(), p = X.phone() || E.tl.clientWidth < 620, z = p ? SMALL : SIZE, G = 44 * k, wide = E.tl.clientWidth; if (!wide) return false; const key = [wide, k, p, W.from, W.hours.length, W.hours[0].t, X.unit(), Math.round(W.now / 6e5), D.at, D.told].join(); if (drawn === key) return true; drawn = key;
    const view = wide - G, ph = p ? 18.5 : view / (24 * DAYS), nx = p ? view * 0.3 : 0, F = p ? W.first : W.from, n = (W.marks[DAYS] - F) / H, full = n * ph, at = (x) => nx + ((x - F) / H) * ph, R = W.hours.filter((r) => r.t >= F), Y = (A, [y, h]) => (v) => (y + h * (1 - (v - A[0]) / (A[A.length - 1] - A[0]))) * k;
    const all = R.flatMap((r) => [r.base, r.top, r.feel]).map(deg), T = rounds(Math.min(...all), Math.max(...all), [10, 20, 30], 8), B = rounds(0, Math.max(C() ? 60 : 40, ...R.map((r) => blow(r.wind))), [20, 40, 50]), N = rounds(0, Math.max(C() ? 1 : 0.5, ...R.map((r) => fall(r.snow))), [0.5, 1, 2, 5, 10], 3), yt = Y(T, z.t), yw = Y(B, z.w), ys = Y(N, z.s), yl = Y([0, 1], z.l), X0 = at(F), X1 = at(W.marks[DAYS]);
    const S = { base: soft(R.map((r) => deg(r.base))), top: soft(R.map((r) => deg(r.top))), feel: soft(R.map((r) => deg(r.feel))), wind: soft(R.map((r) => blow(r.wind))) }, pts = (q, y) => R.map((r, i) => [at(r.t), y(S[q][i])]), lb = curve(pts('base', yt)), lt = curve(pts('top', yt)), back = curve(pts('top', yt).reverse()), w0 = curve(pts('wind', yw)), a = at(R[0].t), b = at(R[R.length - 1].t), grid = (A, y) => A.map((v) => `M${X0.toFixed(1)} ${y(v).toFixed(1)}H${X1.toFixed(1)}`).join('');
    const nights = []; for (let i = 0; i <= DAYS; i++) { const noon = W.marks[i] + 12 * H, s = riseSet(noon), prev = i ? riseSet(W.marks[i - 1] + 12 * H).set : Math.max(F, riseSet(noon - 24 * H).set); nights.push([prev, Math.min(s.rise, W.marks[DAYS])]); } const shade = nights.filter(([p0, p1]) => p1 > p0).map(([p0, p1]) => [z.t, z.w, z.s, z.l].map(([y, h]) => `<rect x="${at(p0).toFixed(1)}" y="${(y * k).toFixed(1)}" width="${(at(p1) - at(p0)).toFixed(1)}" height="${(h * k).toFixed(1)}"/>`).join('')).join('');
    const bars = R.filter((r) => r.snow >= 0.03 && r.t > F).map((r) => { const y = ys(fall(r.snow)), y0 = ys(0), w = Math.max(1.5, ph - (p ? 4 : 1.6)); return `<rect x="${(at(r.t) - (ph + w) / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1.5, y0 - y).toFixed(1)}" rx="${Math.min(w / 2, 3).toFixed(1)}"/>`; }).join('');
    const days = W.marks.slice(p ? 0 : 1, DAYS).map((m) => `M${at(m).toFixed(1)} ${(z.t[0] - 12) * k}V${(z.l[0] + z.l[1]) * k}`).join(''), hours = []; for (let i = p ? -1 : 0; i < DAYS; i++) for (const h of p ? [0, 3, 6, 9, 12, 15, 18, 21] : ph * 6 < 39 * k ? [12] : [6, 12, 18]) { const x = (i < 0 ? W.from - 24 * H : W.marks[i]) + h * H; if (x > end() || x < F) continue; hours.push(`<text x="${at(x).toFixed(1)}" y="${(z.end - 5) * k}"${h === 0 ? ' class="znm"' : ''}>${h === 0 ? ice.dayShort(x) : h === 12 && !p ? 'Noon' : ice.clock(x)}</text>`); }
    const sun = []; for (let x = F; x <= W.marks[DAYS]; x += H / 2) sun.push([at(x), yl(wk.clear(wk.at(W, x)).n)]); const l0 = curve(sun);
    const past = clamp(at(W.now), X0, X1);
    E.wk.classList.toggle('ztight', !p && view / DAYS < 96 * k); E.tl.classList.toggle('zslim', p); E.tl.style.height = `${z.end * k}px`; E.long.style.width = `${nx + full + (p ? view - nx : 0)}px`;
    E.long.innerHTML = `<canvas class="zrib" width="${Math.round(n * 4)}" height="10" style="left:${X0}px;width:${full}px"></canvas><svg width="${Math.ceil(nx + full)}" height="${z.end * k}" aria-hidden="true"><defs><linearGradient id="wz1" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="g1"/><stop offset="1" class="g2"/></linearGradient><linearGradient id="wz2" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="g3"/><stop offset="1" class="g4"/></linearGradient><linearGradient id="wz5" x1="0" x2="0" y1="0" y2="1"><stop offset="0" class="g5"/><stop offset="1" class="g6"/></linearGradient><linearGradient id="wz3" gradientUnits="userSpaceOnUse" x1="${X0}" x2="${X1}" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#999"/></linearGradient><mask id="wz4" maskUnits="userSpaceOnUse" x="${X0}" y="0" width="${full}" height="${z.end * k}"><rect x="${X0}" width="${full}" height="${z.end * k}" fill="url(#wz3)"/></mask></defs>
<g class="znight">${shade}</g><path class="zgrid" d="${grid(T, yt)}${grid(B, yw)}${grid(N, ys)}${grid([0, wk.FLAT, 1], yl)}"/><path class="zsep" d="${days}"/><g mask="url(#wz4)"><path class="zband" d="${lb}L${back.slice(1)}Z"/><path class="zln f" d="${curve(pts('feel', yt))}"/><path class="zln t" d="${lt}"/><path class="zln b" d="${lb}"/><path class="zair" d="${w0}L${b.toFixed(1)} ${yw(0).toFixed(1)}L${a.toFixed(1)} ${yw(0).toFixed(1)}Z"/><path class="zln w" d="${w0}"/><g class="zsn">${bars}</g><path class="zsun" d="${l0}L${sun[sun.length - 1][0].toFixed(1)} ${yl(0).toFixed(1)}L${sun[0][0].toFixed(1)} ${yl(0).toFixed(1)}Z"/><path class="zln l" d="${l0}"/></g><rect class="zpast" x="${X0}" y="${(z.t[0] - 12) * k}" width="${Math.max(0, past - X0).toFixed(1)}" height="${(z.l[0] + z.l[1] - z.t[0] + 14) * k}"/><g class="zhr">${hours.join('')}</g></svg>`;
    ribbon(E.long.querySelector('.zrib'), n, F); const mark = (A, y, w) => A.map((v) => `<span style="top:${y(v).toFixed(1)}px">${w(v)}</span>`).join(''); put(E.yax, mark(T, yt, (v) => `${v}°`.replace('-', '−')) + mark(B, yw, (v) => v) + mark(N, ys, (v) => v) + mark([0, wk.FLAT, 1], yl, (v) => (v === 0 ? 'Dark' : v === 1 ? 'Bright' : 'Flat'))); E.yax.style.width = `${G - (p ? 7 : 9) * k}px`; E.roll.style.left = `${G}px`; E.roll.classList.toggle('zpan', p);
    for (const [e, y] of [[E.cpt, z.t[0]], [E.cpw, z.w[0]], [E.cps, z.s[0]], [E.cpl, z.l[0]]]) e.style.top = `${(y - 34) * k}px`; E.needle.style.top = `${z.rib * k}px`; E.needle.style.height = `${(z.l[0] + z.l[1] - z.rib) * k}px`;
    const names = [...E.long.querySelectorAll('.zhr text')].map((e) => ({ e, x: +e.getAttribute('x'), w: (e.textContent.length * 6.6 * k) / 2, off: false })); g = { G, F, view, ph, nx, at, yt, yw, yl, k, z, p, names, x: (q) => (p ? nx : at(q)) }; return true;
  }
  /** Puts the needle, its dots, and its time where they belong. The names of the hours make room for it. */
  function point(x, v) {
    const px = g.G + g.x(x), here = g.at(x), half = (E.pill.textContent.length * 7.4 + 38) * g.k * 0.5, lean = Math.max(0, half - 9 * g.k - g.x(x)); E.pill.style.transform = `translateX(calc(-50% + ${lean.toFixed(1)}px))`; E.needle.style.transform = E.knob.style.transform = `translateX(${px.toFixed(1)}px)`; [g.yt(deg(v.base)), g.yt(deg(v.top)), g.yt(deg(v.feel)), g.yw(blow(v.wind)), g.yl(wk.clear(v).n)].forEach((y, i) => { E.dots[i].style.transform = `translateY(${(y - g.z.rib * g.k).toFixed(1)}px)`; });
    for (const n of g.names) { const off = Math.abs(n.x - here) < half + n.w; if (off !== n.off) { n.off = off; n.e.classList.toggle('zoff', off); } }
  }
  /** The week as one strip of sky: nights, dawns, clear days and storms in their own colours. */
  function ribbon(c, n, F) { const q = c.getContext('2d'), w = c.width, h = c.height, img = q.createImageData(w, h); for (let x = 0; x < w; x++) { const u = F + ((x + 0.5) / w) * n * H, v = wk.at(W, u), [a, b, d] = tint(u, v.cloud / 100, v.flakes + v.drops); for (let y = 0; y < h; y++) { const f = y / (h - 1), i = (y * w + x) * 4; for (let j = 0; j < 3; j++) img.data[i + j] = f < 0.5 ? a[j] + (b[j] - a[j]) * f * 2 : b[j] + (d[j] - b[j]) * (f - 0.5) * 2; img.data[i + 3] = 255; } } q.putImageData(img, 0, 0); }

  // ---- what changes with the time
  const facts = (d) => wk.facts(W, d, write).map((f) => `<div${f.hot ? ' class="zhot"' : ''}><dt>${f.k}</dt><dd>${f.v}</dd><dd class="zsub">${f.t}${f.g ? `. ${f.g}` : ''}</dd></div>`).join('');
  function strip() { E.wk.style.setProperty('--n', X.phone() ? L.length : DAYS); put(E.wk, L.map((d) => `<button data-d="${d.k}" aria-pressed="false" aria-label="${d.name}"><b><span class="zxl">${d.name}</span><span class="zxs">${d.short}</span></b>${X.svg(d.pic)}<span class="hi">${X.temp(d.hi)}</span><span class="lo">${X.temp(d.lo)}</span><small>${note(d)}</small></button>`).join('')); }
  const note = (d) => (d.rain > 1.5 && d.snow < 1 ? 'Rain' : d.snow >= 0.75 ? `${C() ? `${Math.round(d.snow * 2.54)} cm` : `${Math.round(d.snow)}″`}<span class="zxl"> snow</span>` : d.wind >= 40 ? `<span class="zxl">${X.wind(d.wind)} wind</span><span class="zxs">Windy</span>` : '');
  /** The way back to now: there while another moment is being looked at, its arrow pointing to where now lies. */
  const home = () => { E.back.classList.toggle('zoff', live); if (!live) E.back.classList.toggle('ahead', t < W.now); };
  function show(x, moving = false) {
    const v = wk.at(W, x), d = dayOf(x), c = wk.condition(v, wk.freshAt(W, x)), name = called(x);
    E.when.textContent = name; if (E.word.textContent !== c.word) { E.word.textContent = c.word; E.word.classList.toggle('zlw', c.word.length > 15); }
    const row = (n, f, like) => `<div><dt>${n}</dt><dd>${X.temp(f)}</dd><dd class="zsub">feels like ${X.temp(like)}</dd></div>`; put(E.alt, row('Summit', v.top, v.feel) + row('Middle', v.mid, v.feelMid) + row('Base', v.base, v.feelBase));
    put(E.cpt, `<b>${g?.view < 262 * g.k / 0.87 ? 'Temp' : 'Temperature'}</b><span><i class="b"></i>Base <em>${X.temp(v.base)}</em></span><span><i class="t"></i>${g?.view < 226 * g.k / 0.87 ? 'Top' : 'Summit'} <em>${X.temp(v.top)}</em></span><span><i class="f"></i>Feels<span class="zxl"> like</span> <em>${X.temp(v.feel)}</em></span>`); put(E.cpw, `<b>Wind<span class="zxl"> at the summit</span></b><span><em>${X.wind(v.wind)}</em>${v.gust >= 20 ? `, gusts to <em>${Math.round(blow(v.gust))}</em>,` : ''} from the ${FROM[Math.round(v.dir / 45) % 8]}</span>`);
    put(E.cps, `<b>Snowfall<span class="zxl"> up high</span></b><span>${v.snow >= 0.03 ? `<em>${C() ? `${(v.snow * 2.54).toFixed(1)} cm` : `${v.snow < 0.1 ? 'under 0.1' : v.snow.toFixed(1)}″`}</em> an hour` : `<em>${v.rain >= 0.15 ? 'Rain' : 'None'}</em>`}</span>`);
    const sun = wk.clear(v); put(E.cpl, `<b>Light</b><span><em>${sun.word}</em>${sun.word === 'Dark' ? '' : `, ${Math.round(v.cloud / 5) * 5}% cloud cover`}</span>`);
    if (g) { E.pill.textContent = ice.clock(Math.round(x / 9e5) * 9e5, true).replace(':00', ''); if (!moving) point(x, v); }
    E.knob.setAttribute('aria-valuemin', 0); E.knob.setAttribute('aria-valuemax', Math.round((end() - W.from) / H)); E.knob.setAttribute('aria-valuenow', Math.round((x - W.from) / H)); E.knob.setAttribute('aria-valuetext', `${name}: ${c.word}, ${X.temp(v.base)} at the base, ${X.temp(v.top)} at the summit, feels like ${X.temp(v.feel)}, wind ${X.wind(v.wind)}, light: ${sun.word.toLowerCase()}`);
    if (d.k !== day || told !== D.at) { day = d.k; told = D.at; for (const b of E.wk.children) b.setAttribute('aria-pressed', String(+b.dataset.d === d.k)); if (put(E.say, wk.outlook(W, d))) spot = null; put(E.fx, facts(d)); }
    if (!moving) { backdrop(v); paint(sight(v)); }
  }
  function seek(x) { t = clamp(x, g?.p ? W.first : W.from, end()); live = Math.abs(t - W.now) < 7.5 * 60e3; home(); if (!due) due = requestAnimationFrame(() => { due = 0; if (!gone) show(t); }); if (g?.p) roll(t); }
  /** Travels to another moment: one change of light, however many nights lie in between. */
  function go(x) {
    cancelAnimationFrame(trip); x = clamp(x, g?.p ? W.first : W.from, end()); const a = t, sa = now0, far = Math.abs(x - a) / H; if (X.still || far < 0.2 || !sa) return seek(x); const long = clamp(650 + far * 26, 800, 1700), t0 = performance.now(); show(x, true); const sb = sight(wk.at(W, x)); live = Math.abs(x - W.now) < 7.5 * 60e3; t = x; home(); backdrop(wk.at(W, x));
    const step = (n) => { const k = clamp((n - t0) / long, 0, 1), e = ease(k), u = a + (x - a) * e; if (gone) return; paint(between(sa, sb, e)); glide(u); if (k < 1) trip = requestAnimationFrame(step); else { trip = 0; } }; trip = requestAnimationFrame(step);
  }
  /** Moves the strip under the needle where it does not fit the window. */
  const roll = (x) => { E.roll.scrollLeft = ((x - g.F) / H) * g.ph; };
  const halt = () => { rising = false; if (trip) { cancelAnimationFrame(trip); trip = 0; } };
  /** Shows the needle at a moment without changing what the section speaks of. */
  const glide = (u) => { if (!g) return; if (g.p) { roll(u); } point(u, wk.at(W, u)); };

  // ---- hands
  E.back.onclick = () => { halt(); go(W.now); E.knob.focus({ preventScroll: true }); };
  E.wk.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const d = L.find((q) => q.k === +b.dataset.d); go(d.k ? d.a + 10 * H : W.now); };
  const hit = (e) => W.from + ((e.clientX - E.roll.getBoundingClientRect().left) / g.ph) * H; let held = null;
  // one rule everywhere: to the right is later. A wide window moves the needle itself; where the strip slides under it, a hand to the right brings on the hours to come, and the strip runs on a little when let go
  const drop = () => { held = null; E.tl.classList.remove('zheld'); }, grab = (e) => { E.tl.setPointerCapture(e.pointerId); E.tl.classList.add('zheld'); };
  E.tl.addEventListener('pointerdown', (e) => {
    if (!g || e.button || held) return; halt();
    if (g.p) held = { id: e.pointerId, x: e.clientX, t, on: false, trail: [[e.timeStamp, e.clientX]] }; else { held = { id: e.pointerId, on: true }; const x = hit(e); if (Math.abs(x - t) > 1.2 * H) go(x); else seek(x); grab(e); }
    if (e.pointerType === 'mouse' || !g.p) { e.preventDefault(); E.knob.focus({ preventScroll: true }); }
  });
  E.tl.addEventListener('pointermove', (e) => {
    if (!held || e.pointerId !== held.id) return; if (!g.p) { halt(); return seek(hit(e)); }
    const dx = e.clientX - held.x; if (!held.on) { if (Math.abs(dx) < 5) return; held.on = true; held.x = e.clientX; grab(e); return; }
    held.trail.push([e.timeStamp, e.clientX]); if (held.trail.length > 6) held.trail.shift(); seek(held.t + (dx / g.ph) * H);
  });
  E.tl.addEventListener('pointerup', (e) => {
    const q = held; if (!q || e.pointerId !== q.id) return; drop(); if (!q.on || !q.trail || X.still) return; const [a, b] = [q.trail[0], q.trail[q.trail.length - 1]], ms = b[0] - a[0]; if (ms < 8 || e.timeStamp - b[0] > 60) return;
    let v = clamp((b[1] - a[1]) / ms, -3, 3), last = performance.now(); const coast = (n) => { const dt = Math.min(50, n - last); last = n; v *= Math.exp(-dt / 320); if (gone || Math.abs(v) < 0.02) { trip = 0; return; } seek(t + ((v * dt) / g.ph) * H); trip = requestAnimationFrame(coast); }; if (Math.abs(v) > 0.08) trip = requestAnimationFrame(coast);
  }); E.tl.addEventListener('pointercancel', drop);
  E.tl.addEventListener('wheel', (e) => { if (!g || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); halt(); seek(t - (e.deltaX / Math.max(g.ph, 14)) * H); }, { passive: false });
  E.knob.addEventListener('keydown', (e) => { const m = { ArrowRight: H, ArrowUp: H, ArrowLeft: -H, ArrowDown: -H, PageUp: 24 * H, PageDown: -24 * H }[e.key]; if (m) { halt(); seek(Math.round(t / H) * H + m); } else if (e.key === 'Home') go(W.now); else if (e.key === 'End') go(end()); else return; e.preventDefault(); });
  const ro = new ResizeObserver(() => { spot = null; if (W && build()) { if (g.p) { roll(t); } show(t); } }); ro.observe(E.tl); const tick = setInterval(() => { if (!document.hidden) api.update(); }, 60e3);

  const api = {
    /** New numbers, another unit, or just a minute later. */
    update() { D = X.data(); const now = X.now(); W = wk.week(D, now); if (!W.hours.length) return; L = wk.days(W); if (live || !t) t = W.now; t = clamp(t, W.hours[0].t, end()); day = -1; strip(); put(E.upd, `Updated ${ice.clock(D.told ?? D.at, true)}`); if (build()) { if (g.p && !trip) { roll(t); } } rising = false; if (!trip) show(t); },
    go, seek(x) { halt(); seek(x); }, time: () => t, mark: (k) => W.marks[k], close() { gone = true; lets.abort(); cancelAnimationFrame(loose); box?.classList.remove('pull'); clearInterval(tick); ro.disconnect(); cancelAnimationFrame(trip); cancelAnimationFrame(due); art?.api.rest(true); },
  };
  api.update();
  painter(X).then((a) => { if (gone) return; art = a; a.look.f = looks; E.sky.prepend(a.c); a.c.classList.remove('zup'); a.api.rest(false); const s1 = now0; if (X.still || !s1) { a.api.set(s1 ?? sight(wk.at(W, t))); a.c.classList.add('zup'); return; }
    // it opens a few hours earlier, and the light and the needle come round to now together
    const ago = clamp(t - 3 * H, g?.p ? W.first : W.from, end()), s0 = sight(wk.at(W, ago)), t0 = performance.now(); rising = true; a.api.set(s0); glide(ago); requestAnimationFrame(() => a.c.classList.add('zup')); const come = (n) => { if (gone || trip || !rising || now0 !== s1) return; const k = clamp((n - t0) / 1600, 0, 1), e = 1 - (1 - k) ** 3; a.api.set(between(s0, s1, e)); glide(ago + (t - ago) * e); if (k < 1) requestAnimationFrame(come); else rising = false; }; requestAnimationFrame(come); }).catch((e) => { console.warn('sky', e.message); });
  return api;
}
