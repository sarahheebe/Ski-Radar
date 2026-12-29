// Directions: nothing closed is ever used, every level keeps to its runs, and the numbers add up.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { loadWorld, ask, readRuns } from '../src/world.js'; import { network, route, LEVELS } from '../src/route.js'; import { openAt, say, hoursToday } from '../src/spots.js';

const D = 'public/data/', H = 3600e3, was = globalThis.fetch; globalThis.fetch = async (u) => new Response(fs.readFileSync(u)); const W = await loadWorld(D + 'terrain.sr'); globalThis.fetch = was; W.cam = { nx: 1, ny: 1, st: 1, near: [], far: [], top: [] }; ask(W);
const runs = readRuns(JSON.parse(fs.readFileSync(D + 'runs.json'))), lifts = JSON.parse(fs.readFileSync(D + 'places.json')).lifts, ways = JSON.parse(fs.readFileSync(D + 'spots.json')), net = network(W, runs, lifts, ways), nine = Date.UTC(2026, 11, 30, 16), S = (i) => ({ spot: i }), day = (o, c) => () => [nine + (o - 9) * H, nine + (c - 9) * H];
const go = (from, to, o = {}) => route(net, { from, to, at: o.at ?? nine, level: o.level ?? 'expert', avoid: o.avoid ?? false, open: o.open ?? (() => true), iceAt: o.ice ?? (() => 0.1), hours: o.hours ?? day(8, 16) });

test('every place, lift and run can be reached, and left again, when everything is open', () => {
  const base = S('snow-park-lodge'), miss = []; for (const w of [...ways.spots.map((s) => S(s.i)), ...lifts.map((l) => ({ lift: l.k })), ...runs.map((r) => ({ run: r.idx }))]) { if (w.spot === base.spot) continue; if (!go(base, w)) miss.push(w); if (!go(w, base)) miss.push(w); } assert.deepEqual(miss, []);
});

test('closed runs and lifts are never part of a way, and each level keeps to its own runs', () => {
  const shut = new Set(runs.filter((r) => r.idx % 3 === 0).map((r) => r.idx)), off = new Set(lifts.filter((_, i) => i % 7 === 0).map((l) => l.k)), hours = (k) => (off.has(k) ? null : day(8, 16)()); let n = 0;
  for (const level in LEVELS) for (const a of ways.spots) for (const b of ways.spots.filter((_, i) => i % 9 === 0)) { if (a === b) continue; const r = go(S(a.i), S(b.i), { level, open: (i) => !shut.has(i), hours }); if (!r) continue; n++; for (const s of r.steps) { if (s.lift) assert.ok(!off.has(s.lift), s.lift); if (s.kind === 'ski' && s.run >= 0) { assert.ok(!shut.has(s.run), runs[s.run].name); assert.ok(runs[s.run].diff <= LEVELS[level].max, `${level}: ${runs[s.run].name}`); } } } assert.ok(n > 300, `${n} ways`);
});

test('a lift is only taken while it runs: before it opens you wait, after it closes there is no way', () => {
  const a = S('snow-park-lodge'), b = S('silver-lake-lodge'), r = go(a, b), early = go(a, b, { at: nine - 1.5 * H }), w = early.steps.find((s) => s.lift); assert.ok(r.secs < 20 * 60, `${r.secs}`); assert.ok(w.wait > 20 * 60 && early.secs > r.secs + 20 * 60); assert.equal(go(a, b, { at: nine + 8 * H }), null); assert.ok(go(a, b, { at: nine + 6.8 * H }), 'ten minutes before closing it still works');
});

test('avoiding ice goes around icy runs when it can, and says so when it cannot', () => {
  const a = S('snow-park-lodge'), b = S('grand-hyatt-deer-valley'), plain = go(a, b), bad = new Set(plain.steps.filter((s) => s.kind === 'ski' && s.len > 500 && s.run >= 0).map((s) => s.run).slice(-2)), ice = (z) => { const r = runs.find((q) => z >= q.first && z < q.first + q.count); return bad.has(r?.idx) ? 0.9 : 0.05; }, same = go(a, b, { ice }), mild = go(a, b, { ice, avoid: true }), top = (r) => Math.max(...r.steps.filter((s) => s.kind === 'ski').map((s) => s.ice)); assert.ok(top(same) > 0.8 || same.secs > plain.secs, 'the quick way crosses the ice or is longer'); assert.ok(top(mild) < 0.2, `${top(mild)}`); assert.equal(mild.forced, false); assert.ok(mild.secs >= same.secs);
  const all = go(a, b, { ice: () => 0.9, avoid: true }); assert.ok(all && all.forced);
});

test('time, distance and height add up over the steps', () => {
  for (const [a, b] of [['montage-deer-valley', 'canopy-deer-valley'], ['east-village-parking', 'cushings-cabin'], ['the-lodges-at-deer-valley', 'snowshoe-tommys']]) { const r = go(S(a), S(b)), sum = (f) => r.steps.reduce((q, s) => q + f(s), 0); assert.ok(Math.abs(sum((s) => s.secs) - r.secs) < 1); assert.equal(r.lifts, r.steps.filter((s) => s.lift).length); const p = net.spotBy.get(a).node, q = net.spotBy.get(b).node, rise = net.Z[q] - net.Z[p]; assert.ok(Math.abs(r.up - r.down - rise) < 60, `${a}: up ${r.up.toFixed(0)}, down ${r.down.toFixed(0)}, rise ${rise.toFixed(0)}`); assert.ok(r.skied > 200 && r.skied < 15000); }
});

test('a beginner takes longer than an expert, and swapping the ends gives a way back', () => {
  for (const [a, b] of [['snow-park-lodge', 'empire-canyon-lodge'], ['grand-hyatt-deer-valley', 'silver-lake-lodge'], ['stein-eriksen-lodge', 'grand-hyatt-deer-valley']]) { const slow = go(S(a), S(b), { level: 'beginner' }), fast = go(S(a), S(b)); assert.ok(slow.secs > fast.secs * 1.1, `${a} ${slow.secs} ${fast.secs}`); assert.ok(go(S(b), S(a), { level: 'beginner' })); }
});

test('places open and close at the hours the resort lists', () => {
  const s = (n) => ways.spots.find((q) => q.n === n), t = (d, h, m = 0) => Date.UTC(2026, 11, d, h + 7, m); assert.equal(say(s('Carpenter Café'), t(29, 9)), 'Open until 5 PM'); assert.equal(say(s('Carpenter Café'), t(29, 7)), 'Opens 8 AM'); assert.equal(say(s('Carpenter Café'), t(29, 17)), 'Opens Wed 8 AM'); assert.equal(say(s('Cast & Cut'), t(29, 18)), 'Opens Thu 5:30 PM'); assert.equal(say(s('Cast & Cut'), t(31, 18)), 'Open until 9 PM'); assert.equal(openAt(s('Apex'), t(29, 9)), null); assert.equal(hoursToday(s('Cast & Cut'), t(29, 9)), null);
});
