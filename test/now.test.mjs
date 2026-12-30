// One refresh serves everybody for twenty minutes, wherever they ask from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NAMES } from '../lib/model/weather.js';
import { GET } from '../api/now.js';
import { store } from '../lib/store.js';

const H = 3600e3, D = 24 * H, MIN = 60e3, age = (r) => +/max-age=(\d+)/.exec(r.headers.get('CDN-Cache-Control'))[1];
/** Plain cold weather for every point the forecast is asked about. */
function sky(from, hours) { const time = Array.from({ length: hours }, (_, i) => (from + i * H) / 1000), all = (v) => time.map(() => v); return NAMES.map(() => ({ hourly: { time, temperature_2m: all(-5), relative_humidity_2m: all(60), precipitation: all(0), surface_pressure: all(760), cloud_cover: all(20), shortwave_radiation: time.map((s) => Math.max(0, 500 * Math.sin(((s / 3600 - 14) / 24) * 6.283))), wind_speed_10m: all(3), wind_direction_10m: all(200) } })); }
test('one refresh serves everybody for twenty minutes', async (t) => {
  const real = globalThis.fetch, clock = Date.now; let now = clock(), asked = 0, down = false; t.after(() => { globalThis.fetch = real; Date.now = clock; }); Date.now = () => now;
  t.mock.method(console, 'warn', () => {}); t.mock.method(console, 'error', () => {});
  globalThis.fetch = async (u) => { if (!down && String(u).includes('api.open-meteo.com/v1/forecast') && String(u).includes('gfs_seamless')) { asked++; return Response.json(sky(Math.floor(now / D) * D - 70 * D, 74 * 24)); } throw new Error('down'); };
  const [a, b] = await Promise.all([GET(), GET()]), first = await a.json(); assert.equal(a.status, 200); assert.equal(asked, 1, 'two at once share one refresh'); assert.deepEqual(await b.json(), first); assert.equal(age(a), 1200);
  now += 15 * MIN; const c = await GET(); assert.equal(asked, 1, 'fifteen minutes later nothing is worked out again'); assert.equal((await c.json()).at, first.at); assert.equal(age(c), 300, 'and the copy is kept only until it is twenty minutes old');
  now += 6 * MIN; const d = await (await GET()).json(); assert.equal(asked, 2, 'after twenty it is'); assert.ok(d.at > first.at);
  await store.set('made', { at: d.at, by: 'an earlier version' }); await GET(); assert.equal(asked, 3, 'a new version of the site starts afresh');
  now += 30 * MIN; down = true; const e = await GET(); assert.equal(e.status, 200); assert.equal(age(e), 120, 'with the services down the last answer is shown, and asked for again soon');
});
