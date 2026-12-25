/**
 * Keep VMD bytes alive across Canvas remounts / revoked blob: URLs.
 * Portrait (9:16) layout swaps previously unmounted the R3F tree and re-fetched
 * motion blobs — if the browser had dropped them, playback failed.
 */

// Keep the original file for remounts. Read only the selected motion into JS memory.
const vmdBufferCache = new Map<string, Blob | ArrayBuffer>();
const maxBytes = 64 * 1024 ** 2;
const size = (value: Blob | ArrayBuffer) => value instanceof ArrayBuffer ? value.byteLength : value.size;
function remember(key: string, value: ArrayBuffer | Blob) {
  vmdBufferCache.delete(key);
  if (size(value) > maxBytes) return;
  vmdBufferCache.set(key, value);
  let total = 0;
  for (const item of vmdBufferCache.values()) total += size(item);
  for (const [id, item] of vmdBufferCache) {
    if (total <= maxBytes && vmdBufferCache.size <= 32) break;
    total -= size(item);
    vmdBufferCache.delete(id);
  }
}

export function cacheVmdFile(url: string, file: File) {
  remember(normalizeKey(url), file);
}

function normalizeKey(url: string): string {
  if (!url) return '';
  let u = url;
  if (u.startsWith('blob:')) {
    const hashIdx = u.indexOf('#');
    if (hashIdx >= 0) u = u.slice(0, hashIdx);
  }
  return u;
}

export function cacheVmdArrayBuffer(url: string, buffer: ArrayBuffer): void {
  if (!url || !buffer) return;
  remember(normalizeKey(url), buffer);
}

export function peekVmdArrayBuffer(url: string): ArrayBuffer | null {
  const hit = vmdBufferCache.get(normalizeKey(url));
  return hit instanceof ArrayBuffer ? hit.slice(0) : null;
}

export async function fetchVmdArrayBuffer(url: string): Promise<ArrayBuffer> {
  const normalized = normalizeKey(url);
  const cached = vmdBufferCache.get(normalized);
  if (cached) {
    remember(normalized, cached);
    return cached instanceof ArrayBuffer ? cached : cached.arrayBuffer();
  }

  try {
    const res = await fetch(normalized);
    if (!res.ok) throw new Error(`VMD fetch ${res.status}`);
    const buf = await res.arrayBuffer();
    cacheVmdArrayBuffer(normalized, buf);
    return buf;
  } catch (err) {
    const fallback = peekVmdArrayBuffer(normalized);
    if (fallback) return fallback;
    throw err;
  }
}

export function dropVmdCacheForUrl(url?: string | null): void {
  if (!url) return;
  vmdBufferCache.delete(normalizeKey(url));
}
