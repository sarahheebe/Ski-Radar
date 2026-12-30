import test from 'node:test'; import assert from 'node:assert'; import { picks } from '../src/card.js'; import { dayKey, hourOf } from '../src/ice.js';
const H = 3600e3, t0 = Date.UTC(2026, 11, 30, 2), n = 61, D = (f) => ({ t0, n, rp: Float32Array.from({ length: n }, (_, i) => f(i, hourOf(t0 + i * H))) }), run = { idx: 0 };
test('least and most ice are two hours of one day', () => {
  const falling = D((i) => 0.9 - i * 0.014), at = (x) => hourOf(x[1]);   // icier today than at any hour tomorrow, which used to give 4 PM twice
  for (let now = 0; now < n; now += 0.5) for (let h = 0; h < n; h += 3) for (const d of [falling, D((i, q) => 0.4 + 0.3 * Math.sin(q / 3)), D((i) => (i * 37 % 11) / 11)]) { const p = picks(d, run, now, h); if (!p) continue; assert.equal(dayKey(p.lo[1]), dayKey(p.hi[1])); assert.notEqual(p.lo[1], p.hi[1]); assert.ok(p.lo[0] < p.hi[0]); assert.ok(p.lo[1] >= t0 + now * H && at(p.lo) >= 9 && at(p.hi) <= 16); }
});
test('it speaks of the day looked at, of the next one in the evening, and the first of equal hours counts', () => {
  const d = D((i, q) => (q < 12 ? 0.6 : q === 14 ? 0.2 : 0.6)), day = (h) => dayKey(t0 + h * H), p = picks(d, run, 12, 12);   // 7 AM on Wednesday
  assert.equal(hourOf(p.hi[1]), 9); assert.equal(hourOf(p.lo[1]), 14); assert.equal(dayKey(p.lo[1]), day(12)); assert.equal(dayKey(picks(d, run, 12, 40).lo[1]), day(40)); assert.equal(dayKey(picks(d, run, 23, 23).lo[1]), day(40));
});
