// New numbers without waiting for GitHub: when its clock has not come round in time, the page works out the ice itself, in this helper,
// from the same sources with the same code. It picks up where the last run left the snow (was.sr), so that takes a second or two.
import { refresh } from '../lib/refresh.js';
import { open, merge } from '../lib/was.js';
import { traffic } from '../lib/traffic.js';
import zones from '../lib/data/zones.js';
import runs from '../lib/data/runs.js';
import { loadWorld, ask, readRuns, gunzip } from './world.js';
import { network } from './route.js';

const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(`${r.status} from ${u}`); return r; }, json = (u) => get(u).then((r) => r.json());
/** `own`: what this device remembers from the last time it did this. `feed`: what the resort told the page a moment ago. */
onmessage = async ({ data: { urls, was, own, feed } }) => {
  try {
    const [W, js, places, spots, left] = await Promise.all([loadWorld(urls.terrain), json(urls.runs), json(urls.places), json(urls.spots), get(was, { cache: 'no-cache' }).then(gunzip).then(open)]);
    W.cam = { nx: 1, ny: 1, st: 1, near: [], far: [], top: [] };   // there is no camera in here
    const mem = merge(left.mem, own), list = readRuns(js), busy = traffic(network(ask(W), list, places.lifts, spots), list, zones);
    const d = await refresh({ zones, runs, mem, traffic: busy, feed, store: { get: async (k) => (left.snow?.key === k ? left.snow.value : null) } });
    postMessage(d.runs ? { d, mem } : { error: 'the resort did not answer' });
  } catch (e) { postMessage({ error: String(e?.message ?? e) }); }
};
