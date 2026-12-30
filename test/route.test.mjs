// Directions: nothing closed is ever used, every level keeps to its runs, and the numbers add up.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { loadWorld, ask, readRuns } from '../src/world.js'; import { network, route, LEVELS } from '../src/route.js'; import { openAt, say, hoursToday } from '../src/spots.js'; import { pieces } from '../src/edges.js'; import { hand } from '../src/wheel.js';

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

test('no run is painted over its neighbour', () => {
  const C = 4, taken = new Map(); let twice = 0, all = 0; const put = (run, q) => { const x0 = Math.floor(Math.min(...q.map((p) => p[0])) / C), x1 = Math.ceil(Math.max(...q.map((p) => p[0])) / C), y0 = Math.floor(Math.min(...q.map((p) => p[1])) / C), y1 = Math.ceil(Math.max(...q.map((p) => p[1])) / C); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x * C, Y = y * C, side = q.map((a, i) => { const b = q[(i + 1) % q.length]; return (b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0]); }); if (!side.every((v) => v > 0.01) && !side.every((v) => v < -0.01)) continue; const k = x * 65536 + y, was = taken.get(k); if (was === undefined) { taken.set(k, run); all++; } else if (was !== run) twice++; } };
  for (const r of runs) { r.lines.forEach((L, i) => { for (const l of pieces(L, r.e?.[i], r.tips?.[i])) for (let k = 0; k + 1 < l.length; k++) { const a = l[k], b = l[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, u = -dy / n, v = dx / n; put(r.idx, [[a[0] + u * a[2], a[1] + v * a[2]], [b[0] + u * b[2], b[1] + v * b[2]], [b[0] - u * b[2], b[1] - v * b[2]], [a[0] - u * a[2], a[1] - v * a[2]]]); } }); assert.ok(r.poly || r.lines.some((L, i) => pieces(L, r.e?.[i], r.tips?.[i]).length), `${r.name} is drawn`); }
  // bowls and tree areas against everything else
  const inside = (P, x, y) => { let o = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) o = !o; return o; }; let hit = 0; for (const r of runs.filter((q) => q.poly)) { const [x0, y0, x1, y1] = r.box; for (let y = Math.ceil(y0 / C); y * C < y1; y++) for (let x = Math.ceil(x0 / C); x * C < x1; x++) if (inside(r.poly, x * C, y * C)) { const was = taken.get(x * 65536 + y); if (was !== undefined) hit++; else taken.set(x * 65536 + y, r.idx); } }
  assert.equal(hit, 0, 'areas overlap something'); assert.ok(twice / all < 0.002, `${twice} of ${all} spots are painted twice`);
});

test('a trackpad is told from a mouse wheel in every browser', () => {
  const E = (o) => ({ deltaMode: 0, deltaX: 0, deltaY: 0, ctrlKey: false, ...o }), one = (...l) => { const h = hand(); let t = 0; return l.map((o) => h(E(o), (t += 16))).join(' '); };
  assert.equal(one({ deltaY: 1, wheelDeltaY: -3 }, { deltaY: 40, wheelDeltaY: -120 }, { deltaX: 3, deltaY: 60, wheelDeltaY: -180 }), 'fingers fingers fingers', 'Chrome on a Mac, trackpad');
  assert.equal(one({ deltaY: 4.000244140625, wheelDeltaY: -12 }, { deltaY: 12.000732421875, wheelDeltaY: -36 }), 'wheel wheel', 'a wheel mouse on a Mac, Safari and Chrome'); assert.equal(one({ deltaY: 4.000244140625, wheelDeltaY: -120 }), 'wheel');
  assert.equal(one({ deltaMode: 1, deltaY: 3 }), 'wheel', 'Firefox, wheel mouse'); assert.equal(one({ deltaY: 2, wheelDeltaY: -6 }, { deltaX: -5, deltaY: 11 }), 'fingers fingers', 'Firefox, trackpad'); assert.equal(one({ deltaY: 100, wheelDeltaY: -120 }), 'wheel', 'Chrome on Windows'); assert.equal(one({ deltaY: 3, ctrlKey: true }), 'pinch'); assert.equal(one({ deltaX: 7 }), 'fingers', 'sideways');
});
