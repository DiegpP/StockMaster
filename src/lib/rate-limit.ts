/**
 * Rate limiting en memoria (ventana fija).
 *
 * Suficiente para un despliegue de una sola instancia. Si algún día se escala
 * horizontalmente, reemplazar por Redis/Upstash manteniendo esta interfaz.
 */

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export type RateLimitResult = {
  allowed: boolean;
  retryAfter: number;
  remaining: number;
};

function prune(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** Registra un intento y devuelve si sigue dentro del límite. */
export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  prune(now);

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0, remaining: limit - 1 };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
      remaining: 0,
    };
  }

  current.count += 1;
  return { allowed: true, retryAfter: 0, remaining: limit - current.count };
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

/** IP del cliente detrás de un proxy; "local" si no hay cabeceras. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/** Solo para pruebas: vacía todos los contadores. */
export function resetRateLimits(): void {
  buckets.clear();
}
