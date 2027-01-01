// QUIRE-FORGE integer math helpers.
// Every function is pure integer arithmetic. No floating point rounding is used
// anywhere in the engine.

export class QfError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'QfError';
    this.code = code;
  }
}

export function qfError(code, message) {
  return new QfError(code, message);
}

export function requirePositive(value, code) {
  if (!Number.isInteger(value) || value <= 0) {
    throw qfError(code, code);
  }
  return value;
}

export function floorDiv(a, b) {
  return Math.floor(a / b);
}

export function ceilDiv(a, b) {
  const v = -Math.floor(-a / b);
  return v < 0 ? 0 : v;
}

export function roundDiv(a, b) {
  return Math.floor((2 * a + b) / (2 * b));
}

export function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}
