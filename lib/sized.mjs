// One number, --k, sizes every panel, button, and word on the page. The style sheet is written in full-size pixels; this multiplies them when the page is built.
// Hairlines, shadows, the map, and lengths written as PX keep their size. No text goes below 11 pixels.
const SIZE = /^(--(pad|sideW|cardW)|(min-|max-)?(width|height)|(padding|margin)(-\w+)?|(row-|column-)?gap|font|font-size|top|left|right|bottom|inset|border(-\w+)*-radius|grid-template-columns|background|contain-intrinsic-size)$/, KEEP = /\.(stage|hold|wait)\b|#map\b/;
const one = (n, text) => (text && Math.abs(n) * 0.69 < 11 ? `max(11px,calc(${n}px*var(--k)))` : `calc(${n}px*var(--k))`);
export function sized(css) {
  const urls = []; let s = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, (u) => `url(\u0001${urls.push(u) - 1}\u0001)`);
  s = s.replace(/([^{}]*)\{([^{}]*)\}/g, (all, sel, body) => (KEEP.test(sel.slice(sel.lastIndexOf(';') + 1)) ? all : `${sel}{${body.replace(/([-\w]+)(\s*:\s*)([^;]+)/g, (d, k, c, v) => (SIZE.test(k) ? k + c + v.replace(/(?<![\w.#-])-?\d*\.?\d+px\b/g, (l) => { const n = parseFloat(l); return Math.abs(n) <= 2 ? l : one(n, k.startsWith('font')); }) : d))}}`));
  return s.replace(/url\(\u0001(\d+)\u0001\)/g, (_, i) => urls[i]);
}
