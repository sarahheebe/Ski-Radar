// When something closed was last open, what keeps it closed, and when it could open: nothing is claimed that the numbers do not show.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { seen, both } from '../lib/up.js'; import { merge } from '../lib/was.js'; import { fresher } from '../lib/resort.js'; import { closures, lastOpen } from '../src/shut.js'; import { readRuns } from '../src/world.js';
const runs = [{ n: 'Birdseye' }, { n: 'Nabob' }, { n: 'Keno' }], now = Date.parse('2027-01-01T10:00:00-0700'), H = 3600e3, feed = (r, l) => ({ runs: Object.fromEntries(runs.map((x, i) => [x.n.toLowerCase(), { s: r[i], g: 0, m: 0 }])), lifts: { a: { n: 'A', s: l }, b: { n: 'B', s: 4 } }, wx: {} });
const days = { '2026-12-29': { o: '110', g: '', m: '', l: 'a,b' }, '2026-12-30': { o: '110', g: '', m: '', l: 'a,b' }, '2026-12-31': { o: '100', g: '', m: '', l: 'a' } };

test('the record begins with the days already written down, and then keeps the minute', () => {
  const mem = { days: structuredClone(days) }, u = seen(mem, runs, feed([0, 0, 0], 1), now); assert.deepEqual(u.r, ['2026-12-31', '2026-12-30', 0]); assert.deepEqual(u.l, { a: now }); assert.deepEqual(u.from, ['2026-12-29', '2027-01-01']);
  assert.deepEqual(seen(mem, runs, feed([1, 0, 0], 1), now + H).r, [now + H, '2026-12-30', 0]); assert.deepEqual(seen(mem, runs, feed([1, 1, 1], 2), now + 9 * H).r, [now + H, '2026-12-30', 0], 'runs listed as open at night, with no lift turning, do not count');
  assert.deepEqual(u.usual, { r: '100', l: ['a'] }, 'rarely closed: open on every day so far'); assert.equal(seen({ days: { '2026-12-31': days['2026-12-31'] } }, runs, feed([0, 0, 0], 1), now).usual.r, '000', 'one day is no habit');
});
test('two records become one, and the page keeps its own sightings', () => {
  const a = { r: { x: 5, y: '2026-12-30' }, l: {}, from: ['2026-12-30', '2027-01-01'] }, b = { r: { x: 9, y: '2026-12-29' }, l: { a: 3 }, from: ['2026-12-29', '2027-01-02'] }; assert.deepEqual(both(a, b), { r: { x: 9, y: '2026-12-30' }, l: { a: 3 }, from: ['2026-12-29', '2027-01-01'] }); assert.equal(merge({ days: {} }, { days: {}, up: b }).up.l.a, 3);
  const D = { runs: ['100', '000', '000'], lifts: {}, here: {}, up: { r: [1, 0, 0], l: {}, from: ['', ''] } }; assert.deepEqual(fresher(D, feed([0, 1, 0], 1), runs.map((r) => r.n), now).up.r, [1, now, 0]);
});
test('last open in plain words', () => { const f = '2026-12-29'; assert.equal(lastOpen(now - H, f, now), 'Today, around 9:00 AM'); assert.equal(lastOpen('2026-12-31', f, now), 'Yesterday'); assert.equal(lastOpen('2026-12-29', f, now), 'Tuesday'); assert.equal(lastOpen('2026-12-12', f, now), 'December 12'); assert.equal(lastOpen(0, f, now), 'Not since December 29, when our records begin'); assert.equal(lastOpen(0, '2027-01-01', now), 'No record before today'); });

const R = readRuns(JSON.parse(fs.readFileSync('public/data/runs.json'))), P = JSON.parse(fs.readFileSync('public/data/places.json')), u = { wind: (w) => `${Math.round(w)} mph`, deep: (n) => `${n}″` };
/** A day at the resort: `wind` by the hour, lifts by name, everything else open. */
function at({ wind = () => 10, lifts = {}, shut = [], snow = {}, making = [], gust = 12, usual = ['nabob'], before = 0 }) {
  const n = 61, row = (f) => Array.from({ length: n }, (_, i) => f(i)), t0 = now - 2 * H, D = { t0, n, wx: { base: row(() => 25), top: row(() => 15), wind: row(wind), dir: row(() => 200), cloud: row(() => 50), snow: row(() => 0), rain: row(() => 0) }, here: { summit: { t: 15, w: wind(2), g: gust } }, snow: { h24: 0, h48: 0, base: 60, ...snow }, lifts: Object.fromEntries(P.lifts.map((l) => [l.k, { n: l.n, s: lifts[l.k] ?? 1, h: [[480, 960]] }])) };
  D.status = R.map((r) => (shut.includes(r.id) ? 0 : 1)); D.runs = R.map((r, i) => `${D.status[i]}0${making.includes(r.id) ? 1 : 0}`); D.up = { r: R.map((r) => (shut.includes(r.id) ? before : now)), l: { sultanexpress: now - H }, from: ['2026-12-29', '2026-12-29'], usual: { r: R.map((r) => (usual.includes(r.id) ? 1 : 0)).join(''), l: [] } }; return closures({ D, runs: R, lifts: P.lifts, u, now });
}
const L = (k) => P.lifts.find((l) => l.k === k), run = (id) => R.find((r) => r.id === id);
test('a lift on hold: wind when it blows, and it waits for the hour it should ease', () => {
  const x = at({ wind: (i) => (i < 6 ? 40 : 12), gust: 55, lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')); assert.match(x.why, /^Likely wind\. Gusts reach 55 mph/); assert.match(x.next, /^Possibly today around 2 PM/); assert.equal(x.held, true); assert.equal(x.last, 'Today, around 9:00 AM');
  assert.match(at({ wind: (i) => (i < 20 ? 40 : 12), gust: 55, lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')).next, /^Possibly tomorrow morning/); assert.match(at({ wind: () => 40, lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')).next, /^Not soon/);
  assert.match(at({ wind: (i) => (i < 20 ? 30 : 12), lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')).next, /^Possibly later today, during a lull\. The wind should ease for good tomorrow\.$/, 'a wind other lifts still run in'); assert.match(at({ snow: { h24: 14, h48: 14 }, lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')).why, /^Likely new snow\. 14″/); assert.match(at({ lifts: { sultanexpress: 4 } }).lift(L('sultanexpress')).why, /mechanical or safety/); assert.equal(at({}).lift(L('sultanexpress')), null);
});
test('a closed run: its lift, the snow guns, or too little snow', () => {
  const hail = R.filter((r) => r.area === 'Hail Peak').map((r) => r.id); assert.match(at({ shut: hail, lifts: { hailpeakexpress: 0 } }).run(run('hill-yeah-upper')).why, /^Hail Peak Express, the lift that leads to it, is closed/); assert.match(at({ shut: ['dart'], making: ['dart'] }).run(run('dart')).why, /making snow/); assert.match(at({ shut: ['kebob'] }).run(run('kebob')).why, /stumps/); assert.match(at({ shut: ['kebob'] }).run(run('kebob')).next, /^Probably not this week/); assert.equal(at({}).run(run('kebob')), null);
});
test('the brief names only what is rarely closed', () => { const l = at({ shut: ['nabob', 'kebob'], lifts: { sultanexpress: 4, mayflower: 0 } }).rare(); assert.deepEqual(l.flatMap((x) => x.names.map((n) => n.name)).sort(), ['Nabob', 'Sultan Express']); assert.deepEqual(at({}).rare(), []); });
test('several runs closed for one reason are spoken of together', () => {
  const ask = (ids) => at({ snow: { h24: 18, h48: 20 }, shut: ids, usual: ids, before: now - 20 * H }).rare(), one = ask(['nabob']), two = ask(['nabob', 'birdseye']);
  assert.equal(one.length, 1); assert.match(one[0].why, /crews have to check (and groom )?it first/); assert.equal(two.length, 1); assert.equal(two[0].names.length, 2); assert.match(two[0].why, /crews have to check (and groom )?them first/); assert.doesNotMatch(two[0].why, /\bit\b/);
});
