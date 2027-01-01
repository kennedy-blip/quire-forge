// Spine, case and wrap layout.
import { roundDiv, qfError } from './mathx.js';

export function coverLayout(input) {
  const { trimW, trimH, pages, caliperUm, hingeTicks, squareTicks, turnInTicks } = input;
  if (
    !Number.isInteger(trimW) || trimW <= 0 ||
    !Number.isInteger(trimH) || trimH <= 0 ||
    !Number.isInteger(hingeTicks) || hingeTicks < 0 ||
    !Number.isInteger(squareTicks) || squareTicks < 0 ||
    !Number.isInteger(turnInTicks) || turnInTicks < 0
  ) {
    throw qfError('COVER_INPUT_RANGE', 'COVER_INPUT_RANGE');
  }
  if (!Number.isInteger(pages) || pages <= 0 || pages % 2 !== 0) {
    throw qfError('PAGES_INVALID', 'PAGES_INVALID');
  }
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  const spine = roundDiv(pages * caliperUm * 1143, 50);
  const boardW = trimW + 2 * squareTicks;
  const boardH = trimH + 2 * squareTicks;
  const caseW = 2 * boardW + spine + 2 * hingeTicks;
  const caseH = boardH;
  const wrapW = caseW + 2 * turnInTicks;
  const wrapH = caseH + 2 * turnInTicks;
  return {
    spineTicks: spine,
    boardW,
    boardH,
    caseW,
    caseH,
    wrapW,
    wrapH,
    spineMm100: roundDiv(spine * 100, 45720),
    caseMm100: roundDiv(caseW * 100, 45720),
    wrapMm100: roundDiv(wrapW * 100, 45720),
    wrapHMm100: roundDiv(wrapH * 100, 45720)
  };
}
