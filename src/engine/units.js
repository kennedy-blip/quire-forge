// Exact print unit system. One tick is 1/45720 millimetre, chosen because
// millimetre, inch, point and pica all convert to ticks exactly.
import { roundDiv, requirePositive, qfError } from './mathx.js';

export const TICKS_PER_MM = 45720;
export const TICKS_PER_IN = 1161288;
export const TICKS_PER_PT = 16129;
export const TICKS_PER_PICA = 193548;

export function toTicksMm(mm) {
  requirePositive(mm, 'LENGTH_RANGE');
  return mm * TICKS_PER_MM;
}

export function toTicksPt(pt) {
  requirePositive(pt, 'LENGTH_RANGE');
  return pt * TICKS_PER_PT;
}

export function toTicksPica(pica) {
  requirePositive(pica, 'LENGTH_RANGE');
  return pica * TICKS_PER_PICA;
}

export function toTicksIn(inchesTimes1000) {
  requirePositive(inchesTimes1000, 'LENGTH_RANGE');
  return roundDiv(inchesTimes1000 * TICKS_PER_IN, 1000);
}

export function toPt(ticks) {
  requirePositive(ticks, 'LENGTH_RANGE');
  return roundDiv(ticks, TICKS_PER_PT);
}

export function toMm100(ticks) {
  requirePositive(ticks, 'LENGTH_RANGE');
  return roundDiv(ticks * 100, TICKS_PER_MM);
}

export function ticksRangeOk(ticks) {
  return Number.isInteger(ticks) && ticks >= 1 && ticks <= 100000000000;
}

export function requireTicks(ticks) {
  if (!ticksRangeOk(ticks)) throw qfError('TICKS_RANGE', 'TICKS_RANGE');
  return ticks;
}
