// Reject TypeScript anywhere in the tree. Exits non-zero on any hit.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SKIP = new Set(['.git', 'node_modules', 'dist', 'build', '.gradle', 'android/app/build']);
const FORBIDDEN_EXTS = new Set(['.ts', '.tsx', '.mts', '.cts', '.d.ts']);

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

const files = walk(ROOT, []);
const hits = [];
for (const file of files) {
  const ext = extname(file);
  if (FORBIDDEN_EXTS.has(ext) || name_is_declaration(file)) {
    hits.push(relative(ROOT, file));
    continue;
  }
  if (ext === '.json') {
    const base = file.split('/').pop();
    if (base === 'tsconfig.json' || base.startsWith('tsconfig.')) hits.push(relative(ROOT, file));
    continue;
  }
  if (/\.(vue|html|js|mjs)$/.test(file)) {
    const text = readFileSync(file, 'utf8');
    if (/lang=["']ts["']/.test(text)) hits.push(relative(ROOT, file));
  }
}

function name_is_declaration(file) {
  return /\.d\.ts$/.test(file);
}

if (hits.length > 0) {
  console.error('TypeScript artifacts found:');
  for (const h of hits) console.error('  ' + h);
  process.exit(1);
}
console.log('No TypeScript artifacts found.');
