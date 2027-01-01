// Language composition audit. Writes source-audit.json and enforces the targets.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.gradle', 'android/app/build', 'coverage']);
const IGNORED_EXTS = new Set(['.json', '.md', '.yml', '.yaml', '.html', '.toml', '.mod', '.lock']);
const TARGETS = { vue: 55, js: 14, rust: 12, java: 8, go: 6, glsl: 2.5, css: 2.5 };
const FORBIDDEN = new Set(['.ts', '.tsx', '.mts', '.cts', '.kt', '.kts', '.py', '.swift', '.rb', '.php', '.dart', '.c', '.h', '.cc', '.cpp', '.cs', '.scala', '.clj', '.ex', '.exs', '.lua', '.pl', '.r', '.jl', '.zig', '.sol']);

function classify(file) {
  const ext = extname(file);
  if (ext === '.vue') return 'vue';
  if (ext === '.js' || ext === '.mjs') return 'js';
  if (ext === '.rs') return 'rust';
  if (ext === '.java') return 'java';
  if (ext === '.go') return 'go';
  if (ext === '.glsl' || ext === '.vert' || ext === '.frag') return 'glsl';
  if (ext === '.css') return 'css';
  return null;
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (name === '.github' || name === 'docs' || name === 'fixtures') continue;
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const files = walk(ROOT, []);
const bytes = { vue: 0, js: 0, rust: 0, java: 0, go: 0, glsl: 0, css: 0 };
const counts = { vue: 0, js: 0, rust: 0, java: 0, go: 0, glsl: 0, css: 0 };
const forbidden = [];
const typescript = [];

for (const file of files) {
  const base = file.split('/').pop();
  if (base === 'Cargo.lock' || base === 'go.sum') continue;
  const ext = extname(file);
  if (IGNORED_EXTS.has(ext)) continue;
  if (base.startsWith('tsconfig.')) {
    typescript.push(relative(ROOT, file));
    continue;
  }
  if (FORBIDDEN.has(ext) || /\.d\.ts$/.test(base)) {
    forbidden.push(relative(ROOT, file));
    continue;
  }
  if (/\.(vue|html|js|mjs)$/.test(file)) {
    const text = readFileSync(file, 'utf8');
    if (/lang=["']ts["']/.test(text)) typescript.push(relative(ROOT, file));
  }
  const lang = classify(file);
  if (!lang) continue;
  const size = statSync(file).size;
  bytes[lang] += size;
  counts[lang] += 1;
}

const total = Object.values(bytes).reduce((a, b) => a + b, 0);
const percentages = {};
for (const lang of Object.keys(bytes)) {
  percentages[lang] = total === 0 ? 0 : (bytes[lang] / total) * 100;
}

const deviations = {};
let failed = false;
for (const lang of Object.keys(TARGETS)) {
  const dev = Math.abs(percentages[lang] - TARGETS[lang]);
  deviations[lang] = { target: TARGETS[lang], actual: Number(percentages[lang].toFixed(2)), deviation: Number(dev.toFixed(2)), withinTolerance: dev <= 8 };
  if (dev > 8) failed = true;
}
if (total === 0) failed = true;
if (typescript.length > 0) failed = true;
if (forbidden.length > 0) failed = true;

const report = {
  generatedAt: new Date().toISOString(),
  totalBytes: total,
  languages: Object.keys(bytes).map((lang) => ({
    language: lang,
    bytes: bytes[lang],
    percentage: Number(percentages[lang].toFixed(2)),
    target: TARGETS[lang],
    fileCount: counts[lang]
  })),
  typescriptArtifacts: typescript,
  typescriptPercentage: typescript.length === 0 ? 0 : 100,
  forbiddenExtensions: forbidden,
  deviations,
  passed: !failed
};

writeFileSync(join(ROOT, 'source-audit.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ totalBytes: total, percentages, passed: !failed }, null, 2));
if (failed) {
  console.error('Source audit failed.');
  process.exit(1);
}
