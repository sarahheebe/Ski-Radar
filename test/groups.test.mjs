import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ladder, groups } from '../src/groups.js';

const { spots } = JSON.parse(readFileSync(new URL('../public/data/spots.json', import.meta.url))), RANK = { lodge: 0, stay: 1, eat: 2, shop: 3, park: 4 }, rank = (s) => RANK[s.t], far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('every place is behind exactly one badge, and badges keep their distance, at every zoom', () => {
  for (const kinds of [['lodge', 'stay', 'eat', 'shop', 'park'], ['eat'], ['stay', 'park']]) {
    const list = spots.filter((s) => kinds.includes(s.t)), steps = ladder(list, rank); assert.equal(new Set(steps.map((q) => q.s)).size, list.length);
    let was = new Set(); for (let gap = 900; gap > 4; gap *= 0.9) { const { by } = groups(steps, gap), own = new Set(by.values()); assert.equal(by.size, list.length); for (const s of was) assert.ok(own.has(s), `${s.n} went away on a closer look`); const o = [...own]; for (const a of o) for (const b of o) assert.ok(a === b || far(a, b) > gap); was = own; }
    assert.equal(was.size, list.length, 'all stand on their own close up');
  }
});
test('a lodge or hotel speaks for what is inside it', () => { const { by } = groups(ladder(spots, rank), 200), faces = [...new Set(by.values())]; for (const n of ['Snow Park Lodge', 'Silver Lake Lodge', 'Empire Canyon Lodge']) assert.ok(faces.some((s) => s.n === n), n); });
test('nothing to show is fine', () => { assert.deepEqual(ladder([]), []); assert.equal(groups([], 50).by.size, 0); });
