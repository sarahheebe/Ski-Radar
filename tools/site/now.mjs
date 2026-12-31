// Works out the ice on every run and saves it as a file, so that the whole site can be served as plain files.
// Run by .github/workflows/site.yml. `RECORD` is a folder that is kept from one run to the next: the grooming of the last days, the
// stations' readings, and the state of the snow. `SITE` is where the last answer is found when the weather services are down.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { refresh } from '../../lib/refresh.js';
import { pack } from '../../lib/was.js';
import { key } from '../../lib/resort.js';
import { busy } from './busy.mjs';
import zones from '../../lib/data/zones.js';
import runs from '../../lib/data/runs.js';

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const write = (f, o) => { fs.writeFileSync(`${f}.new`, JSON.stringify(o)); fs.renameSync(`${f}.new`, f); };   // never half a file

/** Names the resort uses that this site does not know, and the other way round: a run that was renamed would otherwise just look closed. */
export function strange(feed) { const ours = new Set(runs.map((r) => key(r.n))); return feed ? [...Object.keys(feed.runs).filter((k) => !ours.has(k)).map((k) => `new at the resort: ${k}`), ...runs.filter((r) => !feed.runs[key(r.n)]).map((r) => `gone from the resort's list: ${r.n}`)] : []; }

/** One update. Tries again when the forecast or the resort did not answer; an answer without the resort is better than none. */
export async function update({ record, out, was, site, tries = 3, pause = 30e3 }) {
  fs.mkdirSync(record, { recursive: true }); const memory = `${record}/memory.json`, snow = `${record}/snow.json`;
  const store = { get: async (k) => { const s = read(snow); return s?.key === k ? s.value : null; }, set: async (key, value) => write(snow, { key, value }) };
  const traffic = await busy().catch((e) => (console.warn('traffic', e.message), null));
  let best = null; for (let k = 0; k < tries && !best?.ans.ok.resort; k++) {
    if (k) await new Promise((r) => setTimeout(r, pause));
    try { const mem = read(memory) ?? {}, ans = await refresh({ zones, runs, mem, store, traffic, past: Object.keys(mem.log ?? {}).length < 3 }); best = { mem, ans }; } catch (e) { console.warn('update', k + 1, e.message); }
  }
  if (best) write(memory, best.mem);
  if (was) try { fs.writeFileSync(was, gzipSync(pack(read(memory) ?? {}, read(snow), zones.length), { level: 9 })); } catch (e) { console.warn('was', e.message); }   // for pages that have to work out the ice themselves (src/own.js)
  if (best) { write(out, best.ans); return { fresh: true, at: best.ans.at, ok: best.ans.ok, strange: strange(best.mem.feed?.f) }; }
  const last = await fetch(`${site}/now.json`, { cache: 'no-store', signal: AbortSignal.timeout(20000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!last?.ice) throw new Error('no forecast, and no earlier answer to show');
  write(out, last); return { fresh: false, at: last.at, ok: last.ok };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const r = await update({ record: process.env.RECORD ?? 'record', out: process.env.OUT ?? 'dist/now.json', was: process.env.WAS ?? 'dist/was.sr', site: process.env.SITE }), old = (Date.now() - r.at) / 3600e3;
  console.log(r.fresh ? 'fresh' : `the weather services are down, showing the answer from ${old.toFixed(1)} hours ago`, r.ok);
  if (r.strange?.length) console.log(`::warning::${r.strange.length} run names do not match. ${r.strange.slice(0, 12).join('; ')}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `old=${old > 6}\n`);
}
