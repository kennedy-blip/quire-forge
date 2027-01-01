// Canvas renderer for the sheet preview. Single canvas element sized to the
// visible region. Shares layout math with src/render/sheet-svg.js so the
// preview and the export are the same drawing.
import { layoutForSheet, totalWidth, totalHeight, faceWidth, creepBarWidth } from './sheet-svg.js';
import { sheetShiftUm } from '../engine/index.js';

export function renderSheet(canvas, sheet, opts = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const caliperUm = opts.caliperUm || 100;
  const layout = layoutForSheet(sheet, opts);
  const showBlanks = opts.showBlanks !== false;
  const showCreep = opts.showCreep !== false;
  const showHeadMarks = opts.showHeadMarks !== false;
  const zoom = (opts.zoom || 100) / 100;
  // Canvas logical size: fit the region, scaled by zoom.
  const cw = Math.max(1, Math.round(canvas.clientWidth));
  const ch = Math.max(1, Math.round(canvas.clientHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
  }
  ctx.save();
  ctx.scale(dpr, dpr);
  // Opaque matte panel. Grain never covers it.
  ctx.fillStyle = opts.matte || '#10141d';
  ctx.fillRect(0, 0, cw, ch);

  const w = totalWidth(layout);
  const h = totalHeight(layout);
  const scale = Math.min(cw / w, ch / h) * zoom;
  const ox = (cw - w * scale) / 2;
  const oy = (ch - h * scale) / 2;

  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  for (const face of ['front', 'back']) {
    const dim = opts.focus && opts.focus !== face ? 0.35 : 1;
    ctx.save();
    ctx.globalAlpha = dim;
    const faceX = layout.pad + (face === 'front' ? 0 : faceWidth(layout) + layout.gap);
    ctx.fillStyle = '#aab4c6';
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(face.toUpperCase(), faceX + faceWidth(layout) / 2, layout.pad - 2);

    for (let panel = 0; panel < 2; panel += 1) {
      const colX = faceX + panel * (layout.panelW + layout.foldGap);
      const r = { x: colX, y: layout.pad + layout.headMarkH, w: layout.panelW, h: layout.panelH };
      ctx.fillStyle = '#1b2230';
      ctx.strokeStyle = '#3a4356';
      ctx.lineWidth = 1.5;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.stroke();
      if (showHeadMarks) {
        ctx.strokeStyle = '#5a687e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(r.x + 8, r.y + 4);
        ctx.lineTo(r.x + r.w - 8, r.y + 4);
        ctx.stroke();
      }
      const pages = face === 'front' ? sheet.front : sheet.back;
      const blanks = face === 'front' ? sheet.blankFront : sheet.blankBack;
      const page = pages[panel];
      const isBlank = Array.isArray(blanks) && blanks.indexOf(page) !== -1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isBlank && showBlanks) {
        ctx.fillStyle = '#f0b43c';
        ctx.font = '700 20px sans-serif';
        ctx.fillText('BLANK', r.x + r.w / 2, r.y + r.h / 2 - 10);
        ctx.fillStyle = '#8fa2bd';
        ctx.font = '11px sans-serif';
        ctx.fillText('p' + page, r.x + r.w / 2, r.y + r.h / 2 + 18);
      } else if (isBlank) {
        ctx.fillStyle = '#445066';
        ctx.font = '16px sans-serif';
        ctx.fillText('-', r.x + r.w / 2, r.y + r.h / 2);
      } else {
        ctx.fillStyle = '#eef2f8';
        ctx.font = '700 34px sans-serif';
        ctx.fillText(String(page), r.x + r.w / 2, r.y + r.h / 2);
      }
      // fold line (between left and right panel)
      if (panel === 0) {
        const foldX = r.x + r.w + layout.foldGap / 2;
        ctx.strokeStyle = '#5a687e';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(foldX, r.y);
        ctx.lineTo(foldX, r.y + r.h);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }

  if (showCreep) {
    const barW = creepBarWidth(layout, sheet, caliperUm);
    const barY = layout.pad + layout.headMarkH + layout.panelH + 8;
    ctx.fillStyle = '#4f8cff';
    roundRect(ctx, layout.pad, barY, Math.max(2, barW), 10, 5);
    ctx.fill();
    ctx.fillStyle = '#8fa2bd';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const shift = sheetShiftUm(sheet.depth || 0, caliperUm);
    ctx.fillText('creep ' + shift + ' um', layout.pad + barW + 10, barY + 9);
  }

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
