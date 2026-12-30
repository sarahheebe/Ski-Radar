// The timed update that GitHub runs: a file with the answer, and a record that is carried from one run to the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { update, strange } from '../tools/site/now.mjs';
import { open } from '../lib/was.js';
import { NAMES } from '../lib/model/weather.js';
import runs from '../lib/data/runs.js';

const H = 3600e3, D = 24 * H;
function sky(from, hours) { const time = Array.from({ length: hours }, (_, i) => (from + i * H) / 1000), all = (v) => time.map(() => v); return NAMES.map(() => ({ hourly: { time, temperature_2m: all(-5), relative_humidity_2m: all(60), precipitation: all(0), surface_pressure: all(760), cloud_cover: all(20), shortwave_radiation: time.map((s) => Math.max(0, 500 * Math.sin(((s / 3600 - 14) / 24) * 6.283))), wind_speed_10m: all(3), wind_direction_10m: all(200) } })); }
test('the timed update keeps its record, tries again, and never leaves the page without numbers', async (t) => {
  const real = globalThis.fetch, clock = Date.now, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ski-')); t.after(() => { globalThis.fetch = real; Date.now = clock; fs.rmSync(dir, { recursive: true }); }); let now = Math.floor(clock() / D) * D + 19 * H, down = false, quiet = 0, groomed = 'Second Shift', asked = 0; Date.now = () => now;
  t.mock.method(console, 'warn', () => {});
  const out = `${dir}/now.json`, record = `${dir}/record`, was = `${dir}/was.sr`, left = () => open(new Uint8Array(gunzipSync(fs.readFileSync(was)))), go = () => update({ record, out, was, site: 'https://x.test/Ski-Radar', pause: 0 }), saved = () => JSON.parse(fs.readFileSync(out)), mem = () => JSON.parse(fs.readFileSync(`${record}/memory.json`)); let site = null;
  globalThis.fetch = async (u) => { u = String(u); if (u === 'https://x.test/Ski-Radar/now.json') return site ? Response.json(site) : new Response('', { status: 404 }); if (!down && u.includes('/v1/forecast') && u.includes('gfs_seamless')) { asked++; return Response.json(sky(Math.floor(now / D) * D - 70 * D, 74 * 24)); } if (!down && u.includes('mtnpowder') && quiet-- <= 0) return Response.json({ MountainAreas: [{ Trails: runs.map((r) => ({ Name: r.n, StatusEnglish: 'open', Grooming: groomed })), Lifts: [{ Name: 'Sterling Express', StatusEnglish: 'open' }] }] }); throw new Error('down'); };
  let r = await go(); assert.equal(r.fresh, true); assert.equal(r.ok.resumed, false); assert.equal(saved().since[0], '0'); assert.equal(Object.keys(mem().days).length, 1); assert.equal(asked, 1); assert.deepEqual(left().mem, mem(), 'the page gets the same memory'); assert.equal(left().snow.value.z.length % 1194, 0);
  now += 26 * H; groomed = 'No'; r = await go(); assert.equal(r.ok.resumed, true, 'the snow is carried on from where it was put away'); assert.equal(Object.keys(mem().days).length, 2); assert.equal(saved().since[0], '1', 'yesterday was the last grooming');
  now += H; quiet = 2; asked = 0; r = await go(); assert.equal(r.ok.resort, true); assert.equal(asked, 2, 'one more try when the resort is silent');
  site = saved(); const before = fs.readFileSync(`${record}/memory.json`, 'utf8'); now += 7 * H; down = true; r = await go(); assert.equal(r.fresh, false); assert.equal(saved().at, site.at); assert.equal(fs.readFileSync(`${record}/memory.json`, 'utf8'), before, 'the record is left as it was');
  site = null; await assert.rejects(go, /no forecast/);
});
test('when the resort goes silent, what it said last still stands', async (t) => {
  const real = globalThis.fetch, clock = Date.now, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ski-')); t.after(() => { globalThis.fetch = real; Date.now = clock; fs.rmSync(dir, { recursive: true }); }); let now = Math.floor(clock() / D) * D + 19 * H, silent = false; Date.now = () => now; t.mock.method(console, 'warn', () => {});
  const out = `${dir}/now.json`, go = () => update({ record: `${dir}/record`, out, site: 'https://x.test', pause: 0 }), saved = () => JSON.parse(fs.readFileSync(out)), mem = () => JSON.parse(fs.readFileSync(`${dir}/record/memory.json`));
  globalThis.fetch = async (u) => { u = String(u); if (u.includes('/v1/forecast') && u.includes('gfs_seamless')) return Response.json(sky(Math.floor(now / D) * D - 70 * D, 74 * 24)); if (!silent && u.includes('mtnpowder')) return Response.json({ MountainAreas: [{ Trails: runs.map((r, i) => ({ Name: r.n, StatusEnglish: i % 2 ? 'open' : 'closed', Grooming: 'Second Shift' })), Lifts: [{ Name: 'Sterling Express', StatusEnglish: 'open' }] }] }); throw new Error('down'); };
  assert.deepEqual((await go()).strange, []); const a = saved(); assert.equal(a.told, now); assert.equal(a.runs[0][0], '0'); assert.equal(a.runs[1][0], '1'); const said = a.told;
  now += 5 * H; silent = true; await go(); let b = saved(); assert.equal(b.ok.resort, false); assert.deepEqual(b.runs, a.runs, 'not everything open'); assert.deepEqual(Object.keys(b.lifts), Object.keys(a.lifts)); assert.equal(b.told, said, 'and the page can tell how old that is'); assert.equal(b.at, now);
  now += 24 * H; await go(); assert.equal(Object.keys(mem().days).length, 1, 'old news is not written down as the next day'); now += 24 * H; await go(); assert.equal(saved().runs, null, 'after two days it counts for nothing');
});
test('a run that was renamed is pointed out', () => { const f = { runs: Object.fromEntries(runs.slice(1).map((r) => [r.n.toLowerCase().replace(/[^a-z0-9]/g, ''), {}])) }; f.runs.brandnew = {}; assert.deepEqual(strange(f), ['new at the resort: brandnew', `gone from the resort's list: ${runs[0].n}`]); assert.deepEqual(strange(null), []); });
