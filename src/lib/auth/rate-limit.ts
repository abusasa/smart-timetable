const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

const attemptsByIp = new Map<string, number[]>();

export function checkLoginRateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const timestamps = (attemptsByIp.get(ip) || []).filter(
    (ts) => now - ts < WINDOW_MS
  );
  if (timestamps.length >= MAX_ATTEMPTS) {
    attemptsByIp.set(ip, timestamps);
    return { allowed: false, remaining: 0 };
  }
  timestamps.push(now);
  attemptsByIp.set(ip, timestamps);
  return { allowed: true, remaining: MAX_ATTEMPTS - timestamps.length };
}

export function resetLoginRateLimit(ip: string) {
  attemptsByIp.delete(ip);
}
