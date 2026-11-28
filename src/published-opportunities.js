import { snapshotSchema } from './opportunities.js';

// Public metadata only. Never forward cookies, tokens, or interests to GitHub.
export const publishedCatalogUrl = 'https://raw.githubusercontent.com/mantunezdemayolosemi-sys/CONSTELA-Warmi-Innovathon/main/data/opportunities.json';
const refreshInterval = 60 * 60 * 1000;
const retryInterval = 5 * 60 * 1000;
const updatedAt = snapshot => Math.max(0, ...snapshot.sources.map(s => Date.parse(s.checked_at) || 0));

export function withPublishedCatalog(catalog, { fetchImpl = globalThis.fetch, now = Date.now } = {}) {
  let current, pending, nextCheck = 0;
  const get = () => structuredClone(current ?? catalog.get());
  async function getFresh() {
    if (pending) return pending;
    if (now() < nextCheck) return get();
    pending = (async () => {
      try {
        const response = await fetchImpl(publishedCatalogUrl, {
          signal: AbortSignal.timeout(4000), redirect: 'error',
          headers: { Accept: 'application/json,text/plain', 'Cache-Control': 'no-cache' },
        });
        if (!response.ok || !/application\/json|text\/plain/i.test(response.headers.get('content-type') ?? '')) {
          await response.body?.cancel();
          throw new Error('CATALOG_UNAVAILABLE');
        }
        const reader = response.body.getReader();
        const chunks = []; let size = 0;
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 2 * 1024 * 1024) throw new Error('CATALOG_TOO_LARGE');
            chunks.push(Buffer.from(value));
          }
        } finally { await reader.cancel(); }
        const next = snapshotSchema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        if (updatedAt(next) >= updatedAt(get())) current = next;
        nextCheck = now() + refreshInterval;
      } catch {
        // Keep original observation dates; recommend() still hides expired data.
        nextCheck = now() + retryInterval;
      }
      return get();
    })().finally(() => { pending = null; });
    return pending;
  }
  return { ...catalog, get, getFresh };
}
