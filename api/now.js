import zones from '../lib/data/zones.js';
import runs from '../lib/data/runs.js';
import { refresh } from '../lib/refresh.js';
import { store, deep, loadMemory, saveMemory } from '../lib/store.js';

/** Everything the page shows. The CDN keeps one copy for all visitors, so the work is done at most a few times an hour. */
export async function GET() {
  const mem = await loadMemory();
  try {
    const out = await refresh({ zones, runs, mem, store: deep });
    delete mem.book; out.ok.filed = (await store.get('state-filed')) ?? 0;
    await Promise.all([saveMemory(mem), store.set('last', out, 2 * 86400)]);
    return Response.json(out, { headers: { 'Cache-Control': 'public, max-age=60', 'CDN-Cache-Control': 'public, max-age=1200, stale-while-revalidate=172800, stale-if-error=172800' } });
  } catch (e) {
    console.error('refresh', e);
    const last = await store.get('last');
    if (last) return Response.json(last, { headers: { 'Cache-Control': 'public, max-age=60', 'CDN-Cache-Control': 'public, max-age=120' } });
    return Response.json({ error: 'The weather services are not answering. Try again in a few minutes.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
