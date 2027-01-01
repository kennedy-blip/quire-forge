// Grain direction and panel yield.
// The piece grain must run along the piece height (the book spine direction).
import { floorDiv, qfError } from './mathx.js';

export function grainFit(sheetW, sheetH, pieceW, pieceH, sheetGrainAxis) {
  const dims = [sheetW, sheetH, pieceW, pieceH];
  for (const d of dims) {
    if (!Number.isInteger(d) || d <= 0) throw qfError('DIM_RANGE', 'DIM_RANGE');
  }
  if (sheetGrainAxis !== 'width' && sheetGrainAxis !== 'height') {
    throw qfError('GRAIN_AXIS_INVALID', 'GRAIN_AXIS_INVALID');
  }
  if (sheetGrainAxis === 'height') {
    if (pieceW <= sheetW && pieceH <= sheetH) {
      const cols = floorDiv(sheetW, pieceW);
      const rows = floorDiv(sheetH, pieceH);
      return { code: 'GRAIN_ALIGNED', cols, rows, yield: cols * rows, rotated: false };
    }
    return { code: 'GRAIN_IMPOSSIBLE', cols: 0, rows: 0, yield: 0, rotated: false };
  }
  if (pieceH <= sheetW && pieceW <= sheetH) {
    const cols = floorDiv(sheetW, pieceH);
    const rows = floorDiv(sheetH, pieceW);
    return { code: 'GRAIN_ROTATED', cols, rows, yield: cols * rows, rotated: true };
  }
  return { code: 'GRAIN_IMPOSSIBLE', cols: 0, rows: 0, yield: 0, rotated: true };
}
