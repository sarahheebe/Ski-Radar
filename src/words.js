// The pictures that names and places are made of. Each word, badge and number is painted once into one shared picture; a frame only moves copies of them around.
import { texture } from './gl.js';
import { BADGE } from './spots.js';

const RUN = '"Public Sans"', INK = [['#0c7a43', '#6ee7a6', '#0a1428'], ['#1a5fd0', '#8fbfff', '#0a1428'], null, ['#0a0f1c', '#ffffff', '#000000']], hue = (px) => Object.fromEntries([0, 1, 3].map((k) => [k, [`700 {} ${RUN}`, px, INK[k][0], '#ffffff', INK[k][1], INK[k][2]]]));
const STYLE = {   // font, size, light ink, light halo, dark ink, dark halo
  run: [`600 {} ${RUN}`, 11.5, '#0a1f4d', '#fffffff2', '#f1f6ff', '#0a1428ee'], shut: [`600 {} ${RUN}`, 10.5, '#5d6c8a', '#ffffffd9', '#9aa9c6', '#0a1428d9'],
  // a run you point at or choose wears the colour of its difficulty: green, blue or black; so do the runs of a way
  ...Object.fromEntries([['hot', 14], ['way', 13]].flatMap(([k, px]) => Object.entries(hue(px)).map(([d, s]) => [k + d, s]))),
  lift: [`600 {} ${RUN}`, 11, '#11553f', '#ffffffe6', '#a5e0ca', '#0a1428d9'], liftWay: [`650 {} ${RUN}`, 12.5, '#0b4a37', '#ffffff', '#a5e0ca', '#0a1428'], liftHot: [`700 {} ${RUN}`, 13.5, '#0b4a37', '#ffffff', '#a5e0ca', '#0a1428'],
  peak: ['500 {} Newsreader', 13.5, '#12244a', '#ffffffe6', '#eaf2ff', '#0a1428e6'], peakHot: ['600 {} Newsreader', 16, '#0b4bc4', '#ffffff', '#9cc4ff', '#0a1428'], lodge: [`700 {} ${RUN}`, 12, '#7a3f06', '#ffffffee', '#ffd9a0', '#0a1428e6'], spot: [`650 {} ${RUN}`, 11.5, '#5b3208', '#ffffff', '#ffe0b0', '#0a1428'], tag: [`650 {} ${RUN}`, 13.5],
};
/** Half the height of a rolled-out name, of the coloured disc in it, and of a badge at rest with its white rim. */
export const ROUND = { tag: 15, disc: 12.5, rest: 11.5 };

export function createWords(gl, WIDE = 2048, HIGH = 2048) {
  let tex = null, slots = new Map(), sx = 0, sy = 0, sh = 0, dpr = 1, dark = false, turn = 0, left = 0, owed = false; const sizes = new Map(), box = document.createElement('canvas'), g = box.getContext('2d', { willReadFrequently: true }), sans = (f, px) => `${f.replace('{}', px + 'px')}, system-ui, sans-serif`;
  function reset(k, d) { dpr = k; dark = d; slots = new Map(); sx = sy = sh = 0; turn++; if (tex) gl.deleteTexture(tex); tex = texture(gl, 'rgba8', WIDE, HIGH, null);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); }
  /** How large a name is, without painting it: `tw` the width of its words, `h` the height of its picture, `px` the size of its letters. */
  function size(text, kind) { const key = `${kind}|${text}`; let s = sizes.get(key); if (!s) { const [font, px] = STYLE[kind]; g.font = sans(font, px * 2); s = { tw: g.measureText(text).width / 2 + px * 0.2, h: px * 1.55, px }; sizes.set(key, s); } return s; }
  /** Finds room in the shared picture, paints there, and remembers where. When the picture is full it starts over; `turn` tells. */
  function paint(key, w, h, draw, more = {}) {
    w = Math.ceil(w); h = Math.ceil(h); if (sx + w > WIDE) { sx = 0; sy += sh + 1; sh = 0; } if (sy + h > HIGH) { slots = new Map(); sx = sy = sh = 0; turn++; } box.width = w; box.height = h; draw(w, h);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, sx, sy, gl.RGBA, gl.UNSIGNED_BYTE, box); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const s = { uv: [sx / WIDE, sy / HIGH, (sx + w) / WIDE, (sy + h) / HIGH], w: w / dpr, h: h / dpr, ...more }; slots.set(key, s); sx += w + 1; sh = Math.max(sh, h); return s;
  }
  /** A name with a halo, so that it can be read on snow and on trees. Only a few new ones are painted for each frame, unless one `must` be there at once; null means wait. */
  function word(text, kind, must = true) {
    const key = `${kind}|${text}`, s = slots.get(key); if (s) return s; if (!must && left-- <= 0) { owed = true; return null; } const [font, px, li, lh, di, dh] = STYLE[kind], p = px * dpr, f = sans(font, p); g.font = f; const wide = g.measureText(text).width;
    return paint(key, wide + p * 0.7, p * 1.55, (w) => { g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p * 0.34; g.strokeStyle = dark ? dh : lh; g.fillStyle = dark ? di : li; g.strokeText(text, w / 2, p * 0.79); g.fillText(text, w / 2, p * 0.79); }, { px, tw: wide / dpr + px * 0.2, f, text, wide });
  }
  /** Where its letters begin and end, as shares of its width, so that a name can bend between them. */
  function letters(s) { if (s.cuts) return s.cuts; g.font = s.f; const L = [...s.text], w = s.w * dpr, x0 = (w - s.wide) / 2, c = [0]; for (let k = 1, t = ''; k < L.length; k++) { t += L[k - 1]; c.push((x0 + g.measureText(t).width) / w); } c.push(1); return (s.cuts = c); }
  const icon = (badge, c, r) => { const b = BADGE[badge], a = g.createLinearGradient(0, c - r, 0, c + r); a.addColorStop(0, b.c[0]); a.addColorStop(1, b.c[1]); g.beginPath(); g.arc(c, c, r, 0, 7); g.fillStyle = a; g.fill(); g.save(); g.translate(c, c); g.scale((r * 1.06) / 12, (r * 1.06) / 12); g.translate(-12, -12); if (b.f) { g.fillStyle = '#fff'; g.fill(new Path2D(b.f), 'evenodd'); } if (b.s) { g.lineWidth = b.w * 1.08; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(new Path2D(b.s)); } g.restore(); };
  const rim = () => (dark ? '#0f1d3a' : '#ffffff'), shade = () => { g.shadowColor = dark ? 'rgba(0,0,0,.55)' : 'rgba(8,24,60,.34)'; g.shadowBlur = 3.5 * dpr; g.shadowOffsetY = 1 * dpr; }, plain = () => { g.shadowColor = 'transparent'; };
  /** The badge of a place at rest: a coloured disc with a picture in a white rim. */
  function badge(k) { const key = `badge|${k}`, r = ROUND.rest * dpr, m = 4 * dpr; return slots.get(key) ?? paint(key, 2 * (r + m), 2 * (r + m), (w) => { shade(); g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.fillStyle = rim(); g.fill(); plain(); icon(k, w / 2, r - 1.5 * dpr, 2.3); }); }
  /** The same disc, larger and without its rim, for a name that has rolled out. */
  function disc(k) { const key = `disc|${k}`, r = ROUND.disc * dpr; return slots.get(key) ?? paint(key, 2 * r + 2, 2 * r + 2, (w) => icon(k, w / 2, r, 2.1)); }
  /** The rounded strip a name rolls out on. Its two halves are its ends, and its middle column can be stretched. */
  function strip() { const key = 'strip', r = ROUND.tag * dpr, m = 6 * dpr; return slots.get(key) ?? paint(key, 2 * (r + m), 2 * (r + m), (w) => { shade(); g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.fillStyle = rim(); g.fill(); }, { m: 6 }); }
  /** The blue dot that shows where you are. */
  function here() { const key = 'here', r = 8 * dpr, m = 9 * dpr; return slots.get(key) ?? paint(key, 2 * (r + m), 2 * (r + m), (w) => { const c = w / 2, a = g.createRadialGradient(c, c, r, c, c, r + m); a.addColorStop(0, 'rgba(31,111,255,.42)'); a.addColorStop(1, 'rgba(31,111,255,0)'); g.fillStyle = a; g.beginPath(); g.arc(c, c, r + m, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, r + 1.2 * dpr, 0, 7); g.fill(); g.fillStyle = '#1f6fff'; g.beginPath(); g.arc(c, c, r - 1.4 * dpr, 0, 7); g.fill(); }); }
  /** The name on that strip. */
  function tag(text) { const key = `tag|${text}`, px = 13.5, p = px * dpr, f = sans(`650 {} ${RUN}`, p); if (slots.has(key)) return slots.get(key); g.font = f; return paint(key, g.measureText(text).width + 2, p * 1.4, (w, h) => { g.font = f; g.textBaseline = 'middle'; g.fillStyle = dark ? '#eaf1ff' : '#0a1f4d'; g.fillText(text, 1, h * 0.53); }); }
  /** How many places share a badge. */
  function number(n, k) { const key = `n|${n}|${k}`, p = 10 * dpr, f = sans(`750 {} ${RUN}`, p), h = 15 * dpr, m = 2 * dpr; if (slots.has(key)) return slots.get(key); g.font = f; const w = Math.max(h, g.measureText(String(n)).width + 7.5 * dpr); return paint(key, w + 2 * m, h + 2 * m, (W, H) => { g.beginPath(); g.roundRect(m, m, W - 2 * m, H - 2 * m, h / 2); g.fillStyle = rim(); g.fill(); g.lineWidth = 1.4 * dpr; g.strokeStyle = BADGE[k].c[1]; g.stroke(); g.font = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = dark ? '#eaf1ff' : '#0a1f4d'; g.fillText(String(n), W / 2, H * 0.535); }); }
  /** The end of a way: a badge with A or B, and its name beside it. */
  function pin(k, text) {
    const key = `pin|${k}|${text}`; if (slots.has(key)) return slots.get(key); const [font, px, li, lh, di, dh] = STYLE.spot, p = (px + 1) * dpr, r = 13 * dpr, m = 3 * dpr, f = sans(font, p); g.font = f; const wide = text ? g.measureText(text).width + p * 0.55 : 0, c = r + m;
    return paint(key, 2 * c + wide, 2 * c, (w) => { if (text) { g.font = f; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = p * 0.34; g.strokeStyle = dark ? dh : lh; g.fillStyle = dark ? di : li; g.strokeText(text, 2 * c + p * 0.05, c * 1.05); g.fillText(text, 2 * c + p * 0.05, c * 1.05); } g.beginPath(); g.arc(c, c, r + 1.5 * dpr, 0, 7); g.fillStyle = rim(); g.fill(); icon(k, c, r, 2.1); void w; }, { cx: (2 * c + wide) / 2 / dpr - c / dpr });
  }
  /** How wide a rolled-out name is. */
  const tagWidth = (text) => size(text, 'tag').tw;
  return { reset, size, tagWidth, begin(k) { left = k; owed = false; }, get owed() { return owed; }, word, letters, badge, disc, strip, here, tag, number, pin, get tex() { return tex; }, get turn() { return turn; } };
}
