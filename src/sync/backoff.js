// Retry backoff: min(900000, 2000 * 2^attempts) * jitter in [0.5, 1.0],
// honouring Retry-After when present.
export const MAX_BACKOFF_MS = 900000;
export const BASE_BACKOFF_MS = 2000;

export function parseRetryAfter(header) {
  if (!header && header !== 0) return null;
  const raw = String(header).trim();
  if (/^\d+$/.test(raw)) return Number(raw) * 1000;
  const asDate = Date.parse(raw);
  if (Number.isFinite(asDate)) {
    const delta = asDate - Date.now();
    return delta > 0 ? delta : 0;
  }
  return null;
}

export function computeBackoffMs(attempts, { retryAfter, jitterFn = Math.random } = {}) {
  const fromHeader = parseRetryAfter(retryAfter);
  if (fromHeader !== null) return Math.min(fromHeader, MAX_BACKOFF_MS);
  const base = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * Math.pow(2, Math.max(0, attempts)));
  const jitter = 0.5 + 0.5 * jitterFn();
  return Math.round(base * jitter);
}
