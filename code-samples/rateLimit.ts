// Fixed-window in-memory rate limiter. Each client runs as one Node process
// in its own container, so process memory is the right scope (resets on restart).

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  buckets.forEach((b, k) => {
    if (b.resetAt <= now) buckets.delete(k);
  });
}

/** Counts one hit. Returns true if the caller is still under `limit` for this window. */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}

/** True if the key is already over `limit`, without counting a hit. */
export function isBlocked(key: string, limit: number): boolean {
  const b = buckets.get(key);
  return !!b && b.resetAt > Date.now() && b.count >= limit;
}

export function reset(key: string) {
  buckets.delete(key);
}

/**
 * Client IP. The app only listens on 127.0.0.1 behind Caddy, which sets
 * X-Forwarded-For itself (it ignores client-supplied values unless trusted_proxies is set).
 */
export function clientIp(h: Headers): string {
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
