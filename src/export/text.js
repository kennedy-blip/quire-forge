// Deterministic plan text export. UTF-8 without BOM, LF, ASCII, no timestamps.
import { signaturePlan, planSheets, coverLayout, creepGuard } from '../engine/index.js';

function fmt(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
  }
  return String(value);
}

export function buildPlanText(input) {
  // input: { project, signatures, papers? }
  const p = input.project;
  const lines = [];
  lines.push('QUIRE-FORGE - Sheet Plan');
  lines.push('================================');
  lines.push('');
  lines.push('Project: ' + (p.title || 'Untitled'));
  if (p.author) lines.push('Author: ' + p.author);
  lines.push('Trimmed pages: ' + p.pages);

  const plan = signaturePlan(p.pages, p.allowedSizes);
  lines.push('Padded pages: ' + plan.paddedPages + ' (padding ' + plan.padding + ')');
  lines.push('Signatures: ' + plan.sizes.length);
  lines.push('Plan: ' + plan.sizes.join(', '));
  lines.push('');
  lines.push('Sheet list (front [outer, inner], back [inner2, outer2])');
  const sheets = planSheets(plan.sizes, p.pages);
  for (const s of sheets.sheets) {
    lines.push('  sig ' + (s.signatureIndex + 1) + ' sheet ' + (s.sheetIndex + 1) + ': front [' + s.front.join(', ') + '] back [' + s.back.join(', ') + ']' + (s.blankFront.length || s.blankBack.length ? ' (blanks ' + s.blankFront.concat(s.blankBack).join(', ') + ')' : ''));
  }
  lines.push('');
  lines.push('Creep (COMPUTED): sheetShiftUm = depth * caliperUm');
  for (const s of sheets.sheets) {
    const shift = (s.depth || 0) * p.caliperUm;
    lines.push('  sheet ' + (s.sheetIndex + 1) + ': ' + shift + ' um');
  }
  const creep = creepGuard(plan.paddedPages, p.caliperUm, p.foreEdgeTrimUm);
  lines.push('');
  lines.push('Creep summary (COMPUTED): max ' + creep.maxCreepUm + ' um (' + (creep.maxCreepMm100 / 100) + ' mm) - ' + creep.code);
  lines.push('');
  lines.push('Cover (COMPUTED): spineTicks = roundDiv(pages * caliperUm * 1143, 50)');
  let coverLine = '  error: ' + (p.pages <= 0 ? 'PAGES_INVALID' : 'COVER_INPUT_RANGE');
  try {
    const cover = coverLayout({
      trimW: p.trimW, trimH: p.trimH, pages: p.pages % 2 === 0 ? p.pages : p.pages + 1,
      caliperUm: p.caliperUm, hingeTicks: p.hingeTicks, squareTicks: p.squareTicks, turnInTicks: p.turnInTicks
    });
    coverLine = '  spine ' + cover.spineTicks + ' ticks (' + (cover.spineMm100 / 100) + ' mm), case ' + cover.caseW + ' ticks, wrap ' + cover.wrapW + ' ticks';
  } catch (e) {
    coverLine = '  error: ' + e.code;
  }
  lines.push(coverLine);
  lines.push('');
  lines.push('All values are COMPUTED from the formulas above. They are not a guarantee about any particular printer, press, paper supplier or finishing shop.');
  return lines.join('\n') + '\n';
}

export function planTextBytes(input) {
  return new TextEncoder().encode(buildPlanText(input));
}
