// Runs one real refresh from a machine with open internet access, and saves the answer and the resort feed's shape.
import fs from 'node:fs';
import { refresh } from '../../lib/refresh.js';
import zones from '../../lib/data/zones.js';
import runs from '../../lib/data/runs.js';
const out = process.env.OUT ?? '/tmp/out', mem = {}, kv = new Map(), store = { get: async (k) => kv.get(k), set: async (k, v) => void kv.set(k, v) };
for (const k of [1, 2]) { const t = Date.now(), r = await refresh({ zones, runs, mem, store }); console.log('refresh', k, Date.now() - t, 'ms', JSON.stringify(r).length, 'chars', r.ok, r.snow, r.here); fs.writeFileSync(`${out}/now${k}.json`, JSON.stringify(r)); }
fs.writeFileSync(`${out}/mem.json`, JSON.stringify(mem));
const f = await (await fetch('https://mtnpowder.com/feed?resortId=49')).json(); const slim = (o, d = 0) => Array.isArray(o) ? o.slice(0, 2).map((x) => slim(x, d + 1)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, slim(v, d + 1)])) : o; fs.writeFileSync(`${out}/feed-shape.json`, JSON.stringify(slim(f), null, 1));
