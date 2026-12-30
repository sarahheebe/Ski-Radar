// How busy the runs are: whatever is open, everyone gets down, closed runs stay empty, and the guess does not hang on how people are taken to choose.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { busy } from '../tools/site/busy.mjs'; import { crowd } from '../lib/traffic.js'; import zones from '../lib/data/zones.js'; import runs from '../lib/data/runs.js';

const traffic = await busy(), at = (f, n) => { const r = runs.find((q) => q.n === n); let a = 0; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) a += f[k]; return a / r.z[1]; }, groomed = (i) => runs[i].d < 2 && !runs[i].t && !runs[i].m, all = { open: () => true, groomed, on: () => true };

test('every stretch gets a sensible factor, and the average groomed run is an ordinary one', () => {
  const f = traffic(all); assert.equal(f.length, zones.length); for (const v of f) assert.ok(v > 0.299 && v < 2.401); let a = 0, n = 0; runs.forEach((r, i) => { if (!groomed(i)) return; for (let k = r.z[0]; k < r.z[0] + r.z[1]; k++) { a += f[k]; n++; } }); assert.ok(Math.abs(a / n - 1) < 0.12, `${a / n}`);
});
test('the runs skiers call busy are busy, and bowls and chutes are not', () => {
  const f = traffic(all); for (const n of ['Ontario (Lower)', 'Homeward Bound (Mid)', 'Success', 'Birdseye', 'Silver Link']) assert.ok(at(f, n) > 1, `${n} ${at(f, n)}`); for (const n of ['Daly Chutes', 'Empire Bowl', 'Mayflower Chutes', 'Anchor Trees']) assert.ok(at(f, n) < 0.45, `${n} ${at(f, n)}`);
});
test('nobody is on a closed run, and the one left open beside them takes their people', () => {
  const g = traffic(all), shut = new Set(['Nabob', 'Legal Tender', 'North Star', 'Tycoon', 'Keno', 'Wizard', 'Homeward Bound (Upper)', 'Emerald']), f = traffic({ ...all, open: (i) => !shut.has(runs[i].n) }); for (const n of shut) assert.ok(at(f, n) < 0.301, n); assert.ok(at(f, 'Birdseye') > 1.15 * at(g, 'Birdseye'), `${at(g, 'Birdseye')} to ${at(f, 'Birdseye')}`);
});
test('people differ in how they choose, but the busy runs stay the same', () => {
  const rank = (f) => { const o = runs.map((r, i) => [at(f, r.n), i]).sort((a, b) => a[0] - b[0]), r = []; o.forEach(([, i], k) => (r[i] = k)); return r; }, base = rank(traffic(all)); for (const w of [[0.5, 0.16, 0.4, 60], [0.2, 0.03, 2.5, 120]]) { const r = rank(traffic({ ...all, ways: [w] })), m = (runs.length - 1) / 2; let p = 0, q = 0; r.forEach((x, i) => { p += (x - m) * (base[i] - m); q += (base[i] - m) ** 2; }); assert.ok(p / q > 0.85, `${p / q}`); }
});
test('holidays and long weekends are the busy days', () => { assert.equal(crowd('2026-12-30'), 1.4); assert.equal(crowd('2027-01-18'), 1.35); assert.equal(crowd('2027-02-13'), 1.35); assert.equal(crowd('2027-01-20'), 0.85); assert.equal(crowd('2027-01-23'), 1.1); });
