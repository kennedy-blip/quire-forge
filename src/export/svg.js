// Deterministic SVG export helpers.
import { buildSheetSvg } from '../render/sheet-svg.js';

export function svgBytes(sheet, opts = {}) {
  return new TextEncoder().encode(buildSheetSvg(sheet, opts));
}
