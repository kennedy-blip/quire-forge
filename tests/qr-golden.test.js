import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateQr, qrToSvg, qrSvgBytes } from '../src/qr/qr-svg.js';

const ROOT = join(import.meta.dirname, '..');

function load() {
  return JSON.parse(readFileSync(join(ROOT, 'fixtures', 'qr-golden.json'), 'utf8')).cases;
}

describe('QR golden fixtures', () => {
  it('encodes every fixture payload to the exact grid', () => {
    const cases = load();
    expect(cases.length).toBeGreaterThan(0);
    for (const caseObj of cases) {
      const { payload } = caseObj.input;
      const result = generateQr(payload);
      expect(result.version, caseObj.id).toBe(caseObj.expected.version);
      expect(result.mask, caseObj.id).toBe(caseObj.expected.mask);
      expect(result.size, caseObj.id).toBe(caseObj.expected.size);
      expect(result.grid, caseObj.id).toEqual(caseObj.expected.grid);
    }
  });

  it('is deterministic', () => {
    const first = generateQr('Hello, QUIRE-FORGE');
    const second = generateQr('Hello, QUIRE-FORGE');
    expect(second.grid).toEqual(first.grid);
    expect(second.mask).toBe(first.mask);
    expect(second.version).toBe(first.version);
  });

  it('emits the same SVG bytes on every call', () => {
    const first = qrToSvg('Hello, QUIRE-FORGE');
    const second = qrToSvg('Hello, QUIRE-FORGE');
    expect(second.svg).toBe(first.svg);
    expect(qrSvgBytes('Hello, QUIRE-FORGE')).toEqual(qrSvgBytes('Hello, QUIRE-FORGE'));
  });

  it('rejects payloads larger than version 6 capacity', () => {
    expect(() => generateQr('x'.repeat(135))).toThrow('QR_TOO_LARGE');
  });

  it('produces a scannable SVG for the smallest and largest payloads', () => {
    const svg1 = qrToSvg('A');
    expect(svg1.svg).toContain('<svg');
    expect(svg1.svg).toContain('<path');
    const svg2 = qrToSvg('x'.repeat(134));
    expect(svg2.size).toBe((4 * 2 + 41) * 8);
  });
});
