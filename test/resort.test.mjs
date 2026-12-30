// The resort's own news laid over the last estimate: openings, grooming and lifts at once, and nothing lost when it switches its runs off for the night.
import test from 'node:test'; import assert from 'node:assert/strict'; import { read, fresher, morning } from '../lib/resort.js'; import { remember } from '../lib/refresh.js';

const names = ['Birdseye', "Stein's Way", 'Success', 'Nabob'], feed = (t, l, wx = {}) => read({ MountainAreas: [{ Trails: names.map((Name, i) => ({ Name, StatusEnglish: t[i][0], Grooming: t[i][1] ?? 'No' })), Lifts: l.map((s, i) => ({ Name: `Lift ${i}`, StatusEnglish: s })) }], CurrentConditions: { Base: wx.base ?? { TemperatureF: '20', WindStrengthMph: '5' } }, SnowReport: {} });
const now = Date.UTC(2026, 11, 30, 14), D = { day: '2026-12-30', runs: ['110', '100', '110', '000'], since: '02?9', here: { base: { t: 20, w: 5 }, summit: { t: null } }, lifts: {} };

test('a run that opens, closes, or was groomed shows at once', () => {
  const q = fresher(D, feed([['closed'], ['lower_open', 'Second Shift'], ['open', 'First Shift'], ['open']], ['open']), names, now); assert.deepEqual(q.runs, ['000', '220', '110', '100']); assert.equal(q.since, '1009'); assert.equal(q.lifts.lift0.s, 1);
});
test('overnight the day before still counts, but a bad day is not mistaken for the night', () => {
  const off = names.map(() => ['closed']); assert.deepEqual(fresher(D, feed(off, ['scheduled', 'scheduled']), names, now).runs, D.runs); assert.deepEqual(fresher(D, feed(off, ['open', 'hold']), names, now).runs, ['000', '000', '000', '000']);
});
test('a new day makes last night the night before', () => { const q = fresher({ ...D, day: '2026-12-29' }, feed([['open'], ['open'], ['open'], ['open', 'First Shift']], ['open']), names, now); assert.equal(q.since, '13?0'); });
test('a reading that has not moved is not taken for a new one', () => { const f = (t) => feed([['open'], ['open'], ['open'], ['open']], ['open'], { base: { TemperatureF: t, WindStrengthMph: '5' } }); assert.equal(fresher(D, f('27'), names, now).here.base.t, 27); assert.equal(fresher({ ...D, here: { base: { t: null, w: 5 } } }, f('27'), names, now).here.base.t, null); });

test('a grooming report counts for the morning it is about', () => {
  const runs = names.map((n) => ({ n })), said = (when, g) => read({ MountainAreas: [{ Trails: names.map((Name, i) => ({ Name, StatusEnglish: 'open', Grooming: ['No', 'First Shift', 'Second Shift'][g[i]] })), Lifts: [{ Name: 'Lift 0', StatusEnglish: 'open' }] }], SnowReport: when ? { LastUpdate: when } : {} }), at = (s) => Date.parse(s), mem = {};
  const early = said('2026-12-29T05:28:09-0700', [1, 1, 0, 0]), plan = said('2026-12-29T22:37:51-0700', [0, 2, 2, 0]), last = said('2026-12-30T05:31:00-0700', [0, 2, 0, 1]);
  assert.equal(morning(early, at('2026-12-29T21:00:00-0700')), '2026-12-29'); assert.equal(morning(plan, at('2026-12-29T23:30:00-0700')), '2026-12-30'); assert.equal(morning(plan, at('2026-12-30T03:47:00-0700')), '2026-12-30'); assert.equal(morning(said(null, [0, 0, 0, 0]), at('2026-12-30T21:00:00-0700')), '2026-12-30');
  remember(mem, runs, early, at('2026-12-29T09:00:00-0700')); remember(mem, runs, plan, at('2026-12-29T23:30:00-0700')); assert.equal(mem.days['2026-12-29'].g, '1100', 'tonight does not change what was groomed last night'); assert.equal(mem.days['2026-12-30'].g, '0220');
  remember(mem, runs, last, at('2026-12-30T06:00:00-0700')); assert.equal(mem.days['2026-12-30'].g, '0201', 'the last word counts'); remember(mem, runs, plan, at('2026-12-30T06:20:00-0700')); assert.equal(mem.days['2026-12-30'].g, '0201', 'an older copy changes nothing');
  const D = { runs: ['110', '110', '100', '100'], lifts: {}, here: {}, since: '0011', day: '2026-12-29' }, q = fresher(D, plan, names, at('2026-12-29T23:30:00-0700')); assert.deepEqual(q.runs, ['110', '110', '100', '100'], 'until midnight the page shows what was groomed for today'); assert.equal(q.since, '0011');
  assert.deepEqual(fresher(D, last, names, at('2026-12-30T06:00:00-0700')).runs, ['100', '120', '100', '110']);
});
