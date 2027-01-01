// Signature planner. Minimum-signature decomposition over an allowed size set,
// padded to a multiple of four, deterministic descending lexicographic tie-break.
import { qfError } from './mathx.js';

export function validateAllowedSizes(allowedSizes) {
  if (!Array.isArray(allowedSizes) || allowedSizes.length === 0) {
    throw qfError('ALLOWED_SIZES_INVALID', 'ALLOWED_SIZES_INVALID');
  }
  const seen = new Set();
  for (const s of allowedSizes) {
    if (!Number.isInteger(s) || s < 4 || s > 64 || s % 4 !== 0) {
      throw qfError('ALLOWED_SIZES_INVALID', 'ALLOWED_SIZES_INVALID');
    }
    if (seen.has(s)) throw qfError('ALLOWED_SIZES_INVALID', 'ALLOWED_SIZES_INVALID');
    seen.add(s);
  }
  return allowedSizes.slice();
}

function descCompare(a, b) {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i += 1) {
    if (a[i] !== b[i]) return b[i] - a[i];
  }
  return b.length - a.length;
}

function better(a, b) {
  if (a === null) return b;
  if (b === null) return a;
  if (a.length !== b.length) return a.length < b.length ? a : b;
  return descCompare(a, b) < 0 ? a : b;
}

export function signaturePlan(pages, allowedSizes) {
  if (!Number.isInteger(pages) || pages <= 0 || pages > 4000) {
    throw qfError('PAGES_RANGE', 'PAGES_RANGE');
  }
  const sizes = validateAllowedSizes(allowedSizes);
  const padding = (4 - (pages % 4)) % 4;
  const padded = pages + padding;
  const dp = new Map();
  dp.set(0, []);
  for (let n = 4; n <= padded; n += 4) {
    let bestList = null;
    for (const s of sizes) {
      if (s > n) continue;
      const prev = dp.get(n - s);
      if (!prev) continue;
      const candidate = [s].concat(prev).sort((x, y) => y - x);
      bestList = better(bestList, candidate);
    }
    if (bestList !== null) dp.set(n, bestList);
  }
  const result = dp.get(padded);
  if (!result) throw qfError('SIGNATURE_UNREPRESENTABLE', 'SIGNATURE_UNREPRESENTABLE');
  return {
    originalPages: pages,
    padding,
    paddedPages: padded,
    sizes: result,
    signatureCount: result.length
  };
}
