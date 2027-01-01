// The Weather section: the week in hours, its words, and its facts.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as wk from '../src/week.js'; import { rounds, curve } from '../src/weather.js'; import { scene, between, tint } from '../src/sky.js';
const H = 3600e3, M0 = Date.UTC(2027, 0, 10, 7), u = { temp: (f) => `${Math.round(f)}°`, wind: (w) => `${Math.round(w)} mph`, deep: (i) => `${i}″`, range: (a, b) => `${a}–${b}″`, high: (m) => `${Math.round((m * 3.28084) / 100) * 100} ft` };
/** A week of made-up weather around the hour `h` of January 10: each thing is a function of the hours since that midnight. */
function D(h, f = {}, more = {}) {
  const now = M0 + h * H, t0 = Math.floor(now / H) * H - 12 * H, of = (k, usual) => f[k] ?? (() => usual), all = { base: of('base', 30), mid: of('mid', 26), top: of('top', 20), rh: of('rh', 60), wind: of('wind', 10), dir: of('dir', 270), cloud: of('cloud', 10), snow: of('snow', 0), rain: of('rain', 0) }, part = (a, n) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, Array.from({ length: n }, (_, i) => v((t0 - M0) / H + a + i))]));
  const dawn = Math.max(0, Math.round((t0 - M0) / H)); return { t0, n: 61, at: now, now: 12, wx: part(0, 61), later: part(61, 120), early: dawn ? part(-dawn, dawn) : null, lifts: { a: { n: 'First Lift', s: 2, h: [[540, 960]] }, b: { n: 'Late Lift', s: 2, h: [[540, 975]] } }, ...more };
}
const at = (h, f, more) => { const d = D(h, f, more), W = wk.week(d, d.at); return { W, L: wk.days(W), now: d.at }; }, fact = (F, k) => F.find((x) => x.k === k), strip = (t) => [t.v, t.t, t.g].filter(Boolean).join(' ');

test('seven days from today on, hour by hour without a gap, also late in the evening', () => {
  for (const h of [0.5, 7, 13, 23.5]) { const { W, L } = at(h); assert.equal(L.length, 7); assert.equal(L[0].k, 0); assert.ok(W.hours[0].t <= W.from, `from midnight on at ${h}`); for (let i = 1; i < W.hours.length; i++) assert.equal(W.hours[i].t - W.hours[i - 1].t, H); assert.ok(W.hours[W.hours.length - 1].t >= W.marks[7]); assert.ok(W.first <= W.now - 6 * H, 'and six hours back for the needle on a phone'); }
});
test('the thermometers win for now, and the forecast takes over within half a day', () => {
  const { W, now } = at(10, {}, { here: { base: { t: 24 }, mid: { t: 21 }, summit: { t: 15, w: 22 } } }); const a = wk.at(W, now), b = wk.at(W, now + 14 * H); assert.ok(Math.abs(a.base - 24) < 0.1 && Math.abs(a.mid - 21) < 0.1 && Math.abs(a.top - 15) < 0.1 && Math.abs(a.wind - 22) < 0.1); assert.ok(Math.abs(b.base - 30) < 0.2 && Math.abs(b.wind - 10) < 0.2);
  const wild = at(10, {}, { here: { base: { t: -40 }, summit: { t: null, w: 90 } } }); assert.equal(wk.at(wild.W, wild.now).base, 30, 'a broken gauge is ignored');
  const stale = at(10, {}, { here: { base: { t: 24 } }, told: M0 }); assert.equal(wk.at(stale.W, stale.now).base, 30, 'and so is an old reading');
});
test('what falls is counted by the hour it falls in', () => { const { W } = at(0, { snow: (h) => (h === 11 ? 3 : 0) }); assert.equal(wk.at(W, M0 + 10.5 * H).mm, 3); assert.equal(wk.at(W, M0 + 11.2 * H).mm, 0); assert.ok(wk.at(W, M0 + 10.5 * H).snow > 0.4); });
test('a moment in two or three words', () => {
  const v = (o) => wk.condition({ mm: 0, rain: 0, cloud: 5, wind: 8, sun: 25, night: false, ...o }, o.fresh ?? 0).word;
  assert.equal(v({}), 'Sunny'); assert.equal(v({ fresh: 5 }), 'Bluebird'); assert.equal(v({ night: true, sun: -30 }), 'Clear'); assert.equal(v({ cloud: 55 }), 'Partly cloudy'); assert.equal(v({ cloud: 97 }), 'Cloudy'); assert.equal(v({ mm: 3, cloud: 99 }), 'Heavy snow'); assert.equal(v({ mm: 0.5, cloud: 99 }), 'Light snow'); assert.equal(v({ mm: 0.1, cloud: 99 }), 'Flurries'); assert.equal(v({ rain: 1, cloud: 99 }), 'Rain'); assert.equal(v({ rain: 1, mm: 1, cloud: 99 }), 'Snow and rain'); assert.equal(v({ wind: 45 }), 'Sunny and windy'); assert.equal(v({ wind: 45, cloud: 60 }), 'Windy'); assert.equal(v({ wind: 45, cloud: 95 }), 'Cloudy and windy');
});
test('the outlook says what kind of day it will be', () => {
  const say = (f, k = 1, h = 6) => { const { W, L } = at(h, f); return wk.outlook(W, L[k]); };
  assert.equal(say({}), 'Sun all day. Hardly any wind.'); assert.match(say({ cloud: () => 100 }), /^Clouds all day\./); assert.match(say({ snow: () => 1.5, cloud: () => 100 }), /^Snow all day\./); assert.match(say({ snow: () => 3, cloud: () => 100 }), /^Heavy snow all day\./); assert.match(say({ snow: (h) => (h >= 36 && h <= 45 ? 1.2 : 0), cloud: () => 20 }), /^Sun at first, then snow from midday on\./);
  assert.match(say({ wind: () => 45, top: () => 32, base: () => 38 }), /Strong wind up high\.$/); assert.match(say({ wind: () => 45, top: () => 2 }), /up high, with strong wind\.$/); assert.match(say({ base: () => 48, top: () => 40 }), /Warm at the base\.$/); assert.match(say({ rain: () => 1, base: () => 44, cloud: () => 100 }), /^Rain all day\./); assert.match(say({}, 6), /^An early look: sun all day\./);
});
test('six facts for a day ahead', () => {
  const { W, L } = at(6, { wind: (h) => (h > 24 ? 44 : 10) }), F = wk.facts(W, L[1], u); assert.deepEqual(F.map((x) => x.k), ['Best hours', 'Wind holds', 'Light', 'Freezing level', 'New snow', 'Sunset']); assert.equal(fact(F, 'Wind holds').v, 'Likely'); assert.ok(fact(F, 'Wind holds').hot); assert.equal(fact(F, 'Light').v, 'Bright all day'); assert.equal(fact(F, 'Freezing level').v, 'Below the base'); assert.equal(fact(F, 'New snow').v, 'None'); assert.match(fact(F, 'Sunset').v, /^5:1[89] PM$/);
  const calm = at(6, { wind: (h) => (h % 24 === 12 || h % 24 === 13 ? 8 : 32), cloud: () => 10 }); assert.match(fact(wk.facts(calm.W, calm.L[1], u), 'Best hours').v, /^(11 AM–1 PM|12–2 PM)$/); assert.match(fact(wk.facts(calm.W, calm.L[1], u), 'Best hours').t, /^The lightest wind/);
  const hold = at(11, {}, { lifts: { a: { n: 'A', s: 1, h: [[540, 960]] }, b: { n: 'B', s: 4, h: [[540, 960]] }, c: { n: 'C', s: 4, h: [[540, 960]] } } }); assert.equal(fact(wk.facts(hold.W, hold.L[0], u), 'Wind holds').v, '2 lifts on hold');
});
test('new snow: the night and the day are told apart, the bigger one first', () => {
  const F = (snow, k = 1) => { const { W, L } = at(6, { snow, cloud: () => 100 }); return fact(wk.facts(W, L[k], u), 'New snow'); };
  const night = F((h) => (h > 20 && h <= 30 ? 1.3 : 0)); assert.match(night.v, /^\d+–\d+″$/); assert.equal(night.t, 'Overnight'); const day = F((h) => (h > 34 && h <= 42 ? 1.5 : 0)); assert.match(day.v, /^\d+–\d+″$/); assert.equal(day.t, 'During the day'); const both = F((h) => (h === 28 ? 0.9 : h > 34 && h <= 42 ? 1.5 : 0)); assert.match(both.t, /^During the day, after (a dusting|about 1″) overnight$/);
});
test('once the lifts have closed the facts are about the night and the morning', () => {
  const { W, L, now } = at(19, { base: (h) => (h < 21 ? 36 : 28), wind: (h) => (h === 26 ? 40 : 12), snow: (h) => (h > 27 && h < 31 ? 1 : 0) }, { snow: { h24: 3 } }); assert.ok(now); assert.equal(L[0].name, 'Tonight'); const F = wk.facts(W, L[0], u); assert.deepEqual(F.map((x) => x.k), ['New snow', 'Wind overnight', 'Low tonight', 'Overnight freeze', 'Night sky', 'First lift']);
  assert.match(fact(F, 'New snow').t, /^By the first lift, on top of 3″ from the last day$/); assert.equal(fact(F, 'Wind overnight').v, '40 mph'); assert.match(fact(F, 'Wind overnight').t, /^Strongest at 2 AM, easing by the first lift$/); assert.equal(fact(F, 'Low tonight').v, '28°'); assert.equal(fact(F, 'Overnight freeze').v, 'From 9 PM'); assert.equal(fact(F, 'First lift').v, '9 AM'); assert.match(fact(F, 'First lift').t, /^Monday\. Sunrise at 7:\d\d AM$/);
  const two = at(14.2); assert.equal(wk.facts(two.W, two.L[0], u)[0].k, 'Last lift'); assert.deepEqual([wk.facts(two.W, two.L[0], u)[0].v, wk.facts(two.W, two.L[0], u)[0].t], ['4:15 PM', 'Late Lift closes last']);
});
test('no weather makes it stumble', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wave = (lo, hi) => { const a = rnd() * 6, b = 4 + rnd() * 20, m = lo + rnd() * (hi - lo), s = (rnd() * (hi - lo)) / 2; return (h) => Math.max(lo, Math.min(hi, m + s * Math.sin(h / b + a))); };
  for (let k = 0; k < 160; k++) {
    const top = wave(-15, 45), gap = rnd() * 16 - 3, f = { top, base: (h) => top(h) + gap, mid: (h) => top(h) + gap / 2, wind: wave(0, 85), cloud: wave(0, 100), snow: rnd() < 0.5 ? wave(-4, 6) : () => 0, rain: rnd() < 0.2 ? wave(-2, 4) : () => 0, rh: wave(20, 100) }; for (const q of ['snow', 'rain']) { const g = f[q]; f[q] = (h) => Math.max(0, g(h)); }
    const h = rnd() * 24, { W, L } = at(h, f, rnd() < 0.5 ? { snow: { h24: Math.round(rnd() * 20), base: 40 } } : {}); assert.equal(L.length, 7);
    for (const d of L) { const say = wk.outlook(W, d), F = wk.facts(W, d, u), all = [say, d.name, ...F.map((x) => x.k + ' ' + strip(x))].join(' | '); assert.doesNotMatch(all, /undefined|NaN|null|Infinity|\[object/, all); assert.doesNotMatch(say, /\d/, 'no numbers in the sentence'); assert.match(say, /^[A-Z].*\.$/); assert.ok(F.length >= 5 && F.length <= 6, `${F.length} facts at ${h}: ${all}`); if (d.k) assert.equal(F.length, 6); assert.ok(F.every((x) => x.v.length <= 18), all); }
    for (const x of [0, 5.3, 40, 160]) { const v = wk.at(W, W.from + x * H); assert.ok(['base', 'mid', 'top', 'feel', 'wind', 'feelMid', 'feelBase', 'snow', 'flakes'].every((q) => Number.isFinite(v[q]))); assert.ok(v.feelBase <= v.base + 0.01 && v.feelMid <= v.mid + 0.01); const s = scene(v.t, { cloud: v.cloud / 100, snow: v.flakes, rain: v.drops, wind: v.wind, dir: v.dir, rh: v.rh, top: v.top }); assert.ok(Object.values(s).flat().every(Number.isFinite)); assert.ok(tint(v.t, v.cloud / 100, v.flakes).flat().every((c) => c >= 0 && c <= 255)); }
  }
});
test('axes: round marks that cover the numbers, wind and snow from zero', () => {
  assert.deepEqual(rounds(-6, 41, [10, 20, 30], 8), [-10, 0, 10, 20, 30, 40, 50]); assert.deepEqual(rounds(0, 46, [20, 40, 50]), [0, 20, 40, 60]); assert.deepEqual(rounds(0, 0.5, [0.5, 1, 2], 3), [0, 0.5]); assert.deepEqual(rounds(-22, 7, [10, 20, 30], 8), [-30, -20, -10, 0, 10]);
  for (let lo = -40; lo < 40; lo += 7) for (let hi = lo + 1; hi < 100; hi += 9) { const A = rounds(lo, hi, [10, 20, 30], 8); assert.ok(A[0] <= lo && A[A.length - 1] >= hi && A.length >= 2 && A.length <= 8); }
});
test('the curves never swing past the numbers they join', () => {
  const P = [[0, 5], [10, 5], [20, 40], [30, 41], [40, 0], [50, 0], [60, 12]], d = curve(P), n = d.match(/-?\d+(\.\d+)?/g).map(Number); let a = n.slice(0, 2); for (let i = 2, k = 1; i < n.length; i += 6, k++) { const b = n.slice(i + 4, i + 6), lo = Math.min(a[1], b[1]) - 0.11, hi = Math.max(a[1], b[1]) + 0.11; assert.ok([n[i + 1], n[i + 3]].every((y) => y >= lo && y <= hi), `between ${k - 1} and ${k}`); a = b; }
});
test('from one sky to another: the sun and the moon take the short way round', () => {
  const a = scene(M0 + 12 * H, { cloud: 0, snow: 0, rain: 0, wind: 5, dir: 270, top: 20 }), b = scene(M0 + 36 * H, { cloud: 1, snow: 2, rain: 0, wind: 30, dir: 90, top: 10 }), m = between(a, b, 0.5); assert.ok(Math.abs(m.uSun[0] - a.uSun[0]) < 3); assert.deepEqual(between(a, b, 0).uAir, a.uAir); assert.deepEqual(between(a, b, 1).uSunC, b.uSunC);
  assert.ok(scene(M0 + 12 * H, { cloud: 0.5, snow: 2, rain: 0, wind: 5, dir: 270, top: 20 }).uAir[0] > 0.98, 'snow falls from a closed sky');
});
test('light: dark at night, bright in the sun, flat under clouds and in snow', () => {
  const L = (o) => wk.clear({ sun: 25, cloud: 5, flakes: 0, drops: 0, ...o }); assert.deepEqual(L({ sun: -20 }), { n: 0, word: 'Dark' }); assert.equal(L({}).word, 'Bright'); assert.equal(L({}).n, 1); assert.equal(L({ cloud: 100 }).word, 'Flat'); assert.ok(Math.abs(L({ cloud: 100 }).n - wk.FLAT) < 1e-9); assert.equal(L({ cloud: 30, flakes: 2 }).word, 'Flat'); assert.equal(L({ cloud: 70 }).word, 'Sun and clouds'); assert.equal(L({ sun: -3 }).word, 'Twilight'); assert.equal(L({ cloud: 50 }).word, 'Bright');
  let was = 2; for (let c = 0; c <= 100; c += 5) { const n = L({ cloud: c }).n; assert.ok(n <= was); was = n; }
});
