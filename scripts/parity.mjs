// Parity harness: JS engine vs golden fixtures, optionally Rust vs the same.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import * as engine from '../src/engine/index.js';

const ROOT = new URL('..', import.meta.url).pathname;
const FIXTURE_FILES = [
  'units-vectors.json',
  'paper-vectors.json',
  'signature-vectors.json',
  'imposition-vectors.json',
  'grain-vectors.json',
  'cover-vectors.json'
];

function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function runJs() {
  let cases = 0;
  let passed = 0;
  const failures = [];
  for (const file of FIXTURE_FILES) {
    const parsed = JSON.parse(readFileSync(join(ROOT, 'fixtures', file), 'utf8'));
    for (const c of parsed.cases) {
      cases += 1;
      let actual;
      try {
        actual = engine[c.input.op](...c.input.args);
      } catch (err) {
        actual = { error: err.code || 'ERROR' };
      }
      if (canonical(actual) === canonical(c.expected)) {
        passed += 1;
      } else {
        failures.push({ id: c.id, file, expected: c.expected, actual });
      }
    }
  }
  return { cases, passed, failed: cases - passed, failures: failures.slice(0, 20) };
}

function runRust() {
  const manifest = join(ROOT, 'engine-rs', 'Cargo.toml');
  try {
    const out = execFileSync('cargo', ['run', '--manifest-path', manifest, '--release', '--', '--fixtures'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    const arr = JSON.parse(out.trim().split('\n').pop());
    const byId = new Map(arr.map((e) => [e.id, e.actual]));
    let cases = 0;
    let passed = 0;
    const failures = [];
    for (const file of FIXTURE_FILES) {
      const parsed = JSON.parse(readFileSync(join(ROOT, 'fixtures', file), 'utf8'));
      for (const c of parsed.cases) {
        cases += 1;
        const actual = byId.get(c.id);
        if (actual !== undefined && canonical(actual) === canonical(c.expected)) {
          passed += 1;
        } else {
          failures.push({ id: c.id, file, expected: c.expected, actual });
        }
      }
    }
    return { cases, passed, failed: cases - passed, failures: failures.slice(0, 20) };
  } catch (err) {
    return { cases: 0, passed: 0, failed: 0, error: String(err && err.message ? err.message : err) };
  }
}

const withRust = process.argv.includes('--with-rust');
const js = runJs();
const rust = withRust ? runRust() : null;
const rustRan = Boolean(withRust && rust && !rust.error && rust.cases > 0);
const allMatched = js.failed === 0 && (!withRust || (rustRan && rust.failed === 0));

const report = {
  generatedAt: new Date().toISOString(),
  rust: rustRan ? 'ran' : 'not_run',
  js,
  rustCases: rustRan ? { cases: rust.cases, passed: rust.passed, failed: rust.failed, failures: rust.failures } : null,
  vectorsTotal: js.cases,
  allMatched
};

writeFileSync(join(ROOT, 'parity-report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ vectorsTotal: js.cases, js: { passed: js.passed, failed: js.failed }, rust: report.rust, rustCases: report.rustCases, allMatched }, null, 2));
if (!allMatched) process.exit(1);
