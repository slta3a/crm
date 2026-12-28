/** حد بسيط في الذاكرة (in-memory rate limiting) — 5 محاولات فاشلة / 15 دقيقة */

const attempts = new Map<string, { count: number; resetAt: number }>();

export function registerFail(key: string): void {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

export function isBlocked(key: string, max = 5): { blocked: boolean; retryInSec: number } {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) return { blocked: false, retryInSec: 0 };
  if (entry.count >= max) {
    return { blocked: true, retryInSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { blocked: false, retryInSec: 0 };
}

export function clearKey(key: string): void {
  attempts.delete(key);
}
