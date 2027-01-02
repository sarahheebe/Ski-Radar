import test from 'node:test';
import assert from 'node:assert/strict';
import { PRICE, DRESS, say, hoursToday, suits } from '../src/spots.js';
import { readFileSync } from 'node:fs';
import { ladder, groups, face } from '../src/groups.js';

const { spots } = JSON.parse(readFileSync(new URL('../public/data/spots.json', import.meta.url))), rank = (s) => face(s.t), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('every place is behind exactly one badge, and badges keep their distance, at every zoom', () => {
  for (const kinds of [['lodge', 'stay', 'eat', 'shop', 'park'], ['eat'], ['stay', 'park']]) {
    const list = spots.filter((s) => kinds.includes(s.t)), steps = ladder(list, rank); assert.equal(new Set(steps.map((q) => q.s)).size, list.length);
    let was = new Set(); for (let gap = 900; gap > 4; gap *= 0.9) { const { by } = groups(steps, gap), own = new Set(by.values()); assert.equal(by.size, list.length); for (const s of was) assert.ok(own.has(s), `${s.n} went away on a closer look`); const o = [...own]; for (const a of o) for (const b of o) assert.ok(a === b || far(a, b) > gap); was = own; }
    assert.equal(was.size, list.length, 'all stand on their own close up');
  }
});
test('a lodge or hotel speaks for what is inside it', () => { const { by } = groups(ladder(spots, rank), 200), faces = [...new Set(by.values())]; for (const n of ['Snow Park Lodge', 'Silver Lake Lodge', 'Empire Canyon Lodge']) assert.ok(faces.some((s) => s.n === n), n); });
test('nothing to show is fine', () => { assert.deepEqual(ladder([]), []); assert.equal(groups([], 50).by.size, 0); });

test('every place to eat says what it serves, what it costs, and how people dress', () => {
  for (const s of spots.filter((s) => s.t === 'eat')) { assert.ok(s.f?.length > 4 && s.f.length < 42, s.n); assert.ok([1, 2, 3, 4].includes(s.m) && PRICE[s.m], s.n); assert.ok([0, 1, 2, 3].includes(s.d) && DRESS[s.d], s.n); }
  assert.ok(spots.filter((s) => s.t !== 'eat').every((s) => s.f == null)); assert.equal(new Set(spots.map((s) => s.i)).size, spots.length);
  for (const [n, x, y] of [['Christy Sports', 2178, 2475], ['Cole Sport', 2201, 2432], ['The Chateaux Deer Valley', 2182, 2344]]) { const s = spots.find((q) => q.n === n); assert.ok(far(s, { x, y }) < 30, n); }
});

test('a place that closes in between says so, and the filters for food work', () => {
  const t = (h, m = 0) => Date.UTC(2027, 0, 5, h + 7, m), s = spots.find((q) => q.n === 'RIME'); assert.equal(say(s, t(8)), 'Open until 11 AM'); assert.equal(say(s, t(13)), 'Opens 5 PM'); assert.equal(say(s, t(18)), 'Open until 9 PM'); assert.match(say(s, t(22)), /^Opens Wed 7 AM$/); assert.equal(hoursToday(s, t(12)).length, 2);
  const f = { now: false, m: new Set([4]), u: new Set() }; assert.ok(suits(s, f, t(12))); f.now = true; assert.ok(!suits(s, f, t(12)) && suits(s, f, t(18))); f.u.add(0); assert.ok(!suits(s, f, t(18))); assert.ok(suits(spots.find((q) => q.t === 'park'), f, t(12)));
});
