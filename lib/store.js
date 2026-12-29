// Small shared memory: a fast cache for the day, and one file in Vercel Blob that outlives it.
import { getCache } from '@vercel/functions';

const local = new Map(), onVercel = !!process.env.VERCEL;
let c = null; const cache = () => (c ??= getCache({ namespace: 'ski-radar' }));
export const store = {
  async get(k) { if (!onVercel) return local.get(k) ?? null; try { return (await cache().get(k)) ?? null; } catch (e) { console.warn('cache get', k, e.message); return null; } },
  async set(k, v, ttl = 7 * 86400) { if (!onVercel) return void local.set(k, v); try { await cache().set(k, v, { ttl }); } catch (e) { console.warn('cache set', k, e.message); } },
};

const FILE = 'ski-radar/memory.json', hasBlob = () => !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
/** What must survive: recent days of grooming, and skier reports with their score. */
export async function loadMemory() {
  const m = await store.get('memory'); if (m) return m;
  if (hasBlob()) try { const { get } = await import('@vercel/blob'), r = await get(FILE, { access: 'private', useCache: false }); if (r?.stream) return await new Response(r.stream).json(); } catch (e) { console.warn('blob get', e.message); }
  return {};
}
/** Saved to the cache every time, to the file at most every three hours: the free plan counts writes. */
export async function saveMemory(m, now = Date.now()) {
  if (hasBlob() && now - (m.filed ?? 0) > 3 * 3600e3) try { const { put } = await import('@vercel/blob'); await put(FILE, JSON.stringify({ ...m, filed: now }), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 }); m.filed = now; } catch (e) { console.warn('blob put', e.message); m.filed = now - 2 * 3600e3; }
  await store.set('memory', m);
}
