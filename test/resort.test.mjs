// The resort's own news laid over the last estimate: openings, grooming and lifts at once, and nothing lost when it switches its runs off for the night.
import test from 'node:test'; import assert from 'node:assert/strict'; import { read, fresher } from '../lib/resort.js';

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
