// Paper bulk, pages-per-inch and spine thickness.
import { roundDiv, qfError } from './mathx.js';

export function ppiFromCaliper(caliperUm) {
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  return roundDiv(50800, caliperUm);
}

export function caliperFromPpi(ppi) {
  if (!Number.isInteger(ppi) || ppi <= 0) {
    throw qfError('PAPER_PPI_RANGE', 'PAPER_PPI_RANGE');
  }
  return roundDiv(50800, ppi);
}

export function spineTicks(pages, caliperUm) {
  if (!Number.isInteger(pages) || pages <= 0 || pages % 2 !== 0) {
    throw qfError('PAGES_INVALID', 'PAGES_INVALID');
  }
  if (!Number.isInteger(caliperUm) || caliperUm <= 0) {
    throw qfError('PAPER_CALIPER_RANGE', 'PAPER_CALIPER_RANGE');
  }
  return roundDiv((pages * caliperUm * 1143), 50);
}
