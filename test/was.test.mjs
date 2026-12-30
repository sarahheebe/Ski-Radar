// What GitHub leaves for pages that have to work out the ice themselves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, open, merge } from '../lib/was.js';

test('the snow and the memory come back as they were put away', () => {
  const Z = 7, W = 5, f = Float32Array.from({ length: Z * W }, (_, i) => (i % W === 0 ? i * 28 : (i - 17) * 0.7318251)), mem = { days: { '2026-12-30': { g: '012', o: '111', m: '000' } }, note: 'Éclair’s run' };
  const b = pack(mem, { key: 'state:10', value: { cp: 1798542000000, z: Buffer.from(f.buffer).toString('base64') } }, Z), r = open(b);
  assert.deepEqual(r.mem, mem); assert.equal(r.snow.key, 'state:10'); assert.equal(r.snow.value.cp, 1798542000000); assert.equal(r.snow.value.z.length, f.length);
  f.forEach((v, i) => { const e = Math.abs(r.snow.value.z[i] - v); if (i % W === 0) assert.equal(e, 0, 'counts of hours stay whole'); else assert.ok(e <= Math.abs(v) / 8000, `${v} came back as ${r.snow.value.z[i]}`); });
  const none = open(pack({ days: {} }, null, Z)); assert.equal(none.snow, null); assert.deepEqual(none.mem, { days: {} });
});
test('what a device saw itself fills the gaps and changes nothing else', () => {
  const mem = { seen: { DVE: [[1, -5], [3, -4]] }, days: { a: { g: '100', o: '110', m: '000' } }, wx: { base: { v: 20, at: 1, seen: 5 } }, last: { at: 5, s: '110' } }, own = { seen: { DVE: [[2, -4.5], [3, 9]], MBY: [[2, -8]] }, days: { a: { g: '010', o: '100', m: '001' }, b: { g: '111', o: '111', m: '000' } }, wx: { base: { v: 21, at: 6, seen: 7 } }, last: { at: 2, s: '000' } };
  const m = merge(structuredClone(mem), own); assert.deepEqual(m.seen, { DVE: [[1, -5], [2, -4.5], [3, -4]], MBY: [[2, -8]] }); assert.deepEqual(m.days, { a: { g: '110', o: '110', m: '001' }, b: { g: '111', o: '111', m: '000' } }); assert.equal(m.wx.base.v, 21); assert.equal(m.last.s, '110');
  assert.deepEqual(merge(structuredClone(mem), null), mem);
});
