// APK hub runtime. Deterministic manifest construction and verification.
// Pure JS: no Node APIs, no DOM. Safe to import inside the APK webview.

export const HUB_FORMAT = 'quire-forge-hub';
export const HUB_SCHEMA_VERSION = 1;

function byteLength(bytes) {
  if (bytes instanceof ArrayBuffer) return bytes.byteLength;
  if (ArrayBuffer.isView(bytes)) return bytes.byteLength;
  if (typeof bytes === 'string') return new TextEncoder().encode(bytes).byteLength;
  return 0;
}

function toBuffer(bytes) {
  if (bytes instanceof ArrayBuffer) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  }
  if (typeof bytes === 'string') return new TextEncoder().encode(bytes).buffer;
  if (bytes && Array.isArray(bytes)) return new Uint8Array(bytes).buffer;
  return new ArrayBuffer(0);
}

export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', toBuffer(bytes));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateHubManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') return ['manifest is not an object'];
  if (manifest.format !== HUB_FORMAT) errors.push('format must be ' + HUB_FORMAT);
  if (manifest.schemaVersion !== HUB_SCHEMA_VERSION) errors.push('schemaVersion must be 1');
  if (typeof manifest.appId !== 'string' || !/^[a-z0-9._-]+$/i.test(manifest.appId)) errors.push('appId missing or invalid');
  if (typeof manifest.appName !== 'string' || manifest.appName.length === 0) errors.push('appName missing');
  if (!Array.isArray(manifest.assets)) {
    errors.push('assets must be an array');
  } else {
    for (const a of manifest.assets) {
      if (!a || typeof a !== 'object') { errors.push('asset entry is not an object'); continue; }
      if (typeof a.path !== 'string' || !/^[a-z0-9/._-]+$/.test(a.path)) errors.push('asset path invalid: ' + String(a.path));
      if (typeof a.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(a.sha256)) errors.push('asset sha256 invalid: ' + String(a.path));
      if (!Number.isInteger(a.bytes) || a.bytes < 0) errors.push('asset bytes invalid: ' + String(a.path));
    }
  }
  return errors;
}

export async function buildHubManifest({ appId, appName, assets, sha256Impl } = {}) {
  if (!Array.isArray(assets)) throw new Error('HUB_ASSETS_INVALID');
  const hasher = sha256Impl || sha256Hex;
  const rows = [];
  for (const f of assets) {
    if (!f || typeof f.path !== 'string') throw new Error('HUB_ASSET_PATH_INVALID');
    const bytes = byteLength(f.bytes);
    if (bytes < 1) throw new Error('HUB_ASSET_EMPTY:' + f.path);
    rows.push({ path: f.path, sha256: await hasher(f.bytes), bytes });
  }
  rows.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const manifest = {
    appId: appId || 'com.quireforge.app',
    appName: appName || 'QUIRE-FORGE',
    format: HUB_FORMAT,
    schemaVersion: HUB_SCHEMA_VERSION,
    assetDirectory: 'public',
    generatedAt: null,
    assets: rows
  };
  const errors = validateHubManifest(manifest);
  if (errors.length) throw new Error('HUB_MANIFEST_INVALID:' + errors.join(';'));
  return manifest;
}

export async function verifyHubManifest(manifest, files, { sha256Impl } = {}) {
  const errors = validateHubManifest(manifest);
  if (errors.length) return { ok: false, errors };
  const hasher = sha256Impl || sha256Hex;
  const byPath = new Map(files.map((f) => [f.path, f]));
  const mismatches = [];
  for (const row of manifest.assets) {
    const file = byPath.get(row.path);
    if (!file) { mismatches.push(row.path + ':missing'); continue; }
    const hash = await hasher(file.bytes);
    const len = byteLength(file.bytes);
    if (hash !== row.sha256) mismatches.push(row.path + ':sha256-mismatch');
    if (len !== row.bytes) mismatches.push(row.path + ':byte-mismatch');
  }
  return mismatches.length === 0 ? { ok: true, errors: [] } : { ok: false, errors: mismatches };
}
