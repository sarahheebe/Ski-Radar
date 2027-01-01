import { both as later } from './up.js';
// What one refresh leaves for the next, packed small enough to send to a phone: a line of text with the memory, then the state of the
// snow, each number cut to four good digits and its bytes sorted by meaning, so that they squeeze to a third.
const CUT = 11;   // of the 23 bits after the point; what stays is good to one part in 8,000

/** `snow` is what lib/refresh.js gave its store: {key, value: {cp, z}}, with `z` as text. `zones` is how many stretches it holds. */
export function pack(mem, snow, zones) {
  const b = Buffer.from(snow?.value?.z ?? '', 'base64'), u = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), N = u.length, W = N / zones;
  const head = new TextEncoder().encode(JSON.stringify({ mem, key: snow?.key, cp: snow?.value?.cp, zones, n: N })), o = new Uint8Array(4 + head.length + 4 * N); new DataView(o.buffer).setUint32(0, head.length, true); o.set(head, 4);
  const at = 4 + head.length, half = 1 << (CUT - 1), mask = ~((1 << CUT) - 1);
  for (let k = 0; k < zones; k++) for (let f = 0; f < W; f++) { const v = ((u[k * W + f] + half) & mask) >>> 0, i = at + f * zones + k; for (let p = 0; p < 4; p++) o[i + p * N] = v >>> (8 * p); }
  return o;
}
/** The memory, and the snow with `z` as numbers. */
export function open(b) {
  const len = new DataView(b.buffer, b.byteOffset).getUint32(0, true), { mem, key, cp, zones, n } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + len))), at = 4 + len, u = new Uint32Array(n), W = n / zones;
  for (let k = 0; k < zones; k++) for (let f = 0; f < W; f++) { const i = at + f * zones + k; u[k * W + f] = b[i] | (b[i + n] << 8) | (b[i + 2 * n] << 16) | (b[i + 3 * n] << 24); }
  return { mem, snow: n ? { key, value: { cp, z: new Float32Array(u.buffer) } } : null };
}
/** Adds what this device has seen itself: readings of the stations, and days of grooming that nobody else wrote down. */
export function merge(mem, own) {
  if (!own) return mem; mem.seen ??= {}; for (const id in own.seen ?? {}) { const m = new Map((mem.seen[id] ?? []).map((x) => [x[0], x])); for (const x of own.seen[id]) if (!m.has(x[0])) m.set(x[0], x); mem.seen[id] = [...m.values()].sort((a, b) => a[0] - b[0]); }
  mem.days ??= {}; for (const d in own.days ?? {}) { const a = mem.days[d], b = own.days[d]; if (!a) { mem.days[d] = b; continue; } const both = (k) => Array.from({ length: Math.max(a[k].length, b[k].length) }, (_, i) => Math.max(+(a[k][i] ?? 0), +(b[k][i] ?? 0))).join(''), last = (a.said ?? 0) >= (b.said ?? 0) ? a : b;
    mem.days[d] = { g: last.said ? last.g : both('g'), o: both('o'), m: both('m'), ...(a.l || b.l ? { l: [...new Set(`${a.l ?? ''},${b.l ?? ''}`.split(',').filter(Boolean))].join(',') } : {}), ...(last.said ? { said: last.said } : {}) }; }
  if (own.up || mem.up) mem.up = later(mem.up, own.up); if (own.log) mem.log = { ...own.log, ...mem.log }; if ((own.last?.at ?? 0) > (mem.last?.at ?? 0)) mem.last = own.last; for (const p in own.wx ?? {}) if ((own.wx[p].seen ?? 0) > (mem.wx?.[p]?.seen ?? 0)) (mem.wx ??= {})[p] = own.wx[p]; return mem;
}
