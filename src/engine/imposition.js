// Nested-sheet imposition. Each sheet carries four pages: front side
// [outerLeft, outerRight] and back side [innerLeft, innerRight].
import { qfError } from './mathx.js';

export function imposeSignature(startPage, pages) {
  if (!Number.isInteger(pages) || pages < 4 || pages % 4 !== 0) {
    throw qfError('IMPOSE_PAGES_INVALID', 'IMPOSE_PAGES_INVALID');
  }
  if (!Number.isInteger(startPage) || startPage < 1) {
    throw qfError('IMPOSE_PAGES_INVALID', 'IMPOSE_PAGES_INVALID');
  }
  const sheets = [];
  const count = pages / 4;
  for (let j = 0; j < count; j += 1) {
    sheets.push({
      index: j,
      depth: j,
      front: [startPage + pages - 1 - 2 * j, startPage + 2 * j],
      back: [startPage + 2 * j + 1, startPage + pages - 2 - 2 * j]
    });
  }
  return sheets;
}

export function planSheets(sizes, originalPages) {
  if (!Array.isArray(sizes) || sizes.length === 0) {
    throw qfError('IMPOSE_PAGES_INVALID', 'IMPOSE_PAGES_INVALID');
  }
  if (!Number.isInteger(originalPages) || originalPages <= 0) {
    throw qfError('PAGES_RANGE', 'PAGES_RANGE');
  }
  const sheets = [];
  let startPage = 1;
  let totalSheets = 0;
  for (let si = 0; si < sizes.length; si += 1) {
    const size = sizes[si];
    const sigSheets = imposeSignature(startPage, size);
    for (const sh of sigSheets) {
      const blankFront = sh.front.filter((p) => p > originalPages);
      const blankBack = sh.back.filter((p) => p > originalPages);
      sheets.push({
        signatureIndex: si,
        sheetIndex: sh.index,
        startPage,
        pages: size,
        front: sh.front,
        back: sh.back,
        blankFront,
        blankBack
      });
      totalSheets += 1;
    }
    startPage += size;
  }
  return { sheets, totalSheets };
}
