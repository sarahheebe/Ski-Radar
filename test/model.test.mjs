import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { newState, step, regrid, top, PARAMS } from '../lib/model/snow.js';
import { simulate, groom, unpack, STATE } from '../lib/model/ice.js';
import { buildWeather, unstick, NAMES } from '../lib/model/weather.js';
import { sunAt } from '../lib/model/sun.js';
import { addReport, withReports, grade } from '../lib/reports.js';
import zones from '../lib/data/zones.js'; import runs from '../lib/data/runs.js';
import { refresh, HOURS } from '../lib/refresh.js'; import { open, at, word, turns } from '../src/ice.js'; import { readRuns } from '../src/world.js';

const H = 3600e3, air = (o) => ({ ta: -5, q: 0.002, u: 2, p: 76000, sw: 0, lw: 230, snow: 0, rain: 0, ...o });
function days(S, list) { for (const f of list) { step(S, f, PARAMS, 1800); step(S, f, PARAMS, 1800); regrid(S); } return S; }
/** Made-up weather for any stretch of time. */
function sky(from, hours, { t = () => -5, cloud = 0, wet = () => 0 } = {}) { const time = Array.from({ length: hours }, (_, i) => (from + i * H) / 1000), col = (f) => time.map((x, i) => f(x * 1000, i)); return NAMES.map((n, k) => ({ hourly: { time, temperature_2m: col((x, i) => t(x, i) - [0, 1, 3, -1, 3, 3][k]), relative_humidity_2m: col(() => 60), precipitation: col((x, i) => wet(x, i)), surface_pressure: col(() => 760), cloud_cover: col(() => cloud), shortwave_radiation: col((x) => Math.max(0, Math.sin((sunAt(x - H / 2).el * Math.PI) / 180) * 1050 * (1 - cloud / 140))), wind_speed_10m: col(() => 3), wind_direction_10m: col(() => 200) } })); }
const quiet = () => ({ groom: 0, make: 0, ski: 0, pack: true }), T0 = Date.UTC(2027, 1, 10, 7), south = { x: 2000, z: 2500, s: 20, a: 180, st: 0.36, v: 0.95, o: 10, g: Array(36).fill(2), t: Array(36).fill(2) }, north = { ...south, a: 0, g: Array(36).fill(12), t: Array(36).fill(14) };

test('a warm sunny day followed by a cold night leaves ice, and more of it on the sunny side', () => {
  const wx = buildWeather({ hrrr: sky(T0, 72, { t: (x) => { const h = (x / H) % 24; return h > 16 || h < 1 ? 5 : -8; } }), now: T0 + 60 * H }), i = 31, s = simulate(south, wx, quiet), n = simulate(north, wx, quiet);
  assert.ok(s.ice[i] > 0.5, `south ${s.ice[i]}`); assert.ok(s.ice[i] > n.ice[i], 'south is icier than north'); assert.ok(s.ice[38 + 0] <= s.ice[i] + 0.05);
});
test('steady cold leaves no ice', () => { const wx = buildWeather({ hrrr: sky(T0, 72, { t: () => -12 }), now: T0 + 60 * H }); assert.ok(simulate(north, wx, quiet).ice[60] < 0.12); });
test('fresh snow hides ice, and grooming breaks it up', () => {
  const warm = (x) => { const h = (x / H) % 24; return x < T0 + 24 * H && (h > 16 || h < 1) ? 5 : -9; }, a = buildWeather({ hrrr: sky(T0, 60, { t: warm }), now: T0 + 50 * H }), b = buildWeather({ hrrr: sky(T0, 60, { t: warm, wet: (x, i) => (i > 28 && i < 38 ? 2 : 0) }), now: T0 + 50 * H }), g = (i) => ({ ...quiet(), groom: i === 30 ? 1 : 0 });
  const bare = simulate(south, a, quiet).ice[40]; assert.ok(simulate(south, b, quiet).ice[40] < bare * 0.6); assert.ok(simulate(south, a, g).ice[40] < bare * 0.8);
});
test('nothing breaks in extreme weather', () => { const S = newState(); for (let i = 0; i < 6000; i++) { const f = air({ ta: 25 * Math.sin(i / 9), sw: Math.max(0, 1000 * Math.sin(i / 4)), rain: i % 7 === 0 ? 4 : 0, snow: i % 11 === 0 ? 12 * Math.random() : i % 5 === 0 ? 1e-9 : 0, u: 20 * Math.random(), lw: 180 + 180 * Math.random() }); step(S, f, PARAMS, 1800); regrid(S); if (i % 24 === 0) groom(S); const t = top(S); assert.ok(Number.isFinite(t.wet + t.t + t.bond + S.ts) && S.n >= 3 && S.n <= 15, `step ${i}`); } });
test('a saved state carries on exactly where it stopped', () => { const wx = buildWeather({ hrrr: sky(T0, 96, { t: (x) => 4 * Math.sin(x / H / 4) - 2, wet: (x, i) => (i % 30 === 0 ? 3 : 0) }), now: T0 + 80 * H }), care = (i) => ({ ...quiet(), ski: i % 24 < 7 ? 1 : 0, groom: i % 24 === 20 ? 1 : 0 }), a = simulate(south, wx, care, { saveAt: 40 }); assert.equal(a.saved.length, STATE); const b = simulate(south, wx, care, { from: 41, start: unpack(a.saved) }); for (let i = 41; i < 96; i++) assert.ok(Math.abs(a.ice[i] - b.ice[i]) < 0.02, `hour ${i}`); });
test('a frozen thermometer is thrown out', () => assert.deepEqual(unstick([[1, 5], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [7, 6], [8, 4]]).map((r) => r[0]), [1, 8]));
test('the sun stands where the almanac says', () => { const s = sunAt(Date.UTC(2026, 11, 21, 19, 24)); assert.ok(Math.abs(s.el - 25.95) < 0.3 && Math.abs(s.az - 180) < 2, JSON.stringify(s)); });

test('reports: counted once, nudged gently, graded both ways', () => {
  const b = { list: [], score: null }, seen = {}, now = Date.now(); assert.ok(addReport(b, { run: 3, kind: 'icy', now, p: 0.2, seen }).ok); assert.equal(addReport(b, { run: 3, kind: 'soft', now: now + 60e3, p: 0.2, seen }).error, 'again'); assert.equal(addReport(b, { run: 4, kind: 'nope', now, seen }).error, 'kind');
  const one = withReports(0.2, [[3, 'icy', now]], now), three = withReports(0.2, Array(3).fill([3, 'icy', now]), now); assert.ok(one > 0.35 && one < 0.7 && three > 0.9); assert.equal(withReports(0.2, [[3, 'icy', now - 12 * H]], now), 0.2); assert.ok(withReports(0.7, [[3, 'soft', now]], now) < 0.5);
  assert.deepEqual(b.score, { hit: 0, miss: 1, wrong: 0, clear: 0 }); assert.equal(grade(b.score).caught, null); const g = grade({ hit: 9, miss: 3, wrong: 1, clear: 20 }); assert.equal(g.caught, 0.75); assert.equal(g.right, 0.9);
});
test('every run has a place on the map and every stretch belongs to one run', () => { const js = JSON.parse(fs.readFileSync(new URL('../public/data/runs.json', import.meta.url))), R = readRuns(js); assert.equal(R.length, 234); assert.equal(new Set(R.map((r) => r.id)).size, 234); let k = 0; for (const r of R) { assert.equal(r.first, k); k += r.count; assert.ok(r.lines.length || r.poly, r.name); assert.equal(r.lines.reduce((a, l) => a + l.nz, 0) || r.count, r.count); assert.ok(r.top > r.bottom && r.bottom > 1900 && r.top < 2950, r.name); assert.ok(r.lines.every((l) => l.p.every((p) => p[2] > 1.5 && p[2] < 70)), r.name); } assert.equal(k, zones.length); assert.ok(zones.every((z, i) => runs[z.r].z[0] <= i && i < runs[z.r].z[0] + runs[z.r].z[1])); });

test('a whole refresh, with every service answering and with only the forecast', async () => {
  const now = Date.now(), from = Math.floor(now / 864e5) * 864e5 - 22 * 864e5, real = globalThis.fetch, feed = { MountainAreas: [{ Trails: runs.map((r, i) => ({ Name: r.n, StatusEnglish: i % 3 ? 'open' : 'closed', Grooming: i % 2 ? 'Second Shift' : 'No', SnowMaking: i % 9 ? 'No' : 'Yes' })), Lifts: [{ Name: 'Sterling Express', StatusEnglish: 'open' }] }], CurrentConditions: { Base: { TemperatureF: '28', WindStrengthMph: 2 }, MidMountain: { TemperatureF: '27', WindStrengthMph: 4 }, Summit: { TemperatureF: '20', WindStrengthMph: 12 } }, SnowReport: { SeasonTotalIn: '66', MidMountainArea: { Last24HoursIn: '2', Last7DaysIn: '5', BaseIn: '26' } } };
  let down = false; globalThis.fetch = async (u) => { u = String(u); if (u.includes('api.open-meteo.com/v1/forecast') && (u.includes('gfs_seamless') || !down)) return Response.json(sky(from, 26 * 24, { t: (x) => 5 * Math.sin((x / H / 24) * 6.283) - 4 })); if (down) throw new Error('down'); if (u.includes('satellite-api')) return Response.json(sky(from, 22 * 24)); if (u.includes('awdbRestApi')) return Response.json([{ data: [{ stationElement: { elementCode: 'TOBS' }, values: Array.from({ length: 200 }, (_, i) => ({ date: new Date(now - (200 - i) * H - 8 * H).toISOString().slice(0, 13).replace('T', ' ') + ':00', value: 20 })) }] }]); return Response.json(feed); };
  try {
    const kv = new Map(), store = { get: async (k) => kv.get(k), set: async (k, v) => void kv.set(k, v) }, mem = {}, a = await refresh({ zones, runs, mem, store, now }); assert.equal(a.n, HOURS); assert.equal(a.ice.length, zones.length * HOURS); assert.equal(a.why.length, 234); assert.equal(a.runs[1], '120'); assert.equal(a.lifts.sterlingexpress.s, 1); assert.deepEqual(Object.values(a.ok), [true, true, true, true, true, false]);
    const b = await refresh({ zones, runs, mem, store, now }); assert.equal(b.ok.resumed, true); let off = 0; for (let i = 0; i < a.ice.length; i++) if (Math.abs(a.ice.charCodeAt(i) - b.ice.charCodeAt(i)) > 9) off++; assert.ok(off / a.ice.length < 0.01, `resumed answer differs in ${off}`);
    down = true; const c = await refresh({ zones, runs, mem: {}, store: null, now }); assert.equal(c.ok.resort, false); assert.equal(c.runs, null);
    const R = readRuns(JSON.parse(fs.readFileSync(new URL('../public/data/runs.json', import.meta.url)))), D = open(a, R); for (const r of R) for (const h of [0, 12, 30.5, 60]) { const v = at(D, r.idx, h); assert.ok(v.p >= 0 && v.p <= 1 && word(v.p, v.c) && 'RMOWSPNDF'.includes(v.why)); turns(D, r.idx, h); }
  } finally { globalThis.fetch = real; }
});
