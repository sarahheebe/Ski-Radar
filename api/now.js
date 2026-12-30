import zones from '../lib/data/zones.js';
import runs from '../lib/data/runs.js';
import { refresh } from '../lib/refresh.js';
import { store, deep, loadMemory, saveMemory } from '../lib/store.js';

/** How long one refresh serves everybody, in seconds, and which version of the site made it: a new version works everything out afresh. */
const KEEP = 1200, BUILD = process.env.VERCEL_DEPLOYMENT_ID ?? 'local';
const answer = (out, left) => Response.json(out, { headers: { 'Cache-Control': 'public, max-age=60', 'CDN-Cache-Control': `public, max-age=${Math.round(left)}, stale-while-revalidate=172800, stale-if-error=172800` } });

async function work() {
  const mem = await loadMemory(), out = await refresh({ zones, runs, mem, store: deep });
  delete mem.book; out.ok.filed = (await store.get('state-filed')) ?? 0;
  await Promise.all([saveMemory(mem), store.set('last', out, 2 * 86400)]); await store.set('made', { at: out.at, by: BUILD }, 86400);
  return out;
}
let busy = null;   // one refresh at a time: whoever asks meanwhile waits for the same one

/**
 * Everything the page shows. A refresh takes about three seconds of computing, and the free plan has four hours of that a month.
 * The CDN keeps a copy in each part of the world, and each of them asks here when its own runs out: so the last answer is kept
 * in the shared cache too, and handed to all of them until it is twenty minutes old.
 */
export async function GET() {
  try {
    const made = await store.get('made'), left = made?.by === BUILD ? KEEP - (Date.now() - made.at) / 1000 : 0;
    if (left > 0 && left <= KEEP) { const last = await store.get('last'); if (last?.at === made.at) return answer(last, Math.max(60, left)); }
    return answer(await (busy ??= work().finally(() => { busy = null; })), KEEP);
  } catch (e) {
    console.error('refresh', e);
    const last = await store.get('last');
    if (last) return Response.json(last, { headers: { 'Cache-Control': 'public, max-age=60', 'CDN-Cache-Control': 'public, max-age=120' } });
    return Response.json({ error: 'The weather services are not answering. Try again in a few minutes.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
