// Runs one real refresh with what the site remembers, and saves the answer with the forecasts it was made from.
import fs from 'node:fs';
import { refresh } from '../../lib/refresh.js';
import * as src from '../../lib/sources.js';
import zones from '../../lib/data/zones.js';
import runs from '../../lib/data/runs.js';
const out = process.env.OUT ?? '/tmp/out', R = 'https://raw.githubusercontent.com/sarahheebe/Ski-Radar/record/', get = async (f) => { const r = await fetch(R + f); console.log(f, r.status); return r.ok ? r.json() : null; };
const mem = (await get('memory.json')) ?? {}, snow = await get('snow.json'), store = { get: async (k) => (snow?.key === k ? snow.value : null), set: async () => {} };
const t = Date.now(), r = await refresh({ zones, runs, mem, store }); console.log('refresh', Date.now() - t, 'ms', JSON.stringify(r).length, 'chars', r.ok, r.snow, r.here, 'later', r.later?.base.length); fs.writeFileSync(`${out}/now.json`, JSON.stringify(r));
for (const [k, f] of [['hrrr', src.forecast], ['ecmwf', src.european], ['nbm', src.blend]]) { const a = await f(1), n = a[0].hourly.time.length; console.log(k, n, 'hours', Object.fromEntries(Object.entries(a[2].hourly).filter(([q]) => q !== 'time').map(([q, v]) => [q, v.findLastIndex((x) => x != null)]))); fs.writeFileSync(`${out}/${k}.json`, JSON.stringify(a[2].hourly)); }
