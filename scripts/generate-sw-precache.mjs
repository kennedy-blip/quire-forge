// Build the versioned service worker after vite build. Caches only the app shell
// and the hashed static assets emitted by this build.
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, 'dist');

function walk(dir, base, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const rel = relative(base, full).split('\\').join('/');
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out.push(rel);
  }
  return out;
}

if (!existsSync(DIST)) {
  console.error('dist not found; run vite build first');
  process.exit(1);
}

const files = walk(DIST, DIST, []).filter((f) => f !== 'sw.js' && f !== 'precache-manifest.json');
const hashed = [];
for (const rel of files) {
  const buf = readFileSync(join(DIST, rel));
  const sha = createHash('sha256').update(buf).digest('hex');
  hashed.push({ path: rel, sha256: sha, bytes: buf.length });
}
const assetList = hashed.map((h) => h.path).sort();
const version = createHash('sha256').update(assetList.join('\n')).digest('hex').slice(0, 16);

const manifest = { version, generatedAt: new Date().toISOString(), assets: hashed };
writeFileSync(join(DIST, 'precache-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const precache = hashed.map((h) => '  ' + JSON.stringify('/' + h.path)).join(',\n');
const sw = `// QUIRE-FORGE service worker. Version is the first 16 hex of the SHA-256 of the sorted asset list.
const VERSION = ${JSON.stringify(version)};
const ASSETS = [
${precache}
];
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL.concat(ASSETS))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(event.request).then((hit) => hit || fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put(event.request, copy));
        return res;
      }))
    );
    return;
  }
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put('/index.html', copy));
        return res;
      }).catch(() => caches.match('/index.html'))
    );
  }
});
`;
writeFileSync(join(DIST, 'sw.js'), sw);
console.log(JSON.stringify({ version, assets: hashed.length }));
