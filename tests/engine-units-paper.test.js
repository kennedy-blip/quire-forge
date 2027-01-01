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

describe('units and paper fixtures', () => {
  it('matches every units vector with zero tolerance', () => {
    const cases = load('units-vectors.json');
    expect(cases.length).toBeGreaterThan(0);
    for (const c of cases) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('matches every paper vector with zero tolerance', () => {
    const cases = load('paper-vectors.json');
    for (const c of cases) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('holds the hand-checked unit constants', () => {
    expect(engine.toTicksMm(210)).toBe(9601200);
    expect(engine.toTicksMm(297)).toBe(13578840);
    expect(engine.toTicksPt(612)).toBe(9870948);
    expect(engine.toTicksIn(8500)).toBe(9870948);
    expect(engine.toPt(9601200)).toBe(595);
    expect(engine.toPt(13578840)).toBe(842);
    expect(engine.toMm100(731520)).toBe(1600);
  });

  it('holds the hand-checked paper vectors', () => {
    expect(engine.ppiFromCaliper(100)).toBe(508);
    expect(engine.ppiFromCaliper(120)).toBe(423);
    expect(engine.spineTicks(320, 100)).toBe(731520);
    expect(engine.spineTicks(96, 120)).toBe(263347);
  });
});
