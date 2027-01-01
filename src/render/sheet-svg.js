// Deterministic SVG export of a selected sheet (rule D3: ids from position).
import { sheetShiftUm, maxCreepUm } from '../engine/index.js';

export function layoutForSheet(sheet, opts = {}) {
  const focus = opts.focus || 'front';
  return {
    focus,
    pad: 16,
    headMarkH: 12,
    panelW: 160,
    panelH: 210,
    foldGap: 12,
    creepH: 26,
    gap: 24
  };
}

export function faceWidth(layout) {
  return layout.panelW * 2 + layout.foldGap;
}

export function totalWidth(layout) {
  return layout.pad * 2 + faceWidth(layout) * 2 + layout.gap;
}

export function totalHeight(layout) {
  return layout.pad * 2 + layout.headMarkH + layout.panelH + layout.creepH;
}

export function creepBarWidth(layout, sheet, caliperUm) {
  if (!sheet) return 0;
  const shift = sheetShiftUm(sheet.depth || 0, caliperUm);
  const maxShift = maxCreepUm(sheet.pages, caliperUm);
  if (maxShift <= 0) return 0;
  return Math.max(0, Math.min(faceWidth(layout), (shift / maxShift) * faceWidth(layout)));
}

function panelRect(layout, face, panelIndex) {
  const faceX = layout.pad + (face === 'front' ? 0 : faceWidth(layout) + layout.gap);
  const colX = panelIndex === 0 ? faceX : faceX + layout.panelW + layout.foldGap;
  return { x: colX, y: layout.pad + layout.headMarkH, w: layout.panelW, h: layout.panelH };
}

function textForPanel(sheet, face, panelIndex) {
  const pages = face === 'front' ? sheet.front : sheet.back;
  const blanks = face === 'front' ? sheet.blankFront : sheet.blankBack;
  const page = pages[panelIndex];
  const isBlank = Array.isArray(blanks) && blanks.indexOf(page) !== -1;
  return { page, isBlank };
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSheetSvg(sheet, opts = {}) {
  if (!sheet) return '';
  const caliperUm = opts.caliperUm || 100;
  const layout = layoutForSheet(sheet, opts);
  const showBlanks = opts.showBlanks !== false;
  const showCreep = opts.showCreep !== false;
  const w = totalWidth(layout);
  const h = totalHeight(layout);
  const parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>');
  parts.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">');
  parts.push('<rect id="qf-matte" x="0" y="0" width="' + w + '" height="' + h + '" fill="#10141d"/>');

  for (const face of ['front', 'back']) {
    const faceLayout = layout;
    const dim = opts.focus && opts.focus !== face ? '0.35' : '1';
    parts.push('<g id="qf-' + face + '" opacity="' + dim + '">');
    const faceX = faceLayout.pad + (face === 'front' ? 0 : faceWidth(faceLayout) + faceLayout.gap);
    parts.push('<text x="' + (faceX + faceWidth(faceLayout) / 2) + '" y="' + (faceLayout.pad - 1) + '" text-anchor="middle" font-size="11" fill="#aab4c6">' + face.toUpperCase() + '</text>');
    for (let panel = 0; panel < 2; panel += 1) {
      const r = panelRect(faceLayout, face, panel);
      const id = 'qf-' + face + '-r0-c' + panel;
      parts.push('<rect id="' + id + '" x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" rx="8" fill="#1b2230" stroke="#3a4356"/>');
      // head marks at the top edge
      parts.push('<line x1="' + (r.x + 8) + '" y1="' + (r.y + 4) + '" x2="' + (r.x + r.w - 8) + '" y2="' + (r.y + 4) + '" stroke="#5a687e" stroke-width="1"/>');
      const info = textForPanel(sheet, face, panel);
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      if (info.isBlank && showBlanks) {
        parts.push('<text x="' + cx + '" y="' + cy + '" text-anchor="middle" font-size="16" font-weight="700" fill="#f0b43c">BLANK</text>');
        parts.push('<text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle" font-size="11" fill="#aab4c6">p' + esc(info.page) + '</text>');
      } else if (info.isBlank) {
        parts.push('<text x="' + cx + '" y="' + cy + '" text-anchor="middle" font-size="14" fill="#445066">-</text>');
      } else {
        parts.push('<text x="' + cx + '" y="' + cy + '" text-anchor="middle" font-size="30" font-weight="700" fill="#eef2f8">' + esc(info.page) + '</text>');
      }
      // fold line
      if (panel === 0) {
        const foldX = r.x + r.w + layout.foldGap / 2;
        parts.push('<line x1="' + foldX + '" y1="' + r.y + '" x2="' + foldX + '" y2="' + (r.y + r.h) + '" stroke="#5a687e" stroke-width="1" stroke-dasharray="5 5"/>');
      }
    }
    parts.push('</g>');
  }

  if (showCreep) {
    const barW = creepBarWidth(layout, sheet, caliperUm);
    parts.push('<g id="qf-creep-bar">');
    const barY = layout.pad + layout.headMarkH + layout.panelH + 8;
    parts.push('<rect x="' + layout.pad + '" y="' + barY + '" width="' + barW + '" height="10" rx="5" fill="#4f8cff"/>');
    parts.push('<text x="' + (layout.pad + barW + 10) + '" y="' + (barY + 9) + '" font-size="10" fill="#8fa2bd">creep ' + sheetShiftUm(sheet.depth || 0, caliperUm) + ' um</text>');
    parts.push('</g>');
  }

  parts.push('</svg>');
  return parts.join('\n') + '\n';
}
