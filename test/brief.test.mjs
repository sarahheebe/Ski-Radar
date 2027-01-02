import test from 'node:test'; import assert from 'node:assert'; import { brief, rate, hourAt, likely } from '../src/brief.js'; import { open } from '../src/ice.js';
const H = 3600e3, t0 = Date.UTC(2026, 11, 30, 2), n = 61, N = 40, c = (v) => String.fromCharCode(35 + v), runs = Array.from({ length: N }, (_, i) => ({ idx: i, first: i, count: 1, name: `Run ${i}`, area: 'Bald Mountain', diff: i % 4, len: 900 }));
const u = { temp: (f) => `${f}°`, deep: (d) => `${d}″`, wind: (w) => `${w} mph`, wet: (d) => `${d}` }, line = (v) => c(v).repeat(N);
const day = (icy, hi) => ({ i: [line(icy), line(icy)], s: [line(0), line(0)], t: [hi - 8, hi, hi - 18, hi - 10], w: 20, sn: 0, o: N, g: 9 });
const D = (icy, hi, log, wind = 20, snow = 0) => open({ t0, n, at: t0 + 12 * H, now: 12, ice: c(1).repeat(N * n), iceP: c(icy).repeat(N * n), slushP: c(0).repeat(N * n), why: runs.map(() => 'D'.repeat(n)), runs: runs.map(() => '110'), lifts: { a: { n: 'A', s: 1, h: [[480, 960]] } }, wx: { base: Array(n).fill(hi), top: Array(n).fill(hi - 10), wind: Array(n).fill(wind), dir: Array(n).fill(180), cloud: Array(n).fill(5), snow: Array(n).fill(snow), rain: Array(n).fill(0) }, log }, runs);
const say = (icy, hi, log, h = 12) => { const b = brief(D(icy, hi, log), runs, u, t0 + h * H); return [b.lead, ...b.tiles.map((x) => x.text), ...b.text].join(' ').replace(/<\/?b>/g, ''); };
test('the brief compares with the day before in words', () => {
  assert.match(say(5, 12, { '2026-12-29': day(5, 30) }), /^Today will be [^.]*\. It will feel [^.]*\. It will be much colder than yesterday\./); assert.match(say(5, 24, { '2026-12-29': day(5, 30) }), /[^h] colder than yesterday/); assert.match(say(5, 30, { '2026-12-29': day(5, 30) }), /a lot like yesterday|about the same as yesterday/);
  assert.match(say(60, 30, { '2026-12-29': day(5, 30) }), /much icier than yesterday/); assert.match(say(5, 30, { '2026-12-29': day(60, 30) }), /much less icy than yesterday/);
});
test('it says nothing about a day it knows nothing about, and speaks of tomorrow once the lifts have closed', () => {
  assert.doesNotMatch(say(5, 30, {}), /than |undefined|NaN|null/); const b = brief(D(5, 30, {}), runs, u, t0 + 23 * H); assert.equal(b.when, 'Tomorrow'); assert.match(b.title, /Thursday, December 31/); assert.equal(b.best.length, 3);
});
test('what matters most that day comes first', () => {
  const log = { '2026-12-29': day(5, 30) }, first = (...a) => brief(D(...a), runs, u, t0 + 12 * H).tiles[1].k;
  assert.equal(first(5, 30, log, 50), 'Wind'); assert.equal(first(5, 24, log, 10, 3), 'New snow'); assert.equal(first(60, 30, log, 10), 'Ice'); assert.equal(first(5, 30, log, 8), 'Sun');
  const b = brief(D(5, 30, log), runs, u, t0 + 12 * H); assert.equal(b.tiles[0].k, 'Temperature'); assert.equal(b.tiles.length, 7);
});
test('the day’s score runs from 1 to 100 and falls with ice, wind, slush, and rain', () => {
  const ideal = { icy: 0, wet: 0, wind: 8, feel: 20, snow: 6, powder: 0.8, cloud: 5 }, n = (x) => rate({ ...ideal, ...x }).n;
  assert.equal(n({}), 100); assert.ok(n({ snow: 0, powder: 0 }) >= 85); assert.equal(n({ icy: 1, wet: 1, wind: 80, feel: -40, rain: 1, cloud: 100, snow: 0, powder: 0 }), 1);
  for (const x of [{ icy: 0.4 }, { wind: 45 }, { wet: 0.6 }, { rain: 0.5, wet: 0.3 }]) assert.ok(n({ ...x, snow: 0, powder: 0 }) < n({ snow: 0, powder: 0 }) - 8, JSON.stringify(x));
  const worse = brief(D(60, 30, { '2026-12-29': day(5, 30) }), runs, u, t0 + 12 * H).mark, better = brief(D(5, 30, { '2026-12-29': day(60, 30) }), runs, u, t0 + 12 * H).mark; assert.match(worse.vs, /worse than yesterday/); assert.match(better.vs, /better than yesterday/); assert.ok(better.n > worse.n);
});
test('better and worse are told apart, and Bald Mountain and Empire are not named for their usual ice', () => {
  const lead = (...a) => brief(D(...a), runs, u, t0 + 12 * H).lead.replace(/<\/?b>/g, '');
  assert.match(lead(5, 30, { '2026-12-29': day(60, 30) }, 50), /It should be much less icy than yesterday, but much windier\./); assert.match(lead(60, 30, { '2026-12-29': day(5, 30) }, 50), /(much icier and much windier|much windier and much icier) than yesterday\./);
  assert.doesNotMatch(say(60, 30, {}), /Bald Mountain|Empire/);
});
test('the overview has no numbers, and only some of it is bold', () => {
  for (const [icy, hi, wind, snow] of [[0, 30, 10, 0], [60, 20, 50, 0], [30, 36, 30, 2], [5, 5, 5, 0.4]]) { const { lead } = brief(D(icy, hi, { '2026-12-29': day(20, 28) }, wind, snow), runs, u, t0 + 12 * H), bold = [...lead.matchAll(/<b>(.*?)<\/b>/g)].map((x) => x[1]).join(''); assert.doesNotMatch(lead, /\d/); assert.ok(bold.length > 8 && bold.length < 0.7 * lead.length, lead); }
});
test('it says how cold it feels, and leaves what to wear to the reader', () => {
  for (const [d, t, w, r] of [[5, 0, 30, 0], [5, 33, 30, 2], [5, -12, 40, 0], [5, 48, 5, 0]]) { const b = brief(D(d, t, {}, w, r), runs, u, t0 + 12 * H), all = [b.lead, ...b.tiles.flatMap((x) => [x.k, x.big, x.text])].join(' '); assert.doesNotMatch(all, /\b(wear|dress|jacket|gloves?|mittens|fleece|waterproof|windproof|goggle|sunscreen)\b/i, all); assert.match(b.lead, /It (feels|will feel)/); }
  assert.match(brief(D(5, -12, {}, 40), runs, u, t0 + 12 * H).tiles[0].text, /Bare skin can freeze/);
});
test('new snow: light in the cold, heavy near freezing, and the range widens with the days', () => {
  const at = (base, top) => hourAt({ t0, n: 1, wx: { base: [base], top: [top], wind: [0], dir: [0], cloud: [90], snow: [25.4], rain: [0] } }, 0).snow; assert.ok(at(36, 30) > 9 && at(36, 30) < 13.5, `${at(36, 30)} near freezing`); assert.ok(at(14, 4) > 19 && at(14, 4) <= 21, `${at(14, 4)} in the cold`); assert.ok(at(40, 38) < 7, `${at(40, 38)} when it falls wet`);
  const [a, b] = likely(10), [p, q] = likely(10, 5); assert.ok(a < 10 && b > 10 && p < a && q > b && p > 3);
});
