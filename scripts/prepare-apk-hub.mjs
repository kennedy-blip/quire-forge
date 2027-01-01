// Prepare the QUIRE-FORGE APK hub. Copies the built web assets into the Capacitor
// asset directory and writes a deterministic hub manifest. Never touches the
// network, never writes outside the repo. Safe to run repeatedly.
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');
const TARGET = join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'public');
const MANIFEST = join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'hub-manifest.json');

function walk(dir, base, out) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const st = statSync(full);
    const rel = relative(base, full).split('\\').join('/');
    if (st.isDirectory()) walk(full, base, out);
    else out.push(rel);
  }
  return out;
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function rel(path) {
  return relative(ROOT, path).split('\\').join('/');
}

function main() {
  if (!existsSync(DIST)) {
    console.error('dist/ does not exist; run "npm run build" first');
    process.exit(1);
  }

  const config = JSON.parse(readFileSync(join(ROOT, 'capacitor.config.json'), 'utf8'));
  const appName = config.appName || 'QUIRE-FORGE';
  const appId = config.appId || 'com.quireforge.app';
  const webDir = config.webDir || 'dist';

  if (webDir !== 'dist') {
    console.error(`refusing webDir "${webDir}"; expected "dist"`);
    process.exit(1);
  }

  // Fresh asset directory: wipe and recopy so the hub is never stale.
  if (existsSync(TARGET)) rmSync(TARGET, { recursive: true, force: true });
  mkdirSync(TARGET, { recursive: true });
  cpSync(DIST, TARGET, { recursive: true });

  const files = walk(TARGET, TARGET, []);
  const assets = [];
  for (const rel of files.sort()) {
    const abs = join(TARGET, rel);
    const buf = readFileSync(abs);
    assets.push({
      path: 'public/' + rel,
      sha256: createHash('sha256').update(buf).digest('hex'),
      bytes: buf.length
    });
  }

  const manifest = {
    appId,
    appName,
    format: 'quire-forge-hub',
    schemaVersion: 1,
    assetDirectory: 'public',
    generatedAt: null, // deterministic: no timestamps
    assets
  };

  mkdirSync(dirname(MANIFEST), { recursive: true });
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');

  console.log('APK hub prepared');
  console.log('  appId:   ' + appId);
  console.log('  assets:  ' + assets.length);
  console.log('  manifest: ' + rel(MANIFEST));
}

main();
