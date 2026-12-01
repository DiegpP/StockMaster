/**
 * Caché compartida en memoria para respuestas GET.
 *
 * Vive en el bundle del cliente: cualquier vista que pida la misma URL dentro
 * del TTL recibe los datos al instante, sin volver a golpear la API.
 * Las mutaciones limpian la caché para no mostrar datos viejos.
 */

type CacheEntry = {
  data: unknown;
  storedAt: number;
};

const TTL_MS = 30_000;
const cache = new Map<string, CacheEntry>();

export function readApiCache<T>(url: string, allowStale = false): T | undefined {
  const entry = cache.get(url);
  if (!entry) return undefined;
  if (!allowStale && Date.now() - entry.storedAt > TTL_MS) return undefined;
  return entry.data as T;
}

export function isApiCacheFresh(url: string): boolean {
  const entry = cache.get(url);
  if (!entry) return false;
  return Date.now() - entry.storedAt <= TTL_MS;
}

export function writeApiCache(url: string, data: unknown): void {
  cache.set(url, { data, storedAt: Date.now() });
}

/** Sin argumentos limpia todo; con prefijo, solo las URLs que lo contienen. */
export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.includes(prefix)) cache.delete(key);
  }
}

export function apiCacheSize(): number {
  return cache.size;
}
