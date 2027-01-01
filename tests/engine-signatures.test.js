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

describe('signature planner', () => {
  it('matches every fixture vector', () => {
    for (const c of load('signature-vectors.json')) {
      expect(run(c.input.op, c.input.args), c.id).toEqual(c.expected);
    }
  });

  it('returns the documented decompositions', () => {
    const sizes = [4, 8, 16, 32];
    expect(engine.signaturePlan(48, sizes).sizes).toEqual([32, 16]);
    expect(engine.signaturePlan(40, sizes).sizes).toEqual([32, 8]);
    expect(engine.signaturePlan(36, sizes).sizes).toEqual([32, 4]);
    expect(engine.signaturePlan(28, sizes).sizes).toEqual([16, 8, 4]);
    expect(engine.signaturePlan(20, sizes).sizes).toEqual([16, 4]);
    expect(engine.signaturePlan(100, sizes).sizes).toEqual([32, 32, 32, 4]);
  });

  it('pads to a multiple of four', () => {
    expect(engine.signaturePlan(18, [4, 8, 16, 32]).paddedPages).toBe(20);
    expect(engine.signaturePlan(6, [4, 8, 16, 32]).paddedPages).toBe(8);
    expect(engine.signaturePlan(2, [4, 8, 16, 32]).sizes).toEqual([4]);
    expect(engine.signaturePlan(21, [4, 8, 16, 32]).padding).toBe(3);
  });

  it('reports the documented errors', () => {
    expect(run('signaturePlan', [0, [4, 8, 16, 32]])).toEqual({ error: 'PAGES_RANGE' });
    expect(run('signaturePlan', [-4, [4, 8, 16, 32]])).toEqual({ error: 'PAGES_RANGE' });
    expect(run('signaturePlan', [4001, [4, 8, 16, 32]])).toEqual({ error: 'PAGES_RANGE' });
    expect(run('signaturePlan', [20, [6, 10]])).toEqual({ error: 'ALLOWED_SIZES_INVALID' });
    expect(run('signaturePlan', [20, []])).toEqual({ error: 'ALLOWED_SIZES_INVALID' });
    expect(run('signaturePlan', [20, [8]])).toEqual({ error: 'SIGNATURE_UNREPRESENTABLE' });
    expect(run('signaturePlan', [12, [8]])).toEqual({ error: 'SIGNATURE_UNREPRESENTABLE' });
    expect(run('signaturePlan', [8, [8]])).toEqual({ originalPages: 8, padding: 0, paddedPages: 8, sizes: [8], signatureCount: 1 });
  });
});
