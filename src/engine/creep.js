// Creep guard. A signature of N pages is N/4 nested sheets of 4 pages each.
// The outermost sheet is depth 0.
import { roundDiv, qfError } from './mathx.js';

export function sheetShiftUm(depth, caliperUm) {
  if (!Number.isInteger(depth) || depth < 0) {
    throw qfError('CREEP_PAGES_INVALID', 'CREEP_PAGES_INVALID');
  }
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  return depth * caliperUm;
}

export function maxCreepUm(pages, caliperUm) {
  if (!Number.isInteger(pages) || pages < 4 || pages % 4 !== 0) {
    throw qfError('CREEP_PAGES_INVALID', 'CREEP_PAGES_INVALID');
  }
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  return (pages / 4 - 1) * caliperUm;
}

export function creepGuard(pages, caliperUm, foreEdgeTrimUm) {
  if (!Number.isInteger(pages) || pages < 4 || pages % 4 !== 0) {
    throw qfError('CREEP_PAGES_INVALID', 'CREEP_PAGES_INVALID');
  }
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  if (!Number.isInteger(foreEdgeTrimUm) || foreEdgeTrimUm <= 0) {
    throw qfError('TRIM_ALLOWANCE_RANGE', 'TRIM_ALLOWANCE_RANGE');
  }
  const max = maxCreepUm(pages, caliperUm);
  const fits = max <= foreEdgeTrimUm;
  const shifts = [];
  const sheets = pages / 4;
  for (let d = 0; d < sheets; d += 1) shifts.push(d * caliperUm);
  return {
    maxCreepUm: max,
    maxCreepMm100: roundDiv(max, 10),
    fits,
    code: fits ? 'CREEP_OK' : 'CREEP_EXCEEDS_TRIM',
    shifts
  };
}
