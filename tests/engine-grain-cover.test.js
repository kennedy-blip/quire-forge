import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as engine from '../src/engine/index.js';

const ROOT = join(import.meta.dirname, '..');
const MM = 45720;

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

describe('grain fit', () => {
  it('matches every fixture vector', () => {
    for (const c of load('grain-vectors.json')) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('returns the documented orientations and yields', () => {
    expect(engine.grainFit(210 * MM, 297 * MM, 148 * MM, 210 * MM, 'height').code).toBe('GRAIN_ALIGNED');
    expect(engine.grainFit(210 * MM, 297 * MM, 148 * MM, 210 * MM, 'height').yield).toBe(1);
    expect(engine.grainFit(297 * MM, 420 * MM, 148 * MM, 210 * MM, 'height').yield).toBe(4);
    expect(engine.grainFit(297 * MM, 420 * MM, 148 * MM, 210 * MM, 'width').code).toBe('GRAIN_ROTATED');
    expect(engine.grainFit(297 * MM, 420 * MM, 148 * MM, 210 * MM, 'width').yield).toBe(2);
    expect(engine.grainFit(200 * MM, 200 * MM, 210 * MM, 210 * MM, 'height').code).toBe('GRAIN_IMPOSSIBLE');
    expect(engine.grainFit(200 * MM, 200 * MM, 210 * MM, 210 * MM, 'height').yield).toBe(0);
  });
});

describe('cover layout', () => {
  it('matches every fixture vector', () => {
    for (const c of load('cover-vectors.json')) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('returns the A5 320-page vector', () => {
    const r = engine.coverLayout({
      trimW: 6766560, trimH: 9601200, pages: 320, caliperUm: 100,
      hingeTicks: 365760, squareTicks: 137160, turnInTicks: 685800
    });
    expect(r.spineTicks).toBe(731520);
    expect(r.boardW).toBe(7040880);
    expect(r.boardH).toBe(9875520);
    expect(r.caseW).toBe(15544800);
    expect(r.caseH).toBe(9875520);
    expect(r.wrapW).toBe(16916400);
    expect(r.wrapH).toBe(11247120);
    expect(r.spineMm100).toBe(1600);
    expect(r.caseMm100).toBe(34000);
    expect(r.wrapMm100).toBe(37000);
    expect(r.wrapHMm100).toBe(24600);
  });

  it('reports the documented errors', () => {
    const base = { trimW: 6766560, trimH: 9601200, pages: 320, caliperUm: 100, hingeTicks: 365760, squareTicks: 137160, turnInTicks: 685800 };
    expect(run('coverLayout', [{ ...base, trimW: 0 }])).toEqual({ error: 'COVER_INPUT_RANGE' });
    expect(run('coverLayout', [{ ...base, pages: 321 }])).toEqual({ error: 'PAGES_INVALID' });
    expect(run('coverLayout', [{ ...base, caliperUm: 0 }])).toEqual({ error: 'PAPER_CALIPER_RANGE' });
    expect(run('coverLayout', [{ ...base, hingeTicks: -1 }])).toEqual({ error: 'COVER_INPUT_RANGE' });
  });
});
