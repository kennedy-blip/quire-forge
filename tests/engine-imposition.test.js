import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as engine from '../src/engine/index.js';

const ROOT = join(import.meta.dirname, '..');

function load(name) {
  return JSON.parse(readFileSync(join(ROOT, 'fixtures', name), 'utf8')).cases;
}

function run(op, args) {
  try {
    return engine[op](...args);
  } catch (err) {
    return { error: err.code };
  }
}

describe('imposition', () => {
  it('matches every fixture vector', () => {
    for (const c of load('imposition-vectors.json')) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('returns the documented page pairs', () => {
    expect(engine.imposeSignature(1, 4)[0]).toEqual({ index: 0, depth: 0, front: [4, 1], back: [2, 3] });
    const s16 = engine.imposeSignature(1, 16);
    expect(s16[0].front).toEqual([16, 1]);
    expect(s16[0].back).toEqual([2, 15]);
    expect(s16[1].front).toEqual([14, 3]);
    expect(s16[2].back).toEqual([6, 11]);
    expect(s16[3].front).toEqual([10, 7]);
    expect(engine.imposeSignature(1, 32)[7].front).toEqual([18, 15]);
    expect(engine.imposeSignature(1, 32)[7].back).toEqual([16, 17]);
    expect(engine.imposeSignature(9, 8)[0].front).toEqual([16, 9]);
  });

  it('plans sheets and marks padded blanks', () => {
    const plan = engine.planSheets([32, 16], 48);
    expect(plan.totalSheets).toBe(12);
    expect(plan.sheets[8].front).toEqual([48, 33]);
    expect(plan.sheets[8].back).toEqual([34, 47]);
    const padded = engine.planSheets([16, 4], 18);
    expect(padded.sheets[padded.sheets.length - 1].front).toEqual([20, 17]);
    expect(padded.sheets[padded.sheets.length - 1].blankFront).toEqual([20]);
    expect(padded.sheets[padded.sheets.length - 1].blankBack).toEqual([19]);
  });
});
