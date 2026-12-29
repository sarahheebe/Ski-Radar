import { createHash } from 'node:crypto';
import runs from '../lib/data/runs.js';
import { store, loadMemory } from '../lib/store.js';
import { addReport, grade } from '../lib/reports.js';

const load = async () => (await store.get('reports')) ?? (await loadMemory()).book ?? { list: [], score: {} };
const view = (b, now) => ({ at: now, list: (b.list ?? []).filter((r) => now - r[2] < 9 * 3600e3).map((r) => r.slice(0, 3)), score: grade(b.score) });

export async function GET() { return Response.json(view(await load(), Date.now()), { headers: { 'Cache-Control': 'public, max-age=20', 'CDN-Cache-Control': 'public, max-age=45, stale-while-revalidate=600' } }); }

export async function POST(req) {
  const no = (s, error) => Response.json({ error }, { status: s, headers: { 'Cache-Control': 'no-store' } });
  if (!(req.headers.get('content-type') ?? '').includes('application/json') || +(req.headers.get('content-length') ?? 0) > 500) return no(400, 'bad');
  const site = req.headers.get('sec-fetch-site'); if (site && site !== 'same-origin') return no(403, 'bad');
  let b; try { b = await req.json(); } catch { return no(400, 'bad'); }
  const run = runs.findIndex((r) => r.i === b?.run), now = Date.now(); if (run < 0) return no(400, 'bad');
  // people are told apart only for a day, by a scrambled address that is never kept
  const who = createHash('sha256').update(`${new Date(now).toISOString().slice(0, 10)}|${process.env.VERCEL_PROJECT_ID ?? ''}|${(req.headers.get('x-forwarded-for') ?? '').split(',')[0]}`).digest('base64url').slice(0, 16), key = `who:${who}`;
  const [book, seen, last] = await Promise.all([load(), store.get(key), store.get('last')]), s = seen ?? {};
  let p = null; if (last) { const h = Math.round((now - last.t0) / 3600e3), z = runs[run].z; if (h >= 0 && h < last.n) { let a = 0, m = 0; for (let k = z[0]; k < z[0] + z[1]; k++) { const v = (Math.floor((last.ice.charCodeAt(k * last.n + h) - 35) / 5) / 17) ** 2; a += v; m = Math.max(m, v); } p = (a / z[1] + m) / 2; } }
  const r = addReport(book, { run, kind: b.kind, now, p, seen: s }); if (r.error) return no(r.error === 'kind' ? 400 : 429, r.error);
  await Promise.all([store.set('reports', book, 14 * 86400), store.set(key, s, 86400)]);
  return Response.json(view(book, now), { headers: { 'Cache-Control': 'no-store' } });
}
