// Packs what the stations measured from the start of the season into lib/data/early.js, so that the snow gets a true start:
// the Weather Service keeps only a week. Needs the results of roads.mjs and stations7.mjs: node tools/data/early.mjs <roads folder> <stations7 folder>
import fs from 'node:fs';
import { hourly } from '../../lib/sources.js';
import { STATIONS } from '../../lib/model/weather.js';
const [roads, week] = process.argv.slice(2), H = 3600e3, W = JSON.parse(fs.readFileSync(`${week}/week.json`)), out = {}, val = (v) => ({ value: v }), from = Date.UTC(2026, 10, 1);
for (const id of Object.keys(STATIONS)) {
  const l = []; if (fs.existsSync(`${roads}/${id}.csv`)) for (const s of fs.readFileSync(`${roads}/${id}.csv`, 'utf8').split('\n')) { const c = s.split(','); if (c[0] !== id || !c[2]) continue; const t = Date.parse(c[1].replace(' ', 'T') + 'Z'); if (t > from) l.push({ timestamp: new Date(t).toISOString(), temperature: val((+c[2] - 32) / 1.8), dewpoint: val(c[3] ? (+c[3] - 32) / 1.8 : null), windSpeed: val(c[5] ? +c[5] * 1.852 : null) }); }
  for (const [ms, t, d, r, u] of W[id] ?? []) l.push({ timestamp: new Date(ms).toISOString(), temperature: val(t), dewpoint: val(d), relativeHumidity: val(r), windSpeed: val(u) });
  const h = hourly(l); if (h.length < 24) continue; const a = h[0][0], n = (h[h.length - 1][0] - a) / H + 1, col = [1, 2, 3].map(() => Array(n).fill('')); for (const x of h) for (let k = 0; k < 3; k++) if (x[k + 1] != null) col[k][(x[0] - a) / H] = String(Math.round(x[k + 1] * 10)); out[id] = [a / H, ...col.map((c) => c.join())]; console.log(id, h.length, 'hours from', new Date(a).toISOString());
}
const last = Math.max(...Object.values(out).map(([a, t]) => (a + t.split(',').length - 1) * H));
fs.writeFileSync(new URL('../../lib/data/early.js', import.meta.url), `// Made by tools/data/early.mjs. Hourly readings (tenths of a degree C and of a m/s) from the start of the season, before this site kept its own.\nconst RAW = ${JSON.stringify(out)};\nexport const LAST = ${last}, ids = Object.keys(RAW);\nexport function early(id) { const r = RAW[id]; if (!r) return []; const [t, d, u] = r.slice(1).map((s) => s.split(',').map((v) => (v === '' ? null : +v / 10))); return t.map((v, i) => [(r[0] + i) * 3600e3, v, d[i], u[i]]).filter((x) => x[1] != null); }\n`);
console.log('written', fs.statSync(new URL('../../lib/data/early.js', import.meta.url)).size);
